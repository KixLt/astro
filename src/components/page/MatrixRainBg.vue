<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { sampleYoumuCollider } from '@/utils/youmuCollider'

const canvasRef = ref<HTMLCanvasElement | null>(null)

// 纯半角黑客帝国瀑布流字符集（等宽、无 CJK 重叠）
const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜｦﾝ:+-=*/|<>'

// 高密度列间距与步进：桌面 1440px 下约 160 列 × 2 错峰流 ≈ 320 股高密瀑布流
const COL_STEP = 9.2
const TRAIL_STEP = 12.2
const FONT_SIZE = 11.4
const TARGET_FPS = 30

interface TrailNode {
  x: number
  y: number
  ch: string
  edge: number
}

interface RainStream {
  colX: number
  x: number
  y: number
  vx: number
  vy: number
  baseSpeed: number
  maxTrail: number
  seed: number
  preferDir: number
  slideDir: number
  slideLock: number
  stallTime: number
  bypassTime: number
  distAccum: number
  onEdge: number
  trail: TrailNode[]
}

let streams: RainStream[] = []
let viewW = 0
let viewH = 0
let isDark = true
let reducedMotion = false
let rafId = 0
let lastTime = 0
let renderAccum = 0
let tickCount = 0

let observer: MutationObserver | null = null
let mediaQuery: MediaQueryList | null = null

function detectDark(): boolean {
  const explicit = document.documentElement.dataset.theme
  if (explicit === 'dark')
    return true
  if (explicit === 'light')
    return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function nextGlyph(seed: number, step: number): string {
  const idx = ((seed * 37 + step * 17 + tickCount * 5) >>> 0) % GLYPHS.length
  return GLYPHS[idx]
}

function resetStream(s: RainStream, initialRandomY = false) {
  s.x = s.colX
  s.y = initialRandomY
    ? Math.random() * (viewH + 340) - 240
    : -(16 + Math.random() * 190)
  s.vx = 0
  s.baseSpeed = 120 + Math.random() * 150
  s.vy = s.baseSpeed
  s.maxTrail = 15 + Math.floor(Math.random() * 18)
  s.slideDir = 0
  s.slideLock = 0
  s.stallTime = 0
  s.bypassTime = 0
  s.distAccum = 0
  s.onEdge = 0
  s.trail = []

  // 初始化时预填充拖尾，首屏立刻呈现饱满瀑布流
  if (initialRandomY) {
    for (let i = s.maxTrail - 1; i >= 0; i--) {
      const ty = s.y - i * TRAIL_STEP
      if (ty < -20 || ty > viewH + 20)
        continue
      const hit = sampleYoumuCollider(s.x, ty)
      if (hit && hit.occ > 0.35)
        continue
      s.trail.push({
        x: s.x,
        y: ty,
        ch: nextGlyph(s.seed, i),
        edge: hit ? Math.min(1, hit.occ * 2.2) : 0,
      })
    }
  }
}

function initStreams() {
  const cols = Math.max(28, Math.ceil(viewW / COL_STEP))
  const list: RainStream[] = []
  // 每列布置 2 股错峰水流，提高整体屏幕字符密度
  const layers = 2
  for (let c = 0; c < cols; c++) {
    for (let l = 0; l < layers; l++) {
      const colX = c * COL_STEP + COL_STEP * 0.5 + (l === 1 ? (c % 2 === 0 ? 1.4 : -1.4) : 0)
      const stream: RainStream = {
        colX,
        x: colX,
        y: 0,
        vx: 0,
        vy: 160,
        baseSpeed: 160,
        maxTrail: 20,
        seed: c * 31 + l * 97 + 7,
        preferDir: (c + l) % 2 === 0 ? 1 : -1,
        slideDir: 0,
        slideLock: 0,
        stallTime: 0,
        bypassTime: 0,
        distAccum: 0,
        onEdge: 0,
        trail: [],
      }
      resetStream(stream, true)
      list.push(stream)
    }
  }
  streams = list
}

function stepStream(s: RainStream, dt: number) {
  // 分段微步进，防止高速字符穿透细肩/手臂/刀鞘边缘
  const subSteps = 3
  const subDt = dt / subSteps

  for (let k = 0; k < subSteps; k++) {
    const prevX = s.x
    const prevY = s.y
    if (s.slideLock > 0)
      s.slideLock = Math.max(0, s.slideLock - subDt)
    if (s.bypassTime > 0)
      s.bypassTime = Math.max(0, s.bypassTime - subDt)

    const hit = s.bypassTime > 0 ? null : sampleYoumuCollider(s.x, s.y)

    if (hit && hit.occ >= 0.1) {
      const { occ, nx, ny, relX } = hit

      if (ny < 0.08) {
        // 撞击头顶、双肩、抬起的手臂/手背或半灵上缘：锁定滑行方向防止凹角震荡积字
        if (s.slideLock <= 0 || s.slideDir === 0) {
          let side = Math.abs(nx) > 0.16 ? Math.sign(nx) : (Math.abs(relX) > 0.04 ? Math.sign(relX) : s.preferDir)
          if (side === 0)
            side = s.preferDir
          s.slideDir = side
          s.slideLock = 0.28
        }

        // 切线方向（水平侧滑分量 + 持续向下分量，保证丝滑不停滞）
        let tx = s.slideDir * Math.max(0.58, Math.abs(ny) * 1.15)
        let ty = Math.max(0.42, Math.abs(nx) * 0.92)
        const tLen = Math.hypot(tx, ty) || 1
        tx /= tLen
        ty /= tLen

        const slideSpeed = s.baseSpeed * 0.92
        s.vx = s.vx * 0.3 + tx * slideSpeed * 0.7
        s.vy = s.vy * 0.3 + ty * slideSpeed * 0.7

        // 柔和外法线推离，仅沿横向与微弱纵向修正，避免把字符向上顶回凹角
        const push = Math.max(0, occ - 0.16) * 260
        s.x += (s.vx + nx * push) * subDt
        s.y += Math.max(s.baseSpeed * 0.22, s.vy + Math.min(0, ny) * push * 0.18) * subDt
      }
      else {
        // 经过脸颊侧、衣袖侧、手臂外侧、指尖与裙摆边缘：紧贴外缘顺流而下
        const push = Math.max(0, occ - 0.14) * 240
        s.vx = s.vx * 0.62 + nx * push * 0.52
        s.vy = s.vy * 0.45 + s.baseSpeed * 0.55
        s.x += s.vx * subDt
        s.y += s.vy * subDt
      }

      // 若陷入窄凹角导致纵向进展过慢，短暂放行滑脱，彻底杜绝字符堆积
      const progressY = s.y - prevY
      if (progressY < s.baseSpeed * subDt * 0.18) {
        s.stallTime += subDt
        if (s.stallTime > 0.18) {
          s.bypassTime = 0.26
          s.stallTime = 0
          s.vy = s.baseSpeed
        }
      }
      else {
        s.stallTime = Math.max(0, s.stallTime - subDt * 2)
      }

      s.onEdge = Math.min(1, s.onEdge + 0.45)
    }
    else {
      // 离开妖梦边缘后，横向速度迅速衰减，恢复垂直瀑布流下落
      s.vx *= 0.82
      s.vy += (s.baseSpeed - s.vy) * 0.25
      s.x += s.vx * subDt
      s.y += s.vy * subDt
      s.stallTime = 0
      s.onEdge = Math.max(0, s.onEdge - 0.18)
    }

    s.distAccum += Math.hypot(s.x - prevX, s.y - prevY)
    if (s.distAccum >= TRAIL_STEP) {
      s.distAccum -= TRAIL_STEP
      s.trail.push({
        x: s.x,
        y: s.y,
        ch: nextGlyph(s.seed, s.trail.length + Math.floor(s.y * 0.1)),
        edge: s.onEdge,
      })
      if (s.trail.length > s.maxTrail)
        s.trail.shift()
    }
  }

  // 整条拖尾完全离开底边后重置到顶部
  const tailTop = s.trail.length > 0 ? s.trail[0].y : s.y
  if (tailTop > viewH + 28 || s.x < -40 || s.x > viewW + 40)
    resetStream(s, false)
}

function drawFrame() {
  const canvas = canvasRef.value
  if (!canvas)
    return
  const ctx = canvas.getContext('2d')
  if (!ctx)
    return

  const dpr = canvas.width / Math.max(1, viewW)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  // 纯黑白二色底面
  ctx.fillStyle = isDark ? '#060709' : '#f6f7f9'
  ctx.fillRect(0, 0, viewW, viewH)

  ctx.font = `600 ${FONT_SIZE}px "JetBrains Mono", "Cascadia Code", Consolas, monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (let i = 0; i < streams.length; i++) {
    const s = streams[i]
    const len = s.trail.length
    if (len === 0)
      continue

    // 轻微字符闪烁（让瀑布流更具黑客帝国数字活感）
    if ((tickCount + i) % 9 === 0 && len > 2) {
      const mutIdx = (tickCount + s.seed) % (len - 1)
      s.trail[mutIdx].ch = nextGlyph(s.seed, tickCount + mutIdx)
    }

    for (let j = 0; j < len; j++) {
      const node = s.trail[j]
      if (node.y < -16 || node.y > viewH + 16)
        continue

      const isHead = j === len - 1
      const progress = (j + 1) / len // 0 (尾) -> 1 (头)

      if (isHead) {
        const headAlpha = isDark
          ? (node.edge > 0.2 ? 0.96 : 0.82)
          : (node.edge > 0.2 ? 0.78 : 0.58)
        ctx.fillStyle = isDark
          ? `rgba(255, 255, 255, ${headAlpha})`
          : `rgba(8, 10, 14, ${headAlpha})`
      }
      else {
        // 沿妖梦头/肩/手边缘滑落时的字符亮度适度增强，清晰勾勒出边缘流淌感
        const edgeBoost = node.edge * (isDark ? 0.28 : 0.2)
        const baseAlpha = isDark
          ? 0.055 + progress * progress * 0.34 + edgeBoost
          : 0.045 + progress * progress * 0.24 + edgeBoost
        const alpha = Math.min(isDark ? 0.82 : 0.65, baseAlpha)
        ctx.fillStyle = isDark
          ? `rgba(236, 240, 246, ${alpha.toFixed(3)})`
          : `rgba(16, 19, 25, ${alpha.toFixed(3)})`
      }

      ctx.fillText(node.ch, node.x, node.y)
    }
  }
}

function resize() {
  const canvas = canvasRef.value
  if (!canvas)
    return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  viewW = window.innerWidth
  viewH = window.innerHeight
  canvas.width = Math.round(viewW * dpr)
  canvas.height = Math.round(viewH * dpr)
  initStreams()
  drawFrame()
}

function loop(now: number) {
  if (!lastTime)
    lastTime = now
  const dt = Math.min((now - lastTime) / 1000, 0.05)
  lastTime = now

  renderAccum += dt
  const interval = 1 / TARGET_FPS
  if (renderAccum >= interval) {
    const step = Math.min(renderAccum, 0.06)
    renderAccum = 0
    tickCount++

    for (let i = 0; i < streams.length; i++)
      stepStream(streams[i], step)

    drawFrame()
  }

  rafId = window.requestAnimationFrame(loop)
}

function syncTheme() {
  isDark = detectDark()
  drawFrame()
}

onMounted(() => {
  isDark = detectDark()
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  resize()
  window.addEventListener('resize', resize)

  observer = new MutationObserver(syncTheme)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })

  mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  mediaQuery.addEventListener('change', syncTheme)

  if (!reducedMotion)
    rafId = window.requestAnimationFrame(loop)
})

onBeforeUnmount(() => {
  if (rafId)
    window.cancelAnimationFrame(rafId)
  window.removeEventListener('resize', resize)
  observer?.disconnect()
  mediaQuery?.removeEventListener('change', syncTheme)
})
</script>

<template>
  <canvas ref="canvasRef" class="matrix-rain-bg" aria-hidden="true"></canvas>
</template>

<style lang="scss" scoped>
.matrix-rain-bg {
  position: fixed;
  inset: 0;
  z-index: 0;
  width: 100vw;
  height: 100dvh;
  display: block;
  pointer-events: none;
  user-select: none;
}
</style>
