import type { LayoutCursor, PreparedTextWithSegments } from '@chenglou/pretext'
import { layoutNextLine, prepareWithSegments } from '@chenglou/pretext'
import cfg from 'blog.config'

export type LyricLang = 'jp' | 'en'
export type RenderStatus = 'loading' | 'ready' | 'error'

export interface BadAppleFrameData {
  data: Uint16Array
  frameOffsets: Uint32Array
  frameCount: number
  sourceRows: number
}

interface CyclicTextStream {
  prepared: PreparedTextWithSegments
  cycleSegmentCount: number
  font: string
}

export interface BadAppleRendererOptions {
  /** 站点 base 前缀，如 '/astro' */
  base: string
  /** 目标帧率，默认读取 blog.config.ts 或 30 */
  fps?: number
  /** 最大行数，默认读取 blog.config.ts 或 120 */
  rows?: number
  /** 初始歌词语言 */
  lang?: LyricLang
  /** 渲染状态变化回调 */
  onStatusChange?: (status: RenderStatus) => void
  /** 帧号变化回调（用于调试或进度展示） */
  onFrame?: (frameIndex: number, frameCount: number) => void
}

const ZERO_WIDTH_SPACE = '\u200B'
const MIN_ROW_HEIGHT = 9
const DEFAULT_FPS = cfg.PageDefaultSettings.banner?.config?.fps ?? 30
const DEFAULT_ROWS = cfg.PageDefaultSettings.banner?.config?.rows ?? 120

/**
 * 解析 public/aa/frames.bin（Uint16LE）：
 * 每帧以 spanCount 开头，紧跟 spanCount 组 [row, val(0|1), x0(0..1000), x1(0..1000)]。
 */
export function parseFramesBin(buffer: ArrayBuffer): BadAppleFrameData {
  const data = new Uint16Array(buffer)
  const offsets: number[] = []
  let offset = 0
  let maxRow = 0

  while (offset < data.length) {
    const count = data[offset]!
    const nextOffset = offset + 1 + count * 4
    if (nextOffset > data.length)
      break

    offsets.push(offset)
    // 扫描最后一个 span 的 row 即可得到最大行号（frames.bin 按 row 升序排列）
    if (count > 0) {
      const lastRow = data[nextOffset - 4]!
      if (lastRow > maxRow)
        maxRow = lastRow
    }
    offset = nextOffset
  }

  return {
    data,
    frameOffsets: Uint32Array.from(offsets),
    frameCount: offsets.length,
    sourceRows: maxRow + 1 || 120,
  }
}

/**
 * 规范化歌词文本并确保字符级断点（\u200B），
 * 防止窄区间按整词换行而在 span 右端产生大块空白。
 */
export function normalizeLyricText(raw: string, lang: LyricLang): string {
  const collapsed = raw
    .replace(/\u200B/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  if (!collapsed)
    return lang === 'jp' ? '流\u200Bれ\u200Bて\u200Bく' : 'B\u200Ba\u200Bd A\u200Bp\u200Bp\u200Bl\u200Be'

  // 使用 Array.from 按 Unicode 码点切分，相邻非空格字符间插入零宽空格，
  // 允许 pretext 在任意字符边界紧密排满每个水平 span。
  const chars = Array.from(collapsed)
  const parts: string[] = []
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]!
    parts.push(ch)
    const next = chars[i + 1]
    if (next !== undefined && ch !== ' ' && next !== ' ')
      parts.push(ZERO_WIDTH_SPACE)
  }
  return parts.join('')
}

/**
 * 构建双周期循环 PreparedTextWithSegments：
 * - 单周期至少覆盖 minCycleChars 个可见字符，远超单行屏幕宽度；
 * - 拼接 `cycle + sep + cycle` 后计算精确的 cycleSegmentCount；
 * - 每次读取前将 cursor.segmentIndex 折返到 [0, cycleSegmentCount)，
 *   从而跨结尾边界时在单次 layoutNextLine 内无缝衔接回开头，绝不出现断行留白。
 */
function createCyclicStream(
  rawText: string,
  lang: LyricLang,
  font: string,
  minCycleChars = 400,
): CyclicTextStream {
  const unit = normalizeLyricText(rawText, lang)
  const sep = lang === 'jp' ? ZERO_WIDTH_SPACE : ' '

  // 确保单个周期足够长，即使超宽屏整行 span 也能在双周期内一次排完
  let cycle = unit
  const visibleLen = unit.replace(/\u200B/g, '').length
  const repeatCount = Math.max(1, Math.ceil(minCycleChars / Math.max(1, visibleLen)))
  for (let i = 1; i < repeatCount; i++)
    cycle += sep + unit

  const doubled = cycle + sep + cycle
  const prepared = prepareWithSegments(doubled, font)

  const boundaryCharLen = cycle.length + sep.length
  let charAcc = 0
  let cycleSegmentCount = 0
  for (let i = 0; i < prepared.segments.length; i++) {
    charAcc += prepared.segments[i]!.length
    if (charAcc >= boundaryCharLen) {
      cycleSegmentCount = i + 1
      break
    }
  }

  if (cycleSegmentCount <= 0 || cycleSegmentCount >= prepared.segments.length)
    cycleSegmentCount = Math.max(1, Math.floor(prepared.segments.length / 2))

  return {
    prepared,
    cycleSegmentCount,
    font,
  }
}

function wrapCursor(cursor: LayoutCursor, cycleSegmentCount: number): LayoutCursor {
  if (cursor.segmentIndex < cycleSegmentCount)
    return cursor
  return {
    segmentIndex: cursor.segmentIndex % cycleSegmentCount,
    graphemeIndex: cursor.graphemeIndex,
  }
}

/**
 * 在水平区间 [x, x + spanW] 内用循环歌词流无缝填满文字，返回推进后的游标。
 * 保证：
 * 1. 歌词跨越末尾时自动首尾相连，绝不中断；
 * 2. 窄于单字符的边界 span 与行尾不足 1 字的残余缝隙均以裁剪绘制补齐，绝不留白。
 */
function fillCyclicSpan(
  ctx: CanvasRenderingContext2D,
  stream: CyclicTextStream,
  cursor: LayoutCursor,
  x: number,
  y: number,
  spanW: number,
  rowH: number,
): LayoutCursor {
  if (spanW <= 0.25)
    return cursor

  let cur = wrapCursor(cursor, stream.cycleSegmentCount)
  let drawX = x
  let remaining = spanW

  // 安全上限避免异常字体宽度导致死循环
  for (let step = 0; step < 12 && remaining > 0.5; step++) {
    cur = wrapCursor(cur, stream.cycleSegmentCount)
    const line = layoutNextLine(stream.prepared, cur, remaining)
    if (!line) {
      if (cur.segmentIndex === 0 && cur.graphemeIndex === 0)
        break
      cur = { segmentIndex: 0, graphemeIndex: 0 }
      continue
    }

    const paintText = line.text.includes(ZERO_WIDTH_SPACE)
      ? line.text.replace(/\u200B/g, '')
      : line.text

    if (line.width <= remaining + 0.5) {
      if (paintText)
        ctx.fillText(paintText, drawX, y)

      cur = wrapCursor(line.end, stream.cycleSegmentCount)
      const advance = Math.max(line.width, 0.5)
      drawX += advance
      remaining -= advance
      continue
    }

    // 走到这里说明 remaining < 下一个完整字符的宽度（极窄 span 或行尾不足 1 字符缝隙）：
    // 用精确裁剪将首字局部绘制填满缝隙，不越界污染相邻亮/暗区域。
    if (paintText) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(drawX, y, remaining, rowH)
      ctx.clip()
      ctx.fillText(paintText, drawX, y)
      ctx.restore()
    }

    // 若已露出超过半个字符或整个 span 都比单字窄，推进游标避免卡在同一个字上
    if (drawX === x || remaining >= line.width * 0.5)
      cur = wrapCursor(line.end, stream.cycleSegmentCount)

    break
  }

  return cur
}

export class BadAppleRenderer {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private base: string
  private fps: number
  private maxRows: number
  private lang: LyricLang
  private onStatusChange?: (status: RenderStatus) => void
  private onFrame?: (frameIndex: number, frameCount: number) => void

  private frameData: BadAppleFrameData | null = null
  private lyricsRaw: Record<LyricLang, string> = { jp: '', en: '' }
  private streamBright: CyclicTextStream | null = null
  private streamDark: CyclicTextStream | null = null
  private audio: HTMLAudioElement | null = null

  private width = 0
  private height = 0
  private dpr = 1
  private displayRows = 60
  private rowHeight = 10
  private fontSize = 10
  private rowMap: Uint16Array = new Uint16Array(0)

  private playing = true
  private muted = true
  private currentFrame = 0
  private startTimestamp = 0
  private pausedElapsedMs = 0
  private rafId = 0
  private destroyed = false
  private resizeObserver: ResizeObserver | null = null

  constructor(canvas: HTMLCanvasElement, options: BadAppleRendererOptions) {
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx)
      throw new Error('Failed to acquire 2D context for BadAppleRenderer')

    this.canvas = canvas
    this.ctx = ctx
    this.base = options.base.replace(/\/+$/, '')
    this.fps = Math.max(1, options.fps ?? DEFAULT_FPS)
    this.maxRows = Math.max(12, options.rows ?? DEFAULT_ROWS)
    this.lang = options.lang ?? 'jp'
    this.onStatusChange = options.onStatusChange
    this.onFrame = options.onFrame
  }

  async init(): Promise<void> {
    this.onStatusChange?.('loading')
    try {
      const [framesRes, jpRes, enRes] = await Promise.all([
        fetch(`${this.base}/aa/frames.bin`),
        fetch(`${this.base}/aa/lyrics_jp.txt`),
        fetch(`${this.base}/aa/lyrics_en.txt`),
      ])

      if (!framesRes.ok)
        throw new Error(`Failed to fetch frames.bin: ${framesRes.status}`)

      const [buffer, jpText, enText] = await Promise.all([
        framesRes.arrayBuffer(),
        jpRes.ok ? jpRes.text() : Promise.resolve(''),
        enRes.ok ? enRes.text() : Promise.resolve(''),
      ])

      if (this.destroyed)
        return

      this.frameData = parseFramesBin(buffer)
      this.lyricsRaw = {
        jp: jpText || enText,
        en: enText || jpText,
      }

      this.setupAudio()
      this.resize()
      this.resizeObserver = new ResizeObserver(() => {
        if (!this.destroyed)
          this.resize()
      })
      this.resizeObserver.observe(this.canvas)

      this.startTimestamp = performance.now()
      this.onStatusChange?.('ready')
      this.renderFrame(this.currentFrame)
      if (this.playing)
        this.scheduleLoop()
    }
    catch (err) {
      if (!this.destroyed) {
        console.error('[BadAppleRenderer] init failed:', err)
        this.onStatusChange?.('error')
      }
    }
  }

  private setupAudio() {
    const audio = new Audio(`${this.base}/aa/audio.m4a`)
    audio.loop = true
    audio.preload = 'metadata'
    audio.muted = this.muted
    this.audio = audio
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect()
    const width = Math.max(1, Math.round(rect.width))
    const height = Math.max(1, Math.round(rect.height))
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    if (width === this.width && height === this.height && dpr === this.dpr && this.streamBright)
      return

    this.width = width
    this.height = height
    this.dpr = dpr

    this.canvas.width = Math.round(width * dpr)
    this.canvas.height = Math.round(height * dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const sourceRows = this.frameData?.sourceRows ?? 120
    const maxReadableRows = Math.max(24, Math.floor(height / MIN_ROW_HEIGHT))
    this.displayRows = Math.min(this.maxRows, sourceRows, maxReadableRows)
    this.rowHeight = height / this.displayRows
    this.fontSize = Math.max(8, Math.round(this.rowHeight * 0.94 * 10) / 10)

    this.rowMap = new Uint16Array(this.displayRows)
    for (let r = 0; r < this.displayRows; r++) {
      this.rowMap[r] = Math.min(
        sourceRows - 1,
        Math.floor(((r + 0.5) * sourceRows) / this.displayRows),
      )
    }

    this.rebuildStreams()
    if (this.frameData)
      this.renderFrame(this.currentFrame)
  }

  private rebuildStreams(): void {
    const raw = this.lyricsRaw[this.lang]
    if (!raw)
      return

    const family = this.lang === 'jp'
      ? '"Noto Sans JP", "Hiragino Kaku Gothic ProN", "Microsoft YaHei", sans-serif'
      : 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

    const brightFont = `700 ${this.fontSize}px ${family}`
    const darkFont = `400 ${this.fontSize}px ${family}`
    const minCycleChars = Math.max(400, Math.ceil((this.width * 1.5) / Math.max(4, this.fontSize * 0.5)))

    this.streamBright = createCyclicStream(raw, this.lang, brightFont, minCycleChars)
    this.streamDark = createCyclicStream(raw, this.lang, darkFont, minCycleChars)
  }

  private scheduleLoop() {
    if (this.rafId || this.destroyed)
      return

    const tick = (now: number) => {
      if (this.destroyed || !this.playing) {
        this.rafId = 0
        return
      }

      const fd = this.frameData
      if (fd && fd.frameCount > 0) {
        let nextFrame: number
        if (this.audio && !this.muted && !this.audio.paused) {
          nextFrame = Math.floor(this.audio.currentTime * this.fps) % fd.frameCount
          this.pausedElapsedMs = this.audio.currentTime * 1000
          this.startTimestamp = now - this.pausedElapsedMs
        }
        else {
          const elapsed = now - this.startTimestamp
          this.pausedElapsedMs = elapsed
          nextFrame = Math.floor((elapsed / 1000) * this.fps) % fd.frameCount
        }

        if (nextFrame !== this.currentFrame) {
          this.currentFrame = nextFrame
          this.renderFrame(nextFrame)
          this.onFrame?.(nextFrame, fd.frameCount)
        }
      }

      this.rafId = requestAnimationFrame(tick)
    }

    this.rafId = requestAnimationFrame(tick)
  }

  /**
   * 渲染指定帧：
   * - val === 1（亮区）：高对比亮白粗体字符 + 柔和亮底，勾勒清晰剪影
   * - val === 0（暗区）：低对比暗灰细体字符，同样由同一首尾相连的歌词流无缝铺满
   */
  renderFrame(frameIndex: number): void {
    const fd = this.frameData
    const streamBright = this.streamBright
    const streamDark = this.streamDark
    if (!fd || !streamBright || !streamDark || this.width <= 0 || this.height <= 0)
      return

    const safeIndex = ((frameIndex % fd.frameCount) + fd.frameCount) % fd.frameCount
    const { data, frameOffsets } = fd
    const frameStart = frameOffsets[safeIndex]!
    const spanCount = data[frameStart]!
    const spanBase = frameStart + 1

    const ctx = this.ctx
    const w = this.width
    const h = this.height
    const rowH = this.rowHeight
    const xScale = w / 1000

    // 统一深色底，避免任何亚像素抗锯齿白缝
    ctx.fillStyle = '#090b10'
    ctx.fillRect(0, 0, w, h)
    ctx.textBaseline = 'top'
    ctx.textAlign = 'left'

    // 单一共享游标从画面左上角流向右下角，跨亮/暗区域且跨歌词末尾首尾相连
    let cursor: LayoutCursor = { segmentIndex: 0, graphemeIndex: 0 }
    let spanIdx = 0

    for (let r = 0; r < this.displayRows; r++) {
      const targetSrcRow = this.rowMap[r]!
      const y = r * rowH

      // 因为 frames.bin 的 span 严格按 row 升序，顺序前移即可定位当前源行
      while (spanIdx < spanCount && data[spanBase + spanIdx * 4]! < targetSrcRow)
        spanIdx++

      let i = spanIdx
      let coveredEnd = 0

      while (i < spanCount && data[spanBase + i * 4]! === targetSrcRow) {
        const val = data[spanBase + i * 4 + 1]!
        const x0 = data[spanBase + i * 4 + 2]! * xScale
        const x1 = data[spanBase + i * 4 + 3]! * xScale
        const spanW = x1 - x0

        if (spanW > 0.25) {
          if (val === 1) {
            // 亮区：浅色底块 + 粗体高对比白字（若想增强剪影识别，可微调底块透明度）
            ctx.fillStyle = 'rgba(241, 245, 249, 0.16)'
            ctx.fillRect(x0, y, spanW + 0.5, rowH + 0.5)
            ctx.font = streamBright.font
            ctx.fillStyle = '#f8fafc'
            cursor = fillCyclicSpan(ctx, streamBright, cursor, x0, y, spanW, rowH)
          }
          else {
            // 暗区：同样填满循环歌词，保证任何全黑帧或暗影区域绝不出现空白
            ctx.font = streamDark.font
            ctx.fillStyle = 'rgba(148, 163, 184, 0.28)'
            cursor = fillCyclicSpan(ctx, streamDark, cursor, x0, y, spanW, rowH)
          }
          coveredEnd = Math.max(coveredEnd, x1)
        }
        i++
      }

      // 兜底：若源行数据缺失或未覆盖到右边缘，仍用暗区循环歌词补齐，杜绝行尾空白
      if (coveredEnd < w - 0.5) {
        ctx.font = streamDark.font
        ctx.fillStyle = 'rgba(148, 163, 184, 0.28)'
        cursor = fillCyclicSpan(ctx, streamDark, cursor, coveredEnd, y, w - coveredEnd, rowH)
      }
    }
  }

  play(): void {
    if (this.playing)
      return
    this.playing = true
    this.startTimestamp = performance.now() - this.pausedElapsedMs
    if (this.audio && !this.muted) {
      this.audio.currentTime = (this.currentFrame / this.fps) % (this.audio.duration || 9999)
      void this.audio.play().catch(() => {})
    }
    this.scheduleLoop()
  }

  pause(): void {
    this.playing = false
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = 0
    }
    this.audio?.pause()
  }

  togglePlay(): boolean {
    if (this.playing)
      this.pause()
    else
      this.play()
    return this.playing
  }

  async toggleMute(): Promise<boolean> {
    this.muted = !this.muted
    if (!this.audio)
      return this.muted

    this.audio.muted = this.muted
    if (!this.muted) {
      const targetTime = this.currentFrame / this.fps
      if (Number.isFinite(this.audio.duration) && this.audio.duration > 0)
        this.audio.currentTime = targetTime % this.audio.duration
      else
        this.audio.currentTime = targetTime

      if (this.playing) {
        try {
          await this.audio.play()
        }
        catch {
          this.muted = true
          this.audio.muted = true
        }
      }
    }
    else {
      this.audio.pause()
    }
    return this.muted
  }

  setLang(lang: LyricLang): void {
    if (this.lang === lang)
      return
    this.lang = lang
    this.rebuildStreams()
    if (this.frameData)
      this.renderFrame(this.currentFrame)
  }

  seekFrame(frameIndex: number): void {
    const fd = this.frameData
    if (!fd || fd.frameCount === 0)
      return
    const safe = ((frameIndex % fd.frameCount) + fd.frameCount) % fd.frameCount
    this.currentFrame = safe
    this.pausedElapsedMs = (safe / this.fps) * 1000
    this.startTimestamp = performance.now() - this.pausedElapsedMs
    if (this.audio && !this.muted)
      this.audio.currentTime = safe / this.fps
    this.renderFrame(safe)
    this.onFrame?.(safe, fd.frameCount)
  }

  getFrameCount(): number {
    return this.frameData?.frameCount ?? 0
  }

  getCurrentFrame(): number {
    return this.currentFrame
  }

  destroy(): void {
    this.destroyed = true
    this.pause()
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    if (this.audio) {
      this.audio.pause()
      this.audio.src = ''
      this.audio = null
    }
  }
}
