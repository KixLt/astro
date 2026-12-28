const SVG_NS = 'http://www.w3.org/2000/svg'
const HEADING_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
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

export interface SseEventRecord {
  id?: string
  event: string
  data: Record<string, any>
}

export interface BlogSseHandle {
  /** 立即完整展示剩余内容并结束流 */
  flush: () => void
  /** 销毁流、进度条与事件监听 */
  destroy: () => void
  /** 获取当前传输模式（便于调试验证） */
  getMode: () => 'eventsource' | 'static-sse' | 'local-dom' | 'idle'
  /** 获取当前完成状态 */
  isDone: () => boolean
}

/**
 * 标准 W3C Server-Sent Events 文本流增量解析器：
 * 逐块消费 text/event-stream 字符串，按空行分隔产出结构化事件对象。
 */
export class SseTextParser {
  private buffer = ''

  push(chunk: string, onEvent: (record: SseEventRecord) => void): void {
    this.buffer += chunk.replace(/\r\n/g, '\n')

    let sepIdx = this.buffer.indexOf('\n\n')
    while (sepIdx !== -1) {
      const block = this.buffer.slice(0, sepIdx)
      this.buffer = this.buffer.slice(sepIdx + 2)
      const parsed = this.parseBlock(block)
      if (parsed)
        onEvent(parsed)
      sepIdx = this.buffer.indexOf('\n\n')
    }
  }

  finish(onEvent: (record: SseEventRecord) => void): void {
    if (this.buffer.trim()) {
      const parsed = this.parseBlock(this.buffer)
      if (parsed)
        onEvent(parsed)
    }
    this.buffer = ''
  }

  private parseBlock(block: string): SseEventRecord | null {
    let event = 'message'
    let id: string | undefined
    const dataLines: string[] = []

    for (const rawLine of block.split('\n')) {
      if (!rawLine || rawLine.startsWith(':'))
        continue
      const colonIdx = rawLine.indexOf(':')
      const field = colonIdx === -1 ? rawLine : rawLine.slice(0, colonIdx)
      let value = colonIdx === -1 ? '' : rawLine.slice(colonIdx + 1)
      if (value.startsWith(' '))
        value = value.slice(1)

      if (field === 'event')
        event = value
      else if (field === 'id')
        id = value
      else if (field === 'data')
        dataLines.push(value)
    }

    if (!dataLines.length)
      return null

    const joined = dataLines.join('\n')
    try {
      return { id, event, data: JSON.parse(joined) }
    }
    catch {
      return { id, event, data: { v: joined } }
    }
  }
}

/**
 * 浏览器视口底部 1px 渐变流式进度条（无任何控制按钮）
 */
function createBottomProgressBar() {
  const existing = document.getElementById('blog-sse-progress')
  existing?.remove()

  const track = document.createElement('div')
  track.id = 'blog-sse-progress'
  track.className = 'blog-sse-progress'
  track.setAttribute('aria-hidden', 'true')

  const fill = document.createElement('div')
  fill.className = 'blog-sse-progress__bar'
  track.appendChild(fill)
  document.body.appendChild(track)

  let fadeTimer: ReturnType<typeof setTimeout> | null = null

  return {
    setProgress(value: number) {
      const clamped = Math.max(0, Math.min(1, value))
      fill.style.transform = `scaleX(${clamped})`
    },
    complete() {
      fill.style.transform = 'scaleX(1)'
      track.classList.add('is-done')
      fadeTimer = setTimeout(() => {
        track.remove()
      }, 600)
    },
    destroy() {
      if (fadeTimer) {
        clearTimeout(fadeTimer)
        fadeTimer = null
      }
      track.remove()
    },
  }
}

/**
 * 将保真 HTML 结构 SSE 事件逐帧组装回真实 DOM 树
 */
class HtmlStreamAssembler {
  private container: HTMLElement
  private stack: HTMLElement[]
  private svgDepth = 0

  constructor(container: HTMLElement) {
    this.container = container
    this.stack = [container]
  }

  apply(record: SseEventRecord): number | null {
    const { event, data } = record

    if (event === 'open') {
      const tag = String(data.t ?? '').toLowerCase()
      if (!tag)
        return null
      const el = this.createElement(tag, data.a)
      if (tag === 'svg')
        this.svgDepth++
      this.currentParent().appendChild(el)
      this.stack.push(el)
      return null
    }

    if (event === 'void') {
      const tag = String(data.t ?? '').toLowerCase()
      if (!tag)
        return null
      const el = this.createElement(tag, data.a)
      if (tag === 'img')
        el.classList.add('blog-sse-fade')
      this.currentParent().appendChild(el)
      return typeof data.p === 'number' ? data.p : null
    }

    if (event === 'text') {
      const text = typeof data.v === 'string' ? data.v : ''
      if (text) {
        const parent = this.currentParent()
        const last = parent.lastChild
        if (last && last.nodeType === Node.TEXT_NODE)
          last.nodeValue = `${last.nodeValue ?? ''}${text}`
        else
          parent.appendChild(document.createTextNode(text))
      }
      return typeof data.p === 'number' ? data.p : null
    }

    if (event === 'close') {
      if (this.stack.length > 1) {
        const closed = this.stack.pop()!
        const tag = closed.tagName.toLowerCase()
        if (tag === 'svg' && this.svgDepth > 0)
          this.svgDepth--
        if (HEADING_TAGS.has(tag) && closed.id) {
          window.dispatchEvent(new CustomEvent('blog-sse:heading', {
            detail: { id: closed.id },
          }))
        }
      }
      return null
    }

    if (event === 'done')
      return 1

    return null
  }

  private currentParent(): HTMLElement {
    return this.stack[this.stack.length - 1] ?? this.container
  }

  private createElement(tag: string, attrs?: Record<string, string>): HTMLElement {
    const el = (tag === 'svg' || this.svgDepth > 0)
      ? (document.createElementNS(SVG_NS, tag) as unknown as HTMLElement)
      : document.createElement(tag)

    if (attrs && typeof attrs === 'object') {
      for (const [key, value] of Object.entries(attrs)) {
        // 防御性跳过内联事件处理器属性
        if (/^on/i.test(key))
          continue
        try {
          el.setAttribute(key, String(value))
        }
        catch {
          // 忽略非法属性名
        }
      }
    }
    return el
  }
}

/**
 * 兜底：当真实 EventSource 与静态 .sse 均不可达时，将页面 SSR HTML 在浏览器本地
 * 转换为标准 SSE 事件流（与服务端协议完全一致）
 */
function buildLocalDomSseEvents(ssrHtml: string, chunkSize = 4, maxDurationMs = 4500, intervalMs = 14): SseEventRecord[] {
  const tpl = document.createElement('template')
  tpl.innerHTML = ssrHtml

  const rawOps: Array<{ event: string, data: Record<string, any> }> = []
  let totalChars = 0

  const walk = (node: Node, inPre: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = node.nodeValue ?? ''
      if (inPre || value.trim().length > 0) {
        rawOps.push({ event: 'text', data: { v: value, pre: inPre } })
        totalChars += Array.from(value).length
      }
      else if (value.includes(' ') || value.includes('\n')) {
        rawOps.push({ event: 'text', data: { v: ' ', pre: false } })
      }
      return
    }

    if (node.nodeType !== Node.ELEMENT_NODE)
      return

    const el = node as Element
    const tag = el.tagName.toLowerCase()
    if (tag === 'script')
      return

    const attrs: Record<string, string> = {}
    for (const attr of Array.from(el.attributes))
      attrs[attr.name] = attr.value

    if (VOID_TAGS.has(tag)) {
      rawOps.push({ event: 'void', data: { t: tag, a: attrs } })
      return
    }

    rawOps.push({ event: 'open', data: { t: tag, a: attrs } })
    const nextPre = inPre || tag === 'pre'
    for (const child of Array.from(el.childNodes))
      walk(child, nextPre)
    rawOps.push({ event: 'close', data: { t: tag } })
  }

  for (const child of Array.from(tpl.content.childNodes))
    walk(child, false)

  const maxFrames = Math.max(40, Math.floor(maxDurationMs / intervalMs))
  const scale = totalChars > maxFrames * chunkSize
    ? Math.ceil(totalChars / (maxFrames * chunkSize))
    : 1
  const textStep = chunkSize * scale
  const codeStep = 18 * scale

  const expanded: Array<{ event: string, data: Record<string, any>, w?: number }> = []
  let weightTotal = 0

  for (const op of rawOps) {
    if (op.event === 'text') {
      const chars = Array.from(op.data.v as string)
      const step = op.data.pre ? codeStep : textStep
      for (let i = 0; i < chars.length; i += step) {
        const slice = chars.slice(i, i + step).join('')
        weightTotal += Math.max(1, slice.length)
        expanded.push({ event: 'text', data: { v: slice }, w: weightTotal })
      }
    }
    else if (op.event === 'void') {
      weightTotal += 4
      expanded.push({ event: 'void', data: op.data, w: weightTotal })
    }
    else {
      expanded.push({ event: op.event, data: op.data })
    }
  }

  const safeTotal = Math.max(1, weightTotal)
  let seq = 1
  const events: SseEventRecord[] = [
    { id: String(seq++), event: 'meta', data: { total: safeTotal, intervalMs } },
  ]
  for (const item of expanded) {
    const data = item.w !== undefined
      ? { ...item.data, p: Math.min(1, Number((item.w / safeTotal).toFixed(4))) }
      : item.data
    events.push({ id: String(seq++), event: item.event, data })
  }
  events.push({ id: String(seq++), event: 'done', data: { p: 1 } })
  return events
}

/**
 * 启动博客文章双模 SSE 流式渲染：
 * 1. dev / preview：优先连接本地真实 HTTP EventSource（text/event-stream）
 * 2. 静态部署（GitHub Pages 等）：自动回退拉取构建生成的 __sse/blog/<slug>.sse 并用本地流式协议消费
 * 3. 极端兜底：从 SSR 快照本地构造同等 SSE 帧流式渲染，绝不丢失正文
 */
export function startBlogSSEStream(container: HTMLElement): BlogSseHandle {
  const slug = container.dataset.sseSlug?.trim() ?? ''
  const scope = container.dataset.sseScope === 'page' ? 'page' : 'blog'
  const base = (container.dataset.sseBase ?? '').replace(/\/+$/, '')
  const ssrHtml = container.innerHTML

  let mode: 'eventsource' | 'static-sse' | 'local-dom' | 'idle' = 'idle'
  let finished = false
  let destroyed = false
  let es: EventSource | null = null
  let abortController: AbortController | null = null
  let rafId = 0

  const progressBar = createBottomProgressBar()

  const cleanupTransport = () => {
    if (es) {
      es.close()
      es = null
    }
    if (abortController) {
      abortController.abort()
      abortController = null
    }
    if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
  }

  const completeStream = (restoreSsr = false) => {
    if (finished || destroyed)
      return
    finished = true
    cleanupTransport()
    if (restoreSsr)
      container.innerHTML = ssrHtml
    container.dataset.sseState = 'done'
    progressBar.complete()
    window.dispatchEvent(new CustomEvent('blog-sse:done', { detail: { slug, mode } }))
  }

  const onFlushRequest = () => {
    completeStream(true)
  }
  window.addEventListener('blog-sse:flush', onFlushRequest)

  const handle: BlogSseHandle = {
    flush: () => completeStream(true),
    destroy: () => {
      if (destroyed)
        return
      destroyed = true
      window.removeEventListener('blog-sse:flush', onFlushRequest)
      cleanupTransport()
      progressBar.destroy()
    },
    getMode: () => mode,
    isDone: () => finished,
  }

  // 若携带章节锚点直链进入，直接展示 SSR 原文确保浏览器准确滚至目标标题
  if (!slug || window.location.hash) {
    completeStream(false)
    return handle
  }

  /**
   * 按帧平滑驱动本地 SSE 事件队列（用于静态 .sse 文件与本地 DOM 兜底模式）
   */
  const playEventQueue = (events: SseEventRecord[], intervalMs = 14) => {
    if (finished || destroyed)
      return

    container.replaceChildren()
    container.dataset.sseState = 'streaming'
    const assembler = new HtmlStreamAssembler(container)

    let idx = 0
    let lastTick = performance.now()

    const step = (now: number) => {
      if (finished || destroyed)
        return

      const elapsed = now - lastTick
      const stepsToRun = Math.max(1, Math.floor(elapsed / intervalMs))
      if (elapsed >= intervalMs || idx === 0) {
        lastTick = now
        for (let s = 0; s < stepsToRun && idx < events.length; s++) {
          let emittedVisible = false
          while (idx < events.length && !emittedVisible) {
            const rec = events[idx++]!
            const progress = assembler.apply(rec)
            if (progress !== null)
              progressBar.setProgress(progress)
            if (rec.event === 'done') {
              completeStream(false)
              return
            }
            if (rec.event === 'text' || rec.event === 'void')
              emittedVisible = true
          }
        }
      }

      if (idx >= events.length) {
        completeStream(false)
        return
      }

      rafId = requestAnimationFrame(step)
    }

    rafId = requestAnimationFrame(step)
  }

  /**
   * 模式 2 & 3：静态 .sse 文件本地流式解析，失败时兜底本地 SSR DOM 流
   */
  const startStaticFallback = async () => {
    if (finished || destroyed)
      return

    const encodedSlug = slug.split('/').map(encodeURIComponent).join('/')
    const staticSseUrl = `${base}/__sse/${scope}/${encodedSlug}.sse`

    try {
      abortController = new AbortController()
      const res = await fetch(staticSseUrl, { signal: abortController.signal })
      if (!res.ok)
        throw new Error(`Static SSE HTTP ${res.status}`)

      const events: SseEventRecord[] = []
      const parser = new SseTextParser()
      let intervalMs = 14

      const onParsed = (rec: SseEventRecord) => {
        if (rec.event === 'meta' && typeof rec.data.intervalMs === 'number')
          intervalMs = Math.max(4, rec.data.intervalMs)
        events.push(rec)
      }

      if (res.body) {
        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        while (true) {
          const { done, value } = await reader.read()
          if (done)
            break
          parser.push(decoder.decode(value, { stream: true }), onParsed)
        }
        parser.push(decoder.decode(), onParsed)
        parser.finish(onParsed)
      }
      else {
        parser.push(await res.text(), onParsed)
        parser.finish(onParsed)
      }

      if (finished || destroyed)
        return

      if (events.length > 0) {
        mode = 'static-sse'
        playEventQueue(events, intervalMs)
        return
      }
    }
    catch {
      if (finished || destroyed)
        return
    }

    // 兜底模式 3：浏览器本地 DOM 转 SSE 事件流
    mode = 'local-dom'
    const fallbackEvents = buildLocalDomSseEvents(ssrHtml)
    playEventQueue(fallbackEvents, 14)
  }

  /**
   * 模式 1：连接 Vite dev/preview 本地真实 HTTP EventSource（text/event-stream）
   */
  const startLiveEventSource = () => {
    if (typeof EventSource === 'undefined') {
      void startStaticFallback()
      return
    }

    const endpointUrl = scope === 'page'
      ? `${base}/__sse/blog?scope=page&slug=${encodeURIComponent(slug)}`
      : `${base}/__sse/blog?slug=${encodeURIComponent(slug)}`
    let receivedAny = false
    let assembler: HtmlStreamAssembler | null = null

    try {
      es = new EventSource(endpointUrl)
    }
    catch {
      void startStaticFallback()
      return
    }

    const ensureStarted = () => {
      if (receivedAny)
        return
      receivedAny = true
      mode = 'eventsource'
      container.replaceChildren()
      container.dataset.sseState = 'streaming'
      assembler = new HtmlStreamAssembler(container)
    }

    const handleRecord = (eventName: string, rawData: string) => {
      if (finished || destroyed)
        return
      ensureStarted()

      let data: Record<string, any> = {}
      try {
        data = JSON.parse(rawData)
      }
      catch {
        data = { v: rawData }
      }

      const progress = assembler?.apply({ event: eventName, data }) ?? null
      if (progress !== null)
        progressBar.setProgress(progress)

      if (eventName === 'done')
        completeStream(false)
    }

    for (const type of ['meta', 'open', 'void', 'text', 'close', 'done']) {
      es.addEventListener(type, (ev) => {
        handleRecord(type, (ev as MessageEvent).data)
      })
    }

    es.onerror = () => {
      if (finished || destroyed)
        return
      es?.close()
      es = null
      if (!receivedAny) {
        // 静态部署无 /__sse/blog 接口：无缝切换至静态 .sse 文件本地流
        void startStaticFallback()
      }
      else {
        // 流中途异常中断：完整恢复 SSR 原文确保可读
        completeStream(true)
      }
    }
  }

  // 静态生产构建（GitHub Pages / astro preview）默认直接走静态 .sse 流，避免无意义的 404 探测报错；
  // dev 环境或显式声明 data-sse-mode="eventsource" 时优先建立真实 HTTP EventSource 连接。
  const preferEventSource = import.meta.env.DEV || container.dataset.sseMode === 'eventsource'
  if (preferEventSource)
    startLiveEventSource()
  else
    void startStaticFallback()

  return handle
}
