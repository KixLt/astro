<script setup lang="ts">
import type { ColliderField } from '@/utils/youmuCollider'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { buildColliderField, clearYoumuCollider, updateYoumuCollider } from '@/utils/youmuCollider'
import { drawTachi, HAKUROUKEN_PALETTE, ROUKANKEN_PALETTE } from '@/utils/youmuSwords'

const props = defineProps<{
  base: string
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const isDark = ref(true)

const STAGE_W = 440
const STAGE_H = 620
const COLS = 148
const ROWS = 118
const CYCLE_DURATION = 9.6
const TARGET_FPS = 30

// 7 帧像素锁定精灵表（youmu-stand.webp，3080 × 620，单帧 440 × 620）：
// 0: 站定睁眼（右手扶剑柄、左手扶剑鞘尾端、微侧露左颊）
// 1: 站定眨眼（自然闭目）
// 2: 左手轻离剑鞘尾端抬起
// 3: 左手探向身侧半灵
// 4: 左手轻抚半灵下侧
// 5: 左手轻抚半灵顶端（睁眼注视）
// 6: 左手轻抚半灵顶端（温柔闭眼微笑）
interface TimelineSegment {
  end: number
  frame: number
  petting: boolean
}

const TIMELINE: TimelineSegment[] = [
  { end: 1.75, frame: 0, petting: false },
  { end: 1.94, frame: 1, petting: false }, // 自然眨眼 #1
  { end: 3.05, frame: 0, petting: false },
  { end: 3.30, frame: 2, petting: false }, // 左手轻离剑鞘
  { end: 3.55, frame: 3, petting: false }, // 伸向半灵
  { end: 4.02, frame: 4, petting: true }, // 轻抚半灵下颊
  { end: 4.55, frame: 5, petting: true }, // 抚过半灵头顶
  { end: 5.45, frame: 6, petting: true }, // 温柔闭眼轻抚
  { end: 5.95, frame: 4, petting: true }, // 第二次轻抚（睁眼）
  { end: 6.48, frame: 5, petting: true }, // 再次轻抚头顶
  { end: 7.18, frame: 6, petting: true }, // 闭眼微笑收尾
  { end: 7.45, frame: 3, petting: false }, // 左手缓收
  { end: 7.72, frame: 2, petting: false }, // 落回剑鞘方向
  { end: 8.95, frame: 0, petting: false }, // 复归静立持鞘
  { end: 9.14, frame: 1, petting: false }, // 自然眨眼 #2
  { end: CYCLE_DURATION, frame: 0, petting: false },
]

interface Petal {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  phase: number
  speed: number
}

const PETALS: Petal[] = Array.from({ length: 9 }, (_, i) => ({
  x: (i * 0.13 + 0.06) % 1,
  y: (i * 0.19 + 0.08) % 1,
  vx: -(0.008 + (i % 3) * 0.004),
  vy: 0.011 + (i % 4) * 0.003,
  size: 2.3 + (i % 3) * 0.9,
  phase: i * 1.45,
  speed: 1.0 + (i % 3) * 0.35,
}))

interface Mote {
  ox: number
  oy: number
  speed: number
  phase: number
  size: number
}

const AFFECTION_MOTES: Mote[] = [
  { ox: -18, oy: -28, speed: 1.15, phase: 0.0, size: 2.4 },
  { ox: 14, oy: -34, speed: 1.35, phase: 1.2, size: 2.0 },
  { ox: -4, oy: -42, speed: 0.95, phase: 2.4, size: 2.6 },
  { ox: 26, oy: -16, speed: 1.25, phase: 3.6, size: 1.9 },
  { ox: -26, oy: -8, speed: 1.10, phase: 4.8, size: 2.1 },
]

// 盲文 2×4 点阵位图掩码
const BRAILLE_BITS = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
] as const

let rafId = 0
let startTime = 0
let lastRenderAt = 0
let elapsedOffset = 0
let reducedMotion = false
let observer: MutationObserver | null = null
let mediaQuery: MediaQueryList | null = null

let sheetImg: HTMLImageElement | null = null
let sheetReady = false

let sceneCanvas: HTMLCanvasElement | null = null
let sceneCtx: CanvasRenderingContext2D | null = null
let sampleCanvas: HTMLCanvasElement | null = null
let sampleCtx: CanvasRenderingContext2D | null = null
let colliderCanvas: HTMLCanvasElement | null = null
let colliderCtx: CanvasRenderingContext2D | null = null
const colliderCache = new Map<number, ColliderField>()
let lastColliderFrame = -1
let cachedRect: DOMRect | null = null
let resizeObserver: ResizeObserver | null = null

function detectDark(): boolean {
  const explicit = document.documentElement.dataset.theme
  if (explicit === 'dark')
    return true
  if (explicit === 'light')
    return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function getTimelineState(sec: number): TimelineSegment {
  const t = ((sec % CYCLE_DURATION) + CYCLE_DURATION) % CYCLE_DURATION
  for (const seg of TIMELINE) {
    if (t < seg.end)
      return seg
  }
  return TIMELINE[0]
}

function drawGroundShadow(ctx: CanvasRenderingContext2D, dark: boolean) {
  // 站定双足下方柔和中性月影，自然贴合黑白矩阵背景
  const grad = ctx.createRadialGradient(216, 594, 8, 216, 594, 108)
  if (dark) {
    grad.addColorStop(0, 'rgba(215, 224, 236, 0.22)')
    grad.addColorStop(0.55, 'rgba(180, 194, 210, 0.08)')
    grad.addColorStop(1, 'rgba(180, 194, 210, 0)')
  }
  else {
    grad.addColorStop(0, 'rgba(24, 28, 36, 0.18)')
    grad.addColorStop(0.55, 'rgba(24, 28, 36, 0.07)')
    grad.addColorStop(1, 'rgba(24, 28, 36, 0)')
  }
  ctx.save()
  ctx.translate(216, 594)
  ctx.scale(1, 0.22)
  ctx.translate(-216, -594)
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(216, 594, 108, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/**
 * 在妖梦背后绘制与 404 页面外观完全一致的双剑（背影水平镜像对应 404 正面方向）：
 * - 白楼剑：银白漆鞘短太刀，横佩于后腰际
 * - 楼观剑：深青漆鞘超长太刀，由右肩斜背至左下腰侧，樱花刀柄与蓬松幽灵白毛自然探出右肩上方（与左侧半灵零遮挡）
 */
function drawBackSwords(ctx: CanvasRenderingContext2D, sec: number) {
  const breatheY = Math.sin(sec * 2.1) * 1.1
  const subtleSway = Math.sin(sec * 1.7) * 0.01
  const spineX = 216

  ctx.save()
  // 背影与 404 正面互为 180° 水平镜像：让楼观剑樱花刀柄与蓬松白毛位于妖梦右肩上方（画面右上），剑鞘斜落左下
  ctx.translate(spineX, 0)
  ctx.scale(-1, 1)
  ctx.translate(-spineX, 0)

  // 1) 白楼剑（较短银白漆鞘小太刀，水平横佩于后背腰部正中 y=216）
  drawTachi(ctx, {
    pivotX: spineX + 2,
    pivotY: 216 + breatheY,
    angle: 0.08 + subtleSway,
    hiltStart: -112,
    tsubaPos: -74,
    scabbardEnd: 108,
    thickness: 9.4,
    curve: 5.5,
    ...HAKUROUKEN_PALETTE,
  }, sec)

  // 2) 楼观剑（超长深青漆鞘太刀，斜背在背后，带五瓣樱花刀柄与幽灵蓬松白毛）
  drawTachi(ctx, {
    pivotX: spineX + 4,
    pivotY: 206 + breatheY,
    angle: 0.86 - subtleSway * 0.7,
    hiltStart: -156,
    tsubaPos: -86,
    scabbardEnd: 172,
    thickness: 12.6,
    curve: 12,
    ...ROUKANKEN_PALETTE,
  }, sec, 0.86)

  ctx.restore()
}

function drawMyonAuraAndMotes(ctx: CanvasRenderingContext2D, sec: number, petting: boolean, dark: boolean) {
  // 半灵位于左侧身旁（精灵图约 x=84, y=140），叠加极轻月晕脉冲与抚摸时的星点微光
  const cx = 84
  const cy = 140
  const pulse = 0.72 + 0.28 * Math.sin(sec * 2.4)

  const aura = ctx.createRadialGradient(cx, cy, 12, cx, cy, petting ? 68 : 54)
  if (dark) {
    aura.addColorStop(0, `rgba(218, 248, 242, ${(petting ? 0.26 : 0.16) * pulse})`)
    aura.addColorStop(0.6, `rgba(132, 224, 200, ${(petting ? 0.12 : 0.06) * pulse})`)
    aura.addColorStop(1, 'rgba(132, 224, 200, 0)')
  }
  else {
    aura.addColorStop(0, `rgba(56, 138, 114, ${(petting ? 0.16 : 0.09) * pulse})`)
    aura.addColorStop(1, 'rgba(56, 138, 114, 0)')
  }
  ctx.fillStyle = aura
  ctx.beginPath()
  ctx.arc(cx, cy, petting ? 68 : 54, 0, Math.PI * 2)
  ctx.fill()

  if (!petting)
    return

  // 抚摸半灵时升起柔粉与玉青光点
  for (let i = 0; i < AFFECTION_MOTES.length; i++) {
    const m = AFFECTION_MOTES[i]
    const p = (sec * m.speed + m.phase) % 1
    const mx = cx + m.ox + Math.sin(sec * 3 + m.phase) * 5
    const my = cy + m.oy - p * 34
    const alpha = Math.sin(p * Math.PI) * 0.92
    ctx.fillStyle = i % 2 === 0
      ? (dark ? `rgba(248, 198, 218, ${alpha})` : `rgba(202, 86, 122, ${alpha})`)
      : (dark ? `rgba(164, 244, 220, ${alpha})` : `rgba(26, 124, 96, ${alpha})`)
    ctx.beginPath()
    ctx.arc(mx, my, m.size, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawPetals(ctx: CanvasRenderingContext2D, sec: number, dark: boolean) {
  ctx.fillStyle = dark ? '#f4b8ce' : '#c65a82'
  for (const p of PETALS) {
    const px = (((p.x + p.vx * sec) % 1) + 1) % 1 * STAGE_W
    const py = (((p.y + p.vy * sec) % 1) + 1) % 1 * STAGE_H
    const rot = sec * p.speed + p.phase
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(rot)
    ctx.beginPath()
    ctx.ellipse(0, 0, p.size * 1.35, p.size * 0.65, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

function getContainedRect(el: HTMLElement): DOMRect {
  const r = el.getBoundingClientRect()
  const stageAspect = STAGE_W / STAGE_H
  const boxAspect = r.width / Math.max(1, r.height)
  if (boxAspect > stageAspect) {
    const w = r.height * stageAspect
    return new DOMRect(r.left + (r.width - w) * 0.5, r.top, w, r.height)
  }
  const h = r.width / stageAspect
  return new DOMRect(r.left, r.top + (r.height - h) * 0.5, r.width, h)
}

function syncColliderRect() {
  const el = canvasRef.value
  if (!el)
    return
  cachedRect = getContainedRect(el)
  if (lastColliderFrame >= 0) {
    const field = colliderCache.get(lastColliderFrame) ?? null
    updateYoumuCollider(cachedRect, field)
  }
}

function ensureFrameCollider(frameIdx: number) {
  if (!sheetReady || !sheetImg || !colliderCanvas || !colliderCtx)
    return

  let field = colliderCache.get(frameIdx)
  if (!field) {
    // 仅提取妖梦人物本体（头、发、双肩、手臂、手、裙摆）与半灵的干净轮廓，排除细长双剑避免肩/腰夹角积字
    colliderCtx.clearRect(0, 0, STAGE_W, STAGE_H)
    colliderCtx.drawImage(sheetImg, frameIdx * STAGE_W, 0, STAGE_W, STAGE_H, 0, 0, STAGE_W, STAGE_H)
    field = buildColliderField(colliderCanvas)
    colliderCache.set(frameIdx, field)
  }

  if (frameIdx !== lastColliderFrame || !cachedRect) {
    lastColliderFrame = frameIdx
    if (!cachedRect && canvasRef.value)
      cachedRect = getContainedRect(canvasRef.value)
    if (cachedRect)
      updateYoumuCollider(cachedRect, field)
  }
}

function drawScene(ctx: CanvasRenderingContext2D, sec: number, dark: boolean) {
  ctx.clearRect(0, 0, STAGE_W, STAGE_H)

  const seg = getTimelineState(sec)
  ensureFrameCollider(seg.frame)

  drawGroundShadow(ctx, dark)
  drawMyonAuraAndMotes(ctx, sec, seg.petting, dark)

  if (sheetReady && sheetImg) {
    const srcX = seg.frame * STAGE_W
    ctx.drawImage(sheetImg, srcX, 0, STAGE_W, STAGE_H, 0, 0, STAGE_W, STAGE_H)
  }

  // 双剑背负在妖梦背上（与 404 外观统一）
  drawBackSwords(ctx, sec)

  drawPetals(ctx, sec, dark)
}

function renderFrame(sec: number) {
  const canvas = canvasRef.value
  if (!canvas || !sceneCanvas || !sceneCtx || !sampleCanvas || !sampleCtx)
    return

  const dark = isDark.value
  drawScene(sceneCtx, sec, dark)

  const subW = COLS * 2
  const subH = ROWS * 4
  if (sampleCanvas.width !== subW || sampleCanvas.height !== subH) {
    sampleCanvas.width = subW
    sampleCanvas.height = subH
  }
  sampleCtx.clearRect(0, 0, subW, subH)
  sampleCtx.drawImage(sceneCanvas, 0, 0, subW, subH)
  const pixels = sampleCtx.getImageData(0, 0, subW, subH).data

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const outW = Math.round(STAGE_W * dpr)
  const outH = Math.round(STAGE_H * dpr)
  if (canvas.width !== outW || canvas.height !== outH) {
    canvas.width = outW
    canvas.height = outH
  }

  const ctx = canvas.getContext('2d')
  if (!ctx)
    return

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, STAGE_W, STAGE_H)

  const cellW = STAGE_W / COLS
  const cellH = STAGE_H / ROWS
  const fontSize = Math.max(4, Math.min(cellH * 1.18, cellW * 2.08))
  ctx.font = `600 ${fontSize.toFixed(2)}px "JetBrains Mono", "Cascadia Code", Consolas, monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (let row = 0; row < ROWS; row++) {
    const py = row * cellH + cellH * 0.52
    for (let col = 0; col < COLS; col++) {
      let mask = 0
      let sr = 0
      let sg = 0
      let sb = 0
      let sa = 0
      let count = 0

      for (let dy = 0; dy < 4; dy++) {
        const sy = row * 4 + dy
        for (let dx = 0; dx < 2; dx++) {
          const sx = col * 2 + dx
          const i = (sy * subW + sx) * 4
          const a = pixels[i + 3]
          if (a < 34)
            continue

          const r = pixels[i]
          const g = pixels[i + 1]
          const b = pixels[i + 2]
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
          const dotOn = dark
            ? (a > 64 && lum > 0.045)
            : (a > 64 && lum < 0.992)

          if (dotOn)
            mask |= BRAILLE_BITS[dy][dx]

          sr += r
          sg += g
          sb += b
          sa += a
          count++
        }
      }

      if (mask === 0 || count === 0)
        continue

      const ar = Math.round(sr / count)
      const ag = Math.round(sg / count)
      const ab = Math.round(sb / count)
      const alpha = Math.min(1, (sa / (count * 255)) * 1.15)

      if (dark) {
        // 暗色模式：适度提亮暗部刀鞘与黑丝带，保留发丝、白肌与玉绿褶裙的原色层次
        const cr = Math.min(255, Math.round(ar * 0.95 + 24))
        const cg = Math.min(255, Math.round(ag * 0.97 + 26))
        const cb = Math.min(255, Math.round(ab * 0.97 + 26))
        ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`
      }
      else {
        // 亮色模式：高对比青墨着色，保留玉绿褶裙、黑丝带、漆黑刀鞘与清晰碧眼层次
        const lum = (0.299 * ar + 0.587 * ag + 0.114 * ab) / 255
        const gain = lum > 0.78 ? 0.56 : 0.72
        const cr = Math.max(10, Math.round(ar * gain))
        const cg = Math.max(16, Math.round(ag * (gain + 0.04)))
        const cb = Math.max(18, Math.round(ab * (gain + 0.05)))
        ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${Math.min(0.98, alpha * 0.96).toFixed(3)})`
      }

      ctx.fillText(String.fromCharCode(0x2800 + mask), col * cellW + cellW * 0.5, py)
    }
  }
}

function triggerPetCycle() {
  // 点击时立即平滑进入抚摸半灵动作
  const nowSec = (performance.now() - startTime) / 1000
  elapsedOffset = 3.05 - nowSec
  renderFrame(3.05)
}

function loop(now: number) {
  if (!startTime)
    startTime = now

  const minInterval = 1000 / TARGET_FPS
  if (now - lastRenderAt >= minInterval) {
    lastRenderAt = now
    const sec = reducedMotion ? 0 : (now - startTime) / 1000 + elapsedOffset
    renderFrame(sec)
  }

  if (!reducedMotion)
    rafId = window.requestAnimationFrame(loop)
}

function syncTheme() {
  isDark.value = detectDark()
  const sec = reducedMotion ? 0 : ((performance.now() - startTime) / 1000 + elapsedOffset)
  renderFrame(Math.max(0, sec))
}

onMounted(() => {
  isDark.value = detectDark()
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  sceneCanvas = document.createElement('canvas')
  sceneCanvas.width = STAGE_W
  sceneCanvas.height = STAGE_H
  sceneCtx = sceneCanvas.getContext('2d')

  sampleCanvas = document.createElement('canvas')
  sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true })

  colliderCanvas = document.createElement('canvas')
  colliderCanvas.width = STAGE_W
  colliderCanvas.height = STAGE_H
  colliderCtx = colliderCanvas.getContext('2d', { willReadFrequently: true })

  const img = new Image()
  img.decoding = 'async'
  img.onload = () => {
    sheetImg = img
    sheetReady = true
    colliderCache.clear()
    lastColliderFrame = -1
    syncColliderRect()
    const sec = reducedMotion ? 0 : ((performance.now() - startTime) / 1000 + elapsedOffset)
    renderFrame(Math.max(0, sec))
  }
  img.src = `${props.base}/img/youmu-stand.webp?v=back-swords`

  window.addEventListener('resize', syncColliderRect, { passive: true })
  window.addEventListener('scroll', syncColliderRect, { passive: true })
  if (canvasRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(syncColliderRect)
    resizeObserver.observe(canvasRef.value)
  }

  observer = new MutationObserver(syncTheme)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })

  mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  mediaQuery.addEventListener('change', syncTheme)

  startTime = performance.now()
  if (reducedMotion)
    renderFrame(0)
  else
    rafId = window.requestAnimationFrame(loop)
})

onBeforeUnmount(() => {
  if (rafId)
    window.cancelAnimationFrame(rafId)
  window.removeEventListener('resize', syncColliderRect)
  window.removeEventListener('scroll', syncColliderRect)
  resizeObserver?.disconnect()
  clearYoumuCollider()
  observer?.disconnect()
  mediaQuery?.removeEventListener('change', syncTheme)
})
</script>

<template>
  <canvas
    ref="canvasRef"
    class="youmu-home-ascii"
    role="img"
    aria-label="魂魄妖梦背负楼观剑与白楼剑静立、轻眨眼并伸左手轻抚身侧半灵字符画动画"
    title="轻触可让妖梦摸摸半灵"
    @click="triggerPetCycle"
  ></canvas>
</template>

<style lang="scss" scoped>
.youmu-home-ascii {
  display: block;
  max-width: min(100%, 440px);
  max-height: 100%;
  width: auto;
  height: 100%;
  aspect-ratio: 440 / 620;
  object-fit: contain;
  cursor: pointer;
  pointer-events: auto;
  user-select: none;
}
</style>
