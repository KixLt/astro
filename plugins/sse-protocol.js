const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
])

const RAW_TEXT_TAGS = new Set(['script', 'style'])

const NAMED_ENTITIES = /** @type {Record<string, string>} */ ({
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: '\'',
  nbsp: '\u00A0',
})

/**
 * 解码常见 HTML 实体（命名实体与十进制/十六进制数字实体）
 * @param {string} text
 */
export function decodeHtmlEntities(text) {
  if (!text || !text.includes('&'))
    return text

  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (full, body) => {
    const lower = body.toLowerCase()
    if (lower[0] === '#') {
      const codePoint = lower[1] === 'x'
        ? Number.parseInt(lower.slice(2), 16)
        : Number.parseInt(lower.slice(1), 10)
      if (!Number.isNaN(codePoint) && codePoint >= 0 && codePoint <= 0x10FFFF) {
        try {
          return String.fromCodePoint(codePoint)
        }
        catch {
          return full
        }
      }
      return full
    }
    return NAMED_ENTITIES[lower] ?? full
  })
}

/**
 * 解析标签属性字符串为键值对对象
 * @param {string} attrString
 */
function parseAttributes(attrString) {
  /** @type {Record<string, string>} */
  const attrs = {}
  const attrRe = /([^\s"'=<>`/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
  for (const match of attrString.matchAll(attrRe)) {
    const name = match[1]
    if (!name)
      continue
    const rawValue = match[2] ?? match[3] ?? match[4] ?? ''
    attrs[name] = decodeHtmlEntities(rawValue)
  }
  return attrs
}

/**
 * 在 HTML 字符串中跳过引号内容，定位标签结束符 '>' 的索引
 * @param {string} html
 * @param {number} startIndex '<' 所在下标
 */
function findTagEnd(html, startIndex) {
  let quote = ''
  for (let i = startIndex + 1; i < html.length; i++) {
    const ch = html[i]
    if (quote) {
      if (ch === quote)
        quote = ''
    }
    else if (ch === '"' || ch === '\'') {
      quote = ch
    }
    else if (ch === '>') {
      return i
    }
  }
  return -1
}

/**
 * 从完整 Astro 页面 HTML 中精确提取带 data-sse-slug 属性（或 post__content 类）的正文容器内部 HTML。
 * 使用平衡 div 深度扫描，安全兼容正文内嵌套的任意 div、注释及 script/style。
 * @param {string} pageHtml
 * @returns {string | null} 正文容器内部的完整 HTML 字符串
 */
export function extractPostContentHtml(pageHtml) {
  const openRe = /<div\b[^>]*?(?:\bdata-sse-slug\s*=|\sclass\s*=\s*(?:"[^"]*\bpost__content\b[^"]*"|'[^']*\bpost__content\b[^']*'))[^>]*>/i
  const openMatch = openRe.exec(pageHtml)
  if (!openMatch)
    return null

  const contentStart = openMatch.index + openMatch[0].length
  let depth = 1
  let i = contentStart

  while (i < pageHtml.length) {
    const lt = pageHtml.indexOf('<', i)
    if (lt === -1)
      break

    // 跳过 HTML 注释
    if (pageHtml.startsWith('<!--', lt)) {
      const commentEnd = pageHtml.indexOf('-->', lt + 4)
      if (commentEnd === -1)
        break
      i = commentEnd + 3
      continue
    }

    const gt = findTagEnd(pageHtml, lt)
    if (gt === -1)
      break

    const inner = pageHtml.slice(lt + 1, gt).trim()
    const isClose = inner.startsWith('/')
    const tagMatch = /^\/?\s*([a-z][a-z0-9:-]*)/i.exec(inner)
    const tagName = tagMatch ? tagMatch[1].toLowerCase() : ''

    if (tagName === 'div') {
      if (isClose) {
        depth--
        if (depth === 0)
          return pageHtml.slice(contentStart, lt)
      }
      else if (!inner.endsWith('/')) {
        depth++
      }
    }
    else if (!isClose && RAW_TEXT_TAGS.has(tagName) && !inner.endsWith('/')) {
      const closeTagRe = new RegExp(`<\\/${tagName}\\s*>`, 'i')
      const rest = pageHtml.slice(gt + 1)
      const closeMatch = closeTagRe.exec(rest)
      if (closeMatch) {
        i = gt + 1 + closeMatch.index + closeMatch[0].length
        continue
      }
    }

    i = gt + 1
  }

  return null
}

/**
 * 将编译后的 HTML 正文拆解为保真结构化 SSE 帧序列：
 * - meta: 携带总权重、总帧数、建议步进间隔等元信息
 * - open: 打开标签节点（保留 class/id/style/data-* 等全部属性）
 * - void: 自闭合/空元素（img/br/hr 等）
 * - text: 文本分片（保留代码块空白与高亮结构，按步长切分并附带累计进度 p ∈ [0, 1]）
 * - close: 关闭当前标签节点
 * - done: 流结束信号
 *
 * @param {string} html
 * @param {{
 *   slug?: string
 *   chunkSize?: number
 *   codeChunkSize?: number
 *   intervalMs?: number
 *   maxDurationMs?: number
 * }} [options]
 */
export function htmlToSseFrames(html, options = {}) {
  const baseChunkSize = Math.max(1, options.chunkSize ?? 4)
  const baseCodeChunkSize = Math.max(2, options.codeChunkSize ?? 18)
  const intervalMs = Math.max(4, options.intervalMs ?? 14)
  const maxDurationMs = Math.max(800, options.maxDurationMs ?? 4800)
  const slug = options.slug ?? ''

  /** @type {Array<{ event: string, data: Record<string, any> }>} */
  const rawOps = []
  let i = 0
  let preDepth = 0
  let totalChars = 0

  while (i < html.length) {
    const lt = html.indexOf('<', i)

    // 纯文本段
    if (lt === -1 || lt > i) {
      const rawText = lt === -1 ? html.slice(i) : html.slice(i, lt)
      const decoded = decodeHtmlEntities(rawText)
      if (decoded.length > 0) {
        // 非 <pre> 内的纯空白折叠，避免无意义的空帧卡顿
        if (preDepth > 0 || decoded.trim().length > 0) {
          rawOps.push({ event: 'text', data: { v: decoded, pre: preDepth > 0 } })
          totalChars += Array.from(decoded).length
        }
        else if (decoded.includes(' ') || decoded.includes('\n')) {
          rawOps.push({ event: 'text', data: { v: ' ', pre: false } })
        }
      }
      if (lt === -1)
        break
      i = lt
    }

    // 跳过 HTML 注释
    if (html.startsWith('<!--', i)) {
      const commentEnd = html.indexOf('-->', i + 4)
      if (commentEnd === -1)
        break
      i = commentEnd + 3
      continue
    }

    const gt = findTagEnd(html, i)
    if (gt === -1) {
      const rest = decodeHtmlEntities(html.slice(i))
      if (rest) {
        rawOps.push({ event: 'text', data: { v: rest, pre: preDepth > 0 } })
        totalChars += Array.from(rest).length
      }
      break
    }

    const tagContent = html.slice(i + 1, gt).trim()
    i = gt + 1

    if (!tagContent || tagContent.startsWith('!'))
      continue

    // 闭合标签
    if (tagContent.startsWith('/')) {
      const closeMatch = /^\/\s*([a-z][a-z0-9:-]*)/i.exec(tagContent)
      if (closeMatch) {
        const tag = closeMatch[1].toLowerCase()
        if (!VOID_TAGS.has(tag)) {
          if (tag === 'pre' && preDepth > 0)
            preDepth--
          rawOps.push({ event: 'close', data: { t: tag } })
        }
      }
      continue
    }

    // 起始或自闭合标签
    const selfClosing = tagContent.endsWith('/')
    const cleanContent = selfClosing ? tagContent.slice(0, -1).trim() : tagContent
    const nameMatch = /^([a-z][a-z0-9:-]*)/i.exec(cleanContent)
    if (!nameMatch)
      continue

    const tag = nameMatch[1].toLowerCase()
    const attrStr = cleanContent.slice(nameMatch[0].length).trim()
    const attrs = parseAttributes(attrStr)

    // 跳过正文内联 <script>，避免流式插入时重复执行
    if (RAW_TEXT_TAGS.has(tag) && !selfClosing) {
      const closeRe = new RegExp(`<\\/${tag}\\s*>`, 'i')
      const closeMatch = closeRe.exec(html.slice(i))
      if (tag === 'style' && closeMatch) {
        const rawCss = html.slice(i, i + closeMatch.index)
        rawOps.push({ event: 'open', data: { t: 'style', a: attrs } })
        if (rawCss)
          rawOps.push({ event: 'text', data: { v: rawCss, pre: true } })
        rawOps.push({ event: 'close', data: { t: 'style' } })
      }
      if (closeMatch)
        i += closeMatch.index + closeMatch[0].length
      continue
    }

    if (selfClosing || VOID_TAGS.has(tag)) {
      rawOps.push({ event: 'void', data: { t: tag, a: attrs } })
    }
    else {
      if (tag === 'pre')
        preDepth++
      rawOps.push({ event: 'open', data: { t: tag, a: attrs } })
    }
  }

  // 根据文章长度动态放大单帧字数，保证超长文章也在 maxDurationMs 左右流式完成
  const maxTextFrames = Math.max(40, Math.floor(maxDurationMs / intervalMs))
  const scale = totalChars > maxTextFrames * baseChunkSize
    ? Math.ceil(totalChars / (maxTextFrames * baseChunkSize))
    : 1
  const textStep = baseChunkSize * scale
  const codeStep = baseCodeChunkSize * scale

  /** @type {Array<{ id: number, event: string, data: Record<string, any> }>} */
  const contentFrames = []
  let weightTotal = 0

  for (const op of rawOps) {
    if (op.event === 'text') {
      const chars = Array.from(/** @type {string} */ (op.data.v))
      const step = op.data.pre ? codeStep : textStep
      for (let pos = 0; pos < chars.length; pos += step) {
        const slice = chars.slice(pos, pos + step).join('')
        weightTotal += Math.max(1, slice.length)
        contentFrames.push({
          id: 0,
          event: 'text',
          data: { v: slice, w: weightTotal },
        })
      }
    }
    else if (op.event === 'void') {
      weightTotal += 4
      contentFrames.push({
        id: 0,
        event: 'void',
        data: { ...op.data, w: weightTotal },
      })
    }
    else {
      contentFrames.push({
        id: 0,
        event: op.event,
        data: op.data,
      })
    }
  }

  const safeTotal = Math.max(1, weightTotal)
  let seq = 1

  /** @type {Array<{ id: number, event: string, data: Record<string, any> }>} */
  const frames = [
    {
      id: seq++,
      event: 'meta',
      data: {
        slug,
        total: safeTotal,
        frames: contentFrames.length,
        intervalMs,
      },
    },
  ]

  for (const frame of contentFrames) {
    if (typeof frame.data.w === 'number') {
      const progress = Math.min(1, Number((frame.data.w / safeTotal).toFixed(4)))
      const { w: _weight, ...rest } = frame.data
      frames.push({
        id: seq++,
        event: frame.event,
        data: { ...rest, p: progress },
      })
    }
    else {
      frames.push({
        id: seq++,
        event: frame.event,
        data: frame.data,
      })
    }
  }

  frames.push({
    id: seq++,
    event: 'done',
    data: { p: 1 },
  })

  return frames
}

/**
 * 格式化单条 W3C 标准 Server-Sent Events 帧
 * @param {{ id?: number | string, event: string, data: unknown }} frame
 */
export function formatSseFrame(frame) {
  const lines = []
  if (frame.id !== undefined)
    lines.push(`id: ${frame.id}`)
  if (frame.event)
    lines.push(`event: ${frame.event}`)
  lines.push(`data: ${JSON.stringify(frame.data)}`)
  return `${lines.join('\n')}\n\n`
}

/**
 * 序列化整组帧为标准 text/event-stream 文本
 * @param {Array<{ id?: number | string, event: string, data: unknown }>} frames
 */
export function serializeSseStream(frames) {
  return frames.map(formatSseFrame).join('')
}
