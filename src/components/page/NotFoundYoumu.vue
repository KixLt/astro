<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import SvgIcon from '@/components/icons/SvgIcon.vue'
import { drawTachi, HAKUROUKEN_PALETTE, ROUKANKEN_PALETTE } from '@/utils/youmuSwords'

const props = defineProps<{
  base: string
  tip: string
  backHomeText: string
}>()

const STAGE_W = 1440
const STAGE_H = 778
const BUF_W = 720
const BUF_H = 389
const BUF_SCALE = 2
const RAW_W = BUF_W * BUF_SCALE // 1440
const RAW_H = BUF_H * BUF_SCALE // 778

const SHEET_CELL_W = 420
const SHEET_CELL_H = 510
const BOW_FRAME_SEQ = [0, 2, 3, 4] as const

const GRID_COLS = 288
const GRID_ROWS = 110
const FONT_SIZE = 7.7
const FONT_FAMILY = '"Segoe UI Symbol", "JetBrains Mono", "Consolas", monospace'
const POEM_FONT_FAMILY = '"寒蝉全圆体", "PingFang SC", "Microsoft YaHei", sans-serif'
const DIGIT_CHARS = '⣿⣷⣯⣟⡿'

interface PoemColumn {
  text: string
  x: number
  startY: number
  stepY: number
  fontSize: number
  phase: number
}

// 融于妖梦字符画背景两侧的竖排诗句（阅读顺序严格从左至右、从上至下，与花瓣、双剑和半灵自然交叠）
const POEM_COLUMNS: ReadonlyArray<PoemColumn> = [
  { text: '斩不断的东西，', x: 86, startY: 50, stepY: 36, fontSize: 28, phase: 0 },
  { text: '几乎没有……', x: 140, startY: 132, stepY: 36, fontSize: 28, phase: 1.1 },
  { text: '唯独您寻找的这个页面，', x: 580, startY: 32, stepY: 31, fontSize: 25, phase: 2.2 },
  { text: '确实不在白玉楼里。', x: 634, startY: 94, stepY: 31, fontSize: 25, phase: 3.3 },
]

// 动画循环时间线（秒）：站定 → 鞠躬 & 显出404 → 停留展示 → 起身复位 → 无缝循环
const T_STAND_END = 1.65 // 0 ~ 1.65s: 正面面向用户站定
const T_BOW_END = 2.8 // 1.65 ~ 2.8s: 面向用户鞠躬
const T_REVEAL_START = 2.15 // 2.15 ~ 3.35s: 背后半灵升起居中并显出 404
const T_REVEAL_END = 3.35
const T_HOLD_END = 5.65 // 3.35 ~ 5.65s: 保持鞠躬并展示半灵 404
const T_RISE_END = 6.8 // 5.65 ~ 6.8s: 404 淡出、妖梦平滑起身复位
const LOOP_DURATION = 7.25 // 6.8 ~ 7.25s: 站定衔接下一轮循环
const REDUCED_MOTION_TIME = 4.2

const canvasRef = ref<HTMLCanvasElement | null>(null)

let sceneCanvas: HTMLCanvasElement | null = null
let sceneCtx: CanvasRenderingContext2D | null = null
let maskCanvas: HTMLCanvasElement | null = null
let maskCtx: CanvasRenderingContext2D | null = null
let sheetImg: HTMLImageElement | null = null
let sheetReady = false

let rafId = 0
let lastTimestamp = 0
let frameAccum = 0
let elapsed = 0
let ambientElapsed = 0
let prefersReducedMotion = false
let themeObserver: MutationObserver | null = null
let mediaQuery: MediaQueryList | null = null
let isDark = true
let primaryRgb: [number, number, number] = [139, 156, 246]

interface Petal {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  phase: number
}

const PETALS: Petal[] = Array.from({ length: 16 }, (_, i) => ({
  x: (i * 47 + 23) % BUF_W,
  y: (i * 59 + 17) % BUF_H,
  vx: -16 - (i % 4) * 5,
  vy: 11 + (i % 3) * 4.2,
  size: 3.4 + (i % 3) * 1.1,
  phase: i * 1.15,
}))

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function easeInOutCubic(t: number) {
  const x = clamp(t, 0, 1)
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
}

function easeOutBack(t: number) {
  const x = clamp(t, 0, 1)
  const c1 = 1.25
  const c3 = c1 + 1
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2
}

function resolveCssVarColor(varName: string, fallback: [number, number, number]): [number, number, number] {
  const probe = document.createElement('span')
  probe.style.position = 'fixed'
  probe.style.visibility = 'hidden'
  probe.style.pointerEvents = 'none'
  probe.style.color = `var(${varName})`
  document.body.appendChild(probe)
  const resolved = getComputedStyle(probe).color
  probe.remove()

  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const ctx = canvas.getContext('2d')
  if (!ctx)
    return fallback
  ctx.fillStyle = resolved || '#8b9cf6'
  ctx.fillRect(0, 0, 1, 1)
  const d = ctx.getImageData(0, 0, 1, 1).data
  return [d[0], d[1], d[2]]
}

function syncThemeTokens() {
  const root = document.documentElement
  const attr = root.dataset.theme
  if (attr === 'dark')
    isDark = true
  else if (attr === 'light')
    isDark = false
  else
    isDark = window.matchMedia('(prefers-color-scheme: dark)').matches

  primaryRgb = resolveCssVarColor('--primary', [139, 156, 246])
}

/** 绘制妖梦背后的半灵（Myon）及内部高对比度 404 */
function drawMyon(
  ctx: CanvasRenderingContext2D,
  mCtx: CanvasRenderingContext2D,
  t: number,
  bowProg: number,
  revealProg: number,
) {
  const easedBow = easeInOutCubic(bowProg)
  const easedReveal = easeInOutCubic(revealProg)
  const popScale = easeOutBack(revealProg)

  const floatY = Math.sin(t * 2.2) * 4.5
  const floatX = Math.cos(t * 1.45) * 3.5

  // 站定时飘浮于右肩后方 (cx + 168, 148)，深躬后升至头顶正上方空域 (cx, 80) 展示 404，零遮挡！
  const cx = lerp(BUF_W * 0.5 + 168, BUF_W * 0.5, easedBow) + floatX
  const cy = lerp(148, 80, easedBow) + floatY
  const rx = lerp(74, 166, Math.min(1.06, popScale * 0.68 + easedBow * 0.36))
  const ry = lerp(52, 66, Math.min(1.06, popScale * 0.68 + easedBow * 0.36))

  const anchorX = BUF_W * 0.5
  const anchorY = lerp(228, 250, easedBow)

  ctx.save()

  // 1) 从妖梦背后延伸的幽蓝灵尾
  const wave = Math.sin(t * 3.1) * 10
  const tailGrad = ctx.createLinearGradient(anchorX, anchorY, cx, cy)
  tailGrad.addColorStop(0, 'rgba(165, 225, 255, 0.14)')
  tailGrad.addColorStop(0.55, 'rgba(206, 240, 255, 0.48)')
  tailGrad.addColorStop(1, 'rgba(240, 252, 255, 0.8)')

  ctx.beginPath()
  ctx.moveTo(anchorX - 15, anchorY)
  ctx.bezierCurveTo(
    lerp(anchorX + 54, anchorX - 38, easedBow) + wave,
    lerp(anchorY - 12, cy + ry * 0.9, 0.55),
    cx - rx * 0.32,
    cy + ry * 0.84,
    cx - rx * 0.18,
    cy + ry * 0.35,
  )
  ctx.lineTo(cx + rx * 0.2, cy + ry * 0.35)
  ctx.bezierCurveTo(
    cx + rx * 0.32,
    cy + ry * 0.84,
    lerp(anchorX + 88, anchorX + 38, easedBow) + wave,
    lerp(anchorY + 14, cy + ry * 0.9, 0.55),
    anchorX + 15,
    anchorY,
  )
  ctx.closePath()
  ctx.fillStyle = tailGrad
  ctx.fill()

  // 2) 半灵灵体轮廓（右上角带经典魂尾微翘）
  ctx.beginPath()
  const steps = 72
  for (let i = 0; i <= steps; i++) {
    const ang = (i / steps) * Math.PI * 2
    const wobble = 1 + 0.024 * Math.sin(ang * 3 + t * 2.5) + 0.014 * Math.cos(ang * 5 - t * 1.9)
    const diff = Math.atan2(Math.sin(ang + 0.52), Math.cos(ang + 0.52))
    const tipBoost = Math.exp(-(diff * diff) / 0.13) * 0.25
    const px = cx + Math.cos(ang) * rx * (wobble + tipBoost)
    const py = cy + Math.sin(ang) * ry * (wobble + tipBoost * 0.65)
    if (i === 0)
      ctx.moveTo(px, py)
    else
      ctx.lineTo(px, py)
  }
  ctx.closePath()

  // 内部柔雾通透、外缘冰蓝微光，确保 404 清晰醒目
  const coreAlpha = revealProg > 0.05 ? 0.22 : 0.48
  const bodyGrad = ctx.createRadialGradient(cx, cy, ry * 0.12, cx, cy, rx * 1.06)
  bodyGrad.addColorStop(0, `rgba(216, 242, 255, ${coreAlpha})`)
  bodyGrad.addColorStop(0.68, 'rgba(198, 234, 255, 0.52)')
  bodyGrad.addColorStop(0.92, 'rgba(242, 252, 255, 0.96)')
  bodyGrad.addColorStop(1, 'rgba(148, 212, 252, 0.36)')
  ctx.fillStyle = bodyGrad
  ctx.fill()

  ctx.lineWidth = 5.8
  ctx.strokeStyle = 'rgba(246, 253, 255, 0.96)'
  ctx.stroke()

  // 3) 半灵内部浮现超大高清晰度 404
  if (revealProg > 0.02) {
    const textScale = 0.8 + 0.2 * easeOutBack(revealProg)
    const fontSize = Math.round(86 * textScale)

    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.globalAlpha = easedReveal * 0.92
    ctx.font = `900 ${fontSize}px "Arial Black", "Segoe UI", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 17
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#000'
    ctx.strokeText('404', cx, cy + 3)
    ctx.fillStyle = '#000'
    ctx.fillText('404', cx, cy + 3)
    ctx.restore()

    mCtx.save()
    mCtx.globalAlpha = easedReveal
    mCtx.font = `900 ${fontSize}px "Arial Black", "Segoe UI", sans-serif`
    mCtx.textAlign = 'center'
    mCtx.textBaseline = 'middle'
    mCtx.fillStyle = '#ffffff'
    mCtx.fillText('404', cx, cy + 3)
    mCtx.restore()
  }

  ctx.restore()
}

/**
 * 绘制魂魄妖梦双剑（忠实还原东方原作设定）：
 * - 楼观剑：超长太刀，斜背在背后（非佩腰间），刀柄绘有樱花图案，末端缀有一撮幽灵般的蓬松白毛
 * - 白楼剑：较短肋差/小太刀，佩于腰部后方
 */
function drawSwordsBehind(
  ctx: CanvasRenderingContext2D,
  ambientT: number,
  bowProg: number,
) {
  const b = easeInOutCubic(bowProg)
  const breatheY = Math.sin(ambientT * 2.4) * 1.4 * (1 - b * 0.5)
  const subtleSway = Math.sin(ambientT * 1.9) * 0.011
  const cx = BUF_W * 0.5

  // 1) 楼观剑（超长太刀，从左肩部斜背至右下方对角侧：肩顶露出樱花刀柄与蓬松幽灵白毛，右下裙侧伸出超长刀鞘）
  drawTachi(ctx, {
    pivotX: cx,
    pivotY: lerp(214, 252, b) + breatheY,
    angle: lerp(0.9, 0.66, b) - subtleSway * 0.7,
    hiltStart: -176,
    tsubaPos: -98,
    scabbardEnd: 196,
    thickness: 14,
    curve: 14,
    ...ROUKANKEN_PALETTE,
  }, ambientT)

  // 2) 白楼剑（较短太刀，佩于腰间后方：银白漆鞘，身形明显短巧）
  drawTachi(ctx, {
    pivotX: cx,
    pivotY: lerp(246, 266, b) + breatheY,
    angle: lerp(0.13, 0.08, b) + subtleSway,
    hiltStart: -136,
    tsubaPos: -92,
    scabbardEnd: 126,
    thickness: 10.5,
    curve: 7,
    ...HAKUROUKEN_PALETTE,
  }, ambientT)
}

/**
 * 绘制基于目标人设转换的正面魂魄妖梦 5 帧序列（站定 / 自然眨眼 / 28° / 48° / 68° 礼貌鞠躬）
 */
function drawYoumuFront(
  ctx: CanvasRenderingContext2D,
  ambientT: number,
  loopT: number,
  bowProg: number,
) {
  if (!sheetReady || !sheetImg)
    return

  const b = easeInOutCubic(bowProg)
  const breatheY = Math.sin(ambientT * 2.4) * 1.4 * (1 - b * 0.5)

  // 高度充满画布且保留清爽留白，底部对齐画布底缘
  const drawH = 382
  const drawW = Math.round((drawH * SHEET_CELL_W) / SHEET_CELL_H) // 315
  const drawX = Math.round((BUF_W - drawW) * 0.5)
  const drawY = Math.round(BUF_H - drawH + 5 + breatheY)

  const drawFrame = (frameIndex: number, alpha: number) => {
    if (alpha <= 0.01)
      return
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.drawImage(
      sheetImg!,
      frameIndex * SHEET_CELL_W,
      0,
      SHEET_CELL_W,
      SHEET_CELL_H,
      drawX,
      drawY,
      drawW,
      drawH,
    )
    ctx.restore()
  }

  if (b <= 0.008) {
    // 正面站定时在 0.68s ~ 0.84s 触发一次温柔自然的眨眼
    const isBlinking = loopT >= 0.68 && loopT <= 0.84
    drawFrame(isBlinking ? 1 : 0, 1)
    return
  }

  // 在 4 帧裙摆锁定的鞠躬关键帧（0 → 2 → 3 → 4）间平滑插值切换
  const segPos = b * (BOW_FRAME_SEQ.length - 1)
  const segIdx = Math.min(BOW_FRAME_SEQ.length - 2, Math.floor(segPos))
  const rawFrac = segPos - segIdx
  const frac = easeInOutCubic(rawFrac)

  const frameA = BOW_FRAME_SEQ[segIdx]
  const frameB = BOW_FRAME_SEQ[segIdx + 1]

  if (frac <= 0.02) {
    drawFrame(frameA, 1)
  }
  else if (frac >= 0.98) {
    drawFrame(frameB, 1)
  }
  else {
    drawFrame(frameA, 1 - frac)
    drawFrame(frameB, frac)
  }
}

/** 将两侧竖排诗句直接绘制于妖梦背景底层，与字符点阵、花瓣、双剑和半灵融为一体 */
function drawPoemBackdrop(ctx: CanvasRenderingContext2D, t: number) {
  const [pr, pg, pb] = primaryRgb
  // 暗色模式采用轻雾冷灰混入微弱主题色；亮色模式采用清雅青墨灰，确保双模式均柔和融入且一眼可读
  const r = Math.round(lerp(isDark ? 196 : 82, pr, isDark ? 0.26 : 0.28))
  const g = Math.round(lerp(isDark ? 204 : 92, pg, isDark ? 0.26 : 0.28))
  const b = Math.round(lerp(isDark ? 220 : 112, pb, isDark ? 0.26 : 0.28))

  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (const col of POEM_COLUMNS) {
    ctx.font = `700 ${col.fontSize}px ${POEM_FONT_FAMILY}`
    const chars = Array.from(col.text)
    const driftY = Math.sin(t * 0.9 + col.phase) * 2.2

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i]!
      const y = col.startY + i * col.stepY + driftY
      // 柔和呼吸波纹与首尾微淡，营造白玉楼轻雾感
      const edgeFade = i === 0 || i === chars.length - 1 ? 0.88 : 1
      const wave = 0.9 + 0.1 * Math.sin(t * 1.15 - i * 0.42 + col.phase)
      const alpha = (isDark ? 0.4 : 0.52) * edgeFade * wave

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`

      if (ch === '…') {
        // 省略号顺时针旋转 90° 以契合竖排阅读方向
        ctx.save()
        ctx.translate(col.x, y)
        ctx.rotate(Math.PI * 0.5)
        ctx.fillText(ch, 0, 0)
        ctx.restore()
      }
      else if (ch === '，' || ch === '。') {
        // 竖排逗号与句号轻偏右上，避免与下一字撞肩
        ctx.fillText(ch, col.x + col.fontSize * 0.22, y - col.fontSize * 0.16)
      }
      else {
        ctx.fillText(ch, col.x, y)
      }
    }
  }

  ctx.restore()
}

/** 绘制白玉楼飘落樱花瓣 */
function drawSakuraPetals(ctx: CanvasRenderingContext2D, t: number) {
  ctx.save()
  for (const p of PETALS) {
    const x = ((p.x + p.vx * t) % BUF_W + BUF_W) % BUF_W
    const y = ((p.y + p.vy * t) % BUF_H + BUF_H) % BUF_H
    const rot = t * 1.8 + p.phase
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.fillStyle = 'rgba(249, 168, 212, 0.75)'
    ctx.beginPath()
    ctx.ellipse(0, 0, p.size * 1.35, p.size * 0.72, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

/** Braille 2x4 点阵位映射与有序抖动阈值（还原深睫毛与瞳孔高光层次） */
const BRAILLE_DOTS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 0, 0x01, 0.14],
  [0, 1, 0x02, 0.56],
  [0, 2, 0x04, 0.26],
  [1, 0, 0x08, 0.68],
  [1, 1, 0x10, 0.38],
  [1, 2, 0x20, 0.8],
  [0, 3, 0x40, 0.5],
  [1, 3, 0x80, 0.2],
]

/** 离屏光栅化并输出为高像素字符矩阵 */
function renderFrame(t: number, ambientTime: number) {
  const display = canvasRef.value
  if (!display || !sceneCtx || !maskCtx)
    return

  const dCtx = display.getContext('2d')
  if (!dCtx)
    return

  sceneCtx.setTransform(BUF_SCALE, 0, 0, BUF_SCALE, 0, 0)
  maskCtx.setTransform(BUF_SCALE, 0, 0, BUF_SCALE, 0, 0)
  sceneCtx.imageSmoothingEnabled = true
  sceneCtx.imageSmoothingQuality = 'high'
  sceneCtx.clearRect(0, 0, BUF_W, BUF_H)
  maskCtx.clearRect(0, 0, BUF_W, BUF_H)

  const loopT = ((t % LOOP_DURATION) + LOOP_DURATION) % LOOP_DURATION

  let bowProg = 0
  if (loopT >= T_STAND_END && loopT < T_BOW_END)
    bowProg = (loopT - T_STAND_END) / (T_BOW_END - T_STAND_END)
  else if (loopT >= T_BOW_END && loopT < T_HOLD_END)
    bowProg = 1
  else if (loopT >= T_HOLD_END && loopT < T_RISE_END)
    bowProg = 1 - (loopT - T_HOLD_END) / (T_RISE_END - T_HOLD_END)

  let revealProg = 0
  if (loopT >= T_REVEAL_START && loopT < T_REVEAL_END)
    revealProg = (loopT - T_REVEAL_START) / (T_REVEAL_END - T_REVEAL_START)
  else if (loopT >= T_REVEAL_END && loopT < T_HOLD_END)
    revealProg = 1
  else if (loopT >= T_HOLD_END && loopT < T_HOLD_END + 0.65)
    revealProg = 1 - (loopT - T_HOLD_END) / 0.65

  drawPoemBackdrop(sceneCtx, ambientTime)
  drawSakuraPetals(sceneCtx, ambientTime)
  drawMyon(sceneCtx, maskCtx, ambientTime, bowProg, revealProg)
  drawSwordsBehind(sceneCtx, ambientTime, bowProg)
  drawYoumuFront(sceneCtx, ambientTime, loopT, bowProg)

  const sceneData = sceneCtx.getImageData(0, 0, RAW_W, RAW_H).data
  const maskData = maskCtx.getImageData(0, 0, RAW_W, RAW_H).data

  const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
  const targetW = Math.round(STAGE_W * dpr)
  const targetH = Math.round(STAGE_H * dpr)
  if (display.width !== targetW || display.height !== targetH) {
    display.width = targetW
    display.height = targetH
  }

  dCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
  dCtx.clearRect(0, 0, STAGE_W, STAGE_H)

  const cellW = STAGE_W / GRID_COLS
  const cellH = STAGE_H / GRID_ROWS

  dCtx.font = `700 ${FONT_SIZE}px ${FONT_FAMILY}`
  dCtx.textAlign = 'center'
  dCtx.textBaseline = 'middle'

  const stepX = RAW_W / GRID_COLS
  const stepY = RAW_H / GRID_ROWS
  const [pr, pg, pb] = primaryRgb
  let lastFill = ''

  const setFill = (next: string) => {
    if (next !== lastFill) {
      dCtx.fillStyle = next
      lastFill = next
    }
  }

  for (let row = 0; row < GRID_ROWS; row++) {
    const drawY = (row + 0.5) * cellH
    const baseY = row * stepY

    for (let col = 0; col < GRID_COLS; col++) {
      const drawX = (col + 0.5) * cellW
      const baseX = col * stepX

      let rSum = 0
      let gSum = 0
      let bSum = 0
      let aSum = 0
      let mSum = 0
      let bits = 0

      // 统一 2x4 高清亚像素采样（512×440 有效盲文点阵）
      for (const [dx, dy, bit, thresh] of BRAILLE_DOTS) {
        const sx = clamp(Math.floor(baseX + (dx + 0.5) * (stepX * 0.5)), 0, RAW_W - 1)
        const sy = clamp(Math.floor(baseY + (dy + 0.5) * (stepY * 0.25)), 0, RAW_H - 1)
        const idx = (sy * RAW_W + sx) * 4
        const a = sceneData[idx + 3]
        mSum += maskData[idx + 3]

        if (a > 24) {
          const sr = sceneData[idx]
          const sg = sceneData[idx + 1]
          const sb = sceneData[idx + 2]
          rSum += sr * a
          gSum += sg * a
          bSum += sb * a
          aSum += a

          const sa = a / 255
          const slum = (0.299 * sr + 0.587 * sg + 0.114 * sb) / 255
          const tone = isDark ? Math.max(slum, 0.34) * sa : (1 - slum * 0.64) * sa
          if (tone > thresh * (isDark ? 0.44 : 0.38))
            bits |= bit
        }
      }

      const maskAlpha = mSum / (8 * 255)

      // 优先渲染半灵内部高对比度 404
      if (maskAlpha > 0.24) {
        const ch = DIGIT_CHARS[(row + col) % DIGIT_CHARS.length]
        const alpha = (Math.round(clamp(maskAlpha * 1.25, 0.48, 1) * 20) / 20).toFixed(2)
        if (isDark) {
          const rr = clamp(Math.round(pr * 1.18 + 26), 0, 255)
          const gg = clamp(Math.round(pg * 1.18 + 26), 0, 255)
          const bb = clamp(Math.round(pb * 1.18 + 26), 0, 255)
          setFill(`rgba(${rr},${gg},${bb},${alpha})`)
        }
        else {
          setFill(`rgba(${pr},${pg},${pb},${alpha})`)
        }
        dCtx.fillText(ch, drawX, drawY)
        continue
      }

      const avgAlpha = aSum / (8 * 255)
      if (avgAlpha < 0.08 || bits === 0)
        continue

      const r = aSum > 0 ? rSum / aSum : 255
      const g = aSum > 0 ? gSum / aSum : 255
      const b = aSum > 0 ? bSum / aSum : 255
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255

      const ch = String.fromCharCode(0x2800 + bits)
      const qAlpha = (Math.round(clamp(avgAlpha, 0.22, 1) * 16) / 16).toFixed(2)
      if (isDark) {
        // 赛璐璐色域在暗底上自然通透：黑色蝴蝶结/发箍提亮至冷炭灰以保立体感，白发/玉绿/樱花保持原色
        const darkFloor = lum < 0.24 ? 54 : 0
        const rr = clamp(Math.round(r * 1.04 + darkFloor), 0, 255) & 0xFC
        const gg = clamp(Math.round(g * 1.04 + darkFloor + (lum < 0.24 ? 6 : 0)), 0, 255) & 0xFC
        const bb = clamp(Math.round(b * 1.04 + darkFloor + (lum < 0.24 ? 14 : 0)), 0, 255) & 0xFC
        setFill(`rgba(${rr},${gg},${bb},${qAlpha})`)
      }
      else {
        const darken = lum > 0.78 ? 0.46 : lum < 0.35 ? 0.68 : 0.76
        const rr = clamp(Math.round(r * darken * 0.94), 12, 184) & 0xFC
        const gg = clamp(Math.round(g * darken * 0.96), 16, 190) & 0xFC
        const bb = clamp(Math.round(b * darken * 1.02), 24, 200) & 0xFC
        setFill(`rgba(${rr},${gg},${bb},${qAlpha})`)
      }

      dCtx.fillText(ch, drawX, drawY)
    }
  }
}

function tick(now: number) {
  if (!lastTimestamp)
    lastTimestamp = now
  const dt = Math.min((now - lastTimestamp) / 1000, 0.05)
  lastTimestamp = now

  elapsed = (elapsed + dt) % LOOP_DURATION
  ambientElapsed += dt

  frameAccum += dt
  if (frameAccum >= 1 / 30) {
    frameAccum = 0
    renderFrame(elapsed, ambientElapsed)
  }

  rafId = window.requestAnimationFrame(tick)
}

function replay() {
  elapsed = 0
  frameAccum = 1
  lastTimestamp = performance.now()
  renderFrame(elapsed, ambientElapsed)
  if (!rafId)
    rafId = window.requestAnimationFrame(tick)
}

onMounted(() => {
  sceneCanvas = document.createElement('canvas')
  sceneCanvas.width = RAW_W
  sceneCanvas.height = RAW_H
  sceneCtx = sceneCanvas.getContext('2d', { willReadFrequently: true })

  maskCanvas = document.createElement('canvas')
  maskCanvas.width = RAW_W
  maskCanvas.height = RAW_H
  maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true })

  prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (prefersReducedMotion)
    elapsed = REDUCED_MOTION_TIME

  // 加载正面魂魄妖梦 5 帧序列精灵表（站定 / 眨眼 / 三段鞠躬）
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => {
    sheetImg = img
    sheetReady = true
    renderFrame(elapsed, ambientElapsed)
  }
  img.src = `${props.base}/img/youmu-sheet.webp`

  syncThemeTokens()

  themeObserver = new MutationObserver(() => {
    syncThemeTokens()
    renderFrame(elapsed, ambientElapsed)
  })
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'style'],
  })

  mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  mediaQuery.addEventListener('change', syncThemeTokens)

  // 待全站字体（寒蝉全圆体）就绪后立即重绘背景诗句
  void document.fonts?.ready.then(() => {
    renderFrame(elapsed, ambientElapsed)
  })

  renderFrame(elapsed, ambientElapsed)
  if (!prefersReducedMotion)
    rafId = window.requestAnimationFrame(tick)
})

function goBack() {
  if (window.history.length > 1)
    window.history.back()
  else
    window.location.href = `${props.base}/`
}

onBeforeUnmount(() => {
  if (rafId)
    window.cancelAnimationFrame(rafId)
  themeObserver?.disconnect()
  mediaQuery?.removeEventListener('change', syncThemeTokens)
})
</script>

<template>
  <section class="youmu-404" aria-label="404 页面未找到">
    <h1 class="youmu-404__sr-only">
      404 — 斩不断的东西，几乎没有……唯独您寻找的这个页面，确实不在白玉楼里。
    </h1>

    <div class="youmu-404__stage" title="点击重播动画" @click="replay">
      <canvas
        ref="canvasRef"
        class="youmu-404__canvas"
        :width="STAGE_W"
        :height="STAGE_H"
      ></canvas>
    </div>

    <div class="youmu-404__footer">
      <p class="youmu-404__tip">
        {{ tip }}
      </p>
      <div class="youmu-404__actions">
        <a class="youmu-404__home" :href="`${base}/blog`">
          <SvgIcon name="k-arrow-left" :size="15" class="k-arrow k-arrow--left" />
          <span class="youmu-404__home-label">{{ backHomeText }}</span>
          <span class="youmu-404__home-path" aria-hidden="true">~/blog</span>
        </a>
        <span class="youmu-404__dot" aria-hidden="true"></span>
        <button class="youmu-404__back" type="button" @click="goBack">
          返回上一页
        </button>
      </div>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.youmu-404 {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  width: 100%;
  padding: calc(var(--navbar-h) + 0.75rem) 1.25rem 1.75rem;
  color: var(--text-default);
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    background: radial-gradient(
      ellipse 56% 52% at 50% 48%,
      color-mix(in srgb, var(--primary) 7%, transparent) 0%,
      transparent 72%
    );
  }

  @media (max-width: 640px) {
    padding: calc(var(--navbar-h) + 0.5rem) 0.25rem 1.25rem;
  }
}

.youmu-404__sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.youmu-404__stage {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: min(64rem, 96vw);
  cursor: pointer;

  @media (max-width: 640px) {
    max-width: 100%;
  }
}

.youmu-404__canvas {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1440 / 778;
  background: transparent;
}

.youmu-404__footer {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.85rem;
  margin-top: -0.25rem;
  text-align: center;
}

.youmu-404__tip {
  margin: 0;
  font-size: 0.875rem;
  letter-spacing: 0.02em;
  color: color-mix(in srgb, var(--text-default) 58%, transparent);
}

.youmu-404__actions {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.85rem;
}

.youmu-404__home {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  min-height: 2.6rem;
  padding: 0.48rem 1.05rem 0.48rem 1rem;
  border: 1px solid color-mix(in srgb, var(--text-default) 14%, transparent);
  border-radius: 999px;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-default);
  background-color: color-mix(in srgb, var(--background-card) 72%, transparent);
  backdrop-filter: blur(10px);
  box-shadow: var(--shadow-subtle);
  transition:
    color 0.25s ease,
    border-color 0.25s ease,
    background-color 0.25s ease,
    box-shadow 0.25s ease,
    transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);

  &:hover {
    color: var(--primary);
    border-color: color-mix(in srgb, var(--primary) 42%, transparent);
    background-color: var(--background-card);
    transform: translateY(-1px);

    .youmu-404__home-path {
      color: var(--primary);
      opacity: 0.85;
    }
  }

  &:active {
    transform: translateY(0) scale(0.985);
  }

  &:focus-visible {
    outline: 2px solid var(--primary);
    outline-offset: 3px;
  }
}

.youmu-404__home-path {
  padding-left: 0.45rem;
  border-left: 1px solid color-mix(in srgb, var(--text-default) 14%, transparent);
  font-family: 'JetBrains Mono', 'Cascadia Code', Consolas, monospace;
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--text-default);
  opacity: 0.48;
  transition:
    color 0.25s ease,
    opacity 0.25s ease;
}

.youmu-404__dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background-color: color-mix(in srgb, var(--text-default) 28%, transparent);
}

.youmu-404__back {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: 2.4rem;
  padding: 0.35rem 0.25rem;
  border: none;
  font-size: 0.84rem;
  font-weight: 500;
  color: color-mix(in srgb, var(--text-default) 56%, transparent);
  background: transparent;
  cursor: pointer;
  transition: color 0.22s ease;

  &::after {
    content: '';
    position: absolute;
    left: 0.25rem;
    right: 0.25rem;
    bottom: 0.42rem;
    height: 1px;
    background-color: currentColor;
    transform: scaleX(0);
    transform-origin: left;
    transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
  }

  &:hover {
    color: var(--text-default);

    &::after {
      transform: scaleX(1);
    }
  }

  &:focus-visible {
    outline: 2px solid var(--primary);
    outline-offset: 2px;
    border-radius: 0.35rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .youmu-404__home,
  .youmu-404__arrow-line,
  .youmu-404__arrow-head,
  .youmu-404__back::after {
    transition: none;
  }
}
</style>
