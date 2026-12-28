/**
 * 魂魄妖梦双剑（楼观剑 & 白楼剑）Canvas 2D 共享绘制模块
 * 404 页面与白玉楼首页共用同一套外观设定：
 * - 楼观剑：超长深青漆鞘太刀，金镡金箍，刀柄绘五瓣粉樱花，柄端缀一撮随风轻摆的幽灵蓬松白毛
 * - 白楼剑：较短银白漆鞘小太刀，银白金属箍与灰青菱形柄卷
 */

export interface TachiSpec {
  pivotX: number
  pivotY: number
  angle: number
  hiltStart: number
  tsubaPos: number
  scabbardEnd: number
  thickness: number
  curve: number
  scabbardDark: string
  scabbardMid: string
  scabbardHi: string
  fittingColor: string
  tsubaColor: string
  wrapBase: string
  wrapStripe: string
  sakuraPattern?: boolean
  ghostFurTuft?: boolean
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/** 绘制五瓣小樱花（用于楼观剑刀柄装饰） */
function drawSakuraFlower(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5
    ctx.save()
    ctx.rotate(ang)
    ctx.beginPath()
    ctx.ellipse(0, -r * 0.56, r * 0.36, r * 0.56, 0, 0, Math.PI * 2)
    ctx.fillStyle = i % 2 === 0 ? '#ffb3d1' : '#ffd6e8'
    ctx.fill()
    ctx.restore()
  }
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2)
  ctx.fillStyle = '#fef08a'
  ctx.fill()
  ctx.restore()
}

/** 绘制楼观剑柄端「幽灵般的蓬松白毛」 */
function drawGhostFurTuft(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  t: number,
  knotColor: string,
  scale = 1,
) {
  const sway = Math.sin(t * 2.7) * 4.0
  const wisp = Math.cos(t * 3.4) * 2.4

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-angle + 0.36)
  if (scale !== 1)
    ctx.scale(scale, scale)

  // 外层幽白灵气柔光
  const glow = ctx.createRadialGradient(-16, 4, 3, -18, 4, 30)
  glow.addColorStop(0, 'rgba(240, 250, 255, 0.52)')
  glow.addColorStop(0.6, 'rgba(205, 236, 255, 0.2)')
  glow.addColorStop(1, 'rgba(180, 224, 255, 0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(-18, 4, 30, 0, Math.PI * 2)
  ctx.fill()

  // 底层蓬松绒毛轮廓（软绵云团 + 幽灵飘尾）
  ctx.beginPath()
  ctx.moveTo(-1, -4)
  ctx.bezierCurveTo(-11, -15, -23, -13 + wisp * 0.4, -33, -5 + sway * 0.5)
  ctx.quadraticCurveTo(-44, -1 + sway, -49, -7 + sway * 1.1)
  ctx.quadraticCurveTo(-42, 6 + sway * 0.85, -45, 13 + sway)
  ctx.quadraticCurveTo(-34, 14 + sway * 0.6, -36, 20 + sway * 0.8)
  ctx.bezierCurveTo(-24, 21 + wisp * 0.4, -12, 16, -1, 5)
  ctx.closePath()
  const furGrad = ctx.createLinearGradient(-2, -10, -45, 16)
  furGrad.addColorStop(0, '#ffffff')
  furGrad.addColorStop(0.55, '#e8f5ff')
  furGrad.addColorStop(1, '#c3e0f7')
  ctx.fillStyle = furGrad
  ctx.fill()
  ctx.lineWidth = 1.6
  ctx.strokeStyle = 'rgba(110, 146, 178, 0.58)'
  ctx.stroke()

  // 中层蓬松团簇高光
  const puffs: Array<[number, number, number, number, string]> = [
    [-10, -2, 9.5, 8, '#f7fbff'],
    [-20, -3 + wisp * 0.25, 10.5, 8.5, '#ffffff'],
    [-18, 7 + wisp * 0.2, 9.5, 7.5, '#dceefa'],
    [-29, 3 + sway * 0.45, 8.5, 7, '#eef8ff'],
    [-35, 1 + sway * 0.65, 6.8, 5, '#ffffff'],
  ]
  for (const [px, py, rx, ry, col] of puffs) {
    ctx.beginPath()
    ctx.ellipse(px, py, rx, ry, -0.2, 0, Math.PI * 2)
    ctx.fillStyle = col
    ctx.fill()
  }

  // 柄端束毛金环
  ctx.fillStyle = knotColor
  ctx.beginPath()
  ctx.ellipse(-1, 0.5, 3.6, 5.2, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = 1.4
  ctx.strokeStyle = '#18222b'
  ctx.stroke()

  ctx.restore()
}

/** 沿太刀自然弧度（反り）绘制单柄赛璐璐风太刀 */
export function drawTachi(ctx: CanvasRenderingContext2D, spec: TachiSpec, t: number, tuftScale = 1) {
  const {
    pivotX,
    pivotY,
    angle,
    hiltStart,
    tsubaPos,
    scabbardEnd,
    thickness,
    curve,
    scabbardDark,
    scabbardMid,
    scabbardHi,
    fittingColor,
    tsubaColor,
    wrapBase,
    wrapStripe,
    sakuraPattern,
    ghostFurTuft,
  } = spec

  const span = scabbardEnd - hiltStart
  const samplePoint = (s: number) => {
    const u = (s - hiltStart) / span
    const centered = 2 * u - 1
    const y = curve * (1 - centered * centered)
    const dyds = (-4 * curve * centered) / span
    const len = Math.hypot(1, dyds)
    return { x: s, y, nx: -dyds / len, ny: 1 / len }
  }

  const traceStrip = (s0: number, s1: number, hw0: number, hw1: number, steps = 20) => {
    ctx.beginPath()
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      const s = lerp(s0, s1, f)
      const p = samplePoint(s)
      const hw = lerp(hw0, hw1, f)
      const px = p.x - p.nx * hw
      const py = p.y - p.ny * hw
      if (i === 0)
        ctx.moveTo(px, py)
      else
        ctx.lineTo(px, py)
    }
    for (let i = steps; i >= 0; i--) {
      const f = i / steps
      const s = lerp(s0, s1, f)
      const p = samplePoint(s)
      const hw = lerp(hw0, hw1, f)
      ctx.lineTo(p.x + p.nx * hw, p.y + p.ny * hw)
    }
    ctx.closePath()
  }

  ctx.save()
  ctx.translate(pivotX, pivotY)
  ctx.rotate(angle)

  const halfW = thickness * 0.5

  // 1) 刀鞘主体
  traceStrip(tsubaPos + 3, scabbardEnd, halfW, halfW * 0.78, 28)
  ctx.fillStyle = scabbardMid
  ctx.fill()
  ctx.lineWidth = 2.0
  ctx.strokeStyle = '#18222b'
  ctx.stroke()

  // 刀鞘受光高光脊线 & 下缘阴影层
  traceStrip(tsubaPos + 5, scabbardEnd - 4, halfW * 0.85, halfW * 0.68, 24)
  ctx.save()
  ctx.clip()
  ctx.beginPath()
  for (let i = 0; i <= 24; i++) {
    const s = lerp(tsubaPos + 5, scabbardEnd - 4, i / 24)
    const p = samplePoint(s)
    const px = p.x - p.nx * (halfW * 0.42)
    const py = p.y - p.ny * (halfW * 0.42)
    if (i === 0)
      ctx.moveTo(px, py)
    else
      ctx.lineTo(px, py)
  }
  ctx.lineWidth = thickness * 0.34
  ctx.lineCap = 'round'
  ctx.strokeStyle = scabbardHi
  ctx.stroke()

  ctx.beginPath()
  for (let i = 0; i <= 24; i++) {
    const s = lerp(tsubaPos + 5, scabbardEnd - 4, i / 24)
    const p = samplePoint(s)
    const px = p.x + p.nx * (halfW * 0.52)
    const py = p.y + p.ny * (halfW * 0.52)
    if (i === 0)
      ctx.moveTo(px, py)
    else
      ctx.lineTo(px, py)
  }
  ctx.lineWidth = thickness * 0.36
  ctx.strokeStyle = scabbardDark
  ctx.stroke()
  ctx.restore()

  // 2) 鲤口、足金物环与鞘尻
  const bands: Array<[number, number]> = [
    [tsubaPos + 3, tsubaPos + 13],
    [scabbardEnd - 62, scabbardEnd - 54],
    [scabbardEnd - 15, scabbardEnd + 1],
  ]
  for (const [b0, b1] of bands) {
    traceStrip(b0, b1, halfW * 1.04, halfW * 0.9, 6)
    ctx.fillStyle = fittingColor
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = '#18222b'
    ctx.stroke()
  }

  // 3) 刀柄主体（楼观剑绘五瓣樱花，白楼剑绘菱形柄卷）
  traceStrip(hiltStart, tsubaPos - 2, halfW * 0.92, halfW * 0.98, 14)
  ctx.fillStyle = wrapBase
  ctx.fill()
  ctx.lineWidth = 1.8
  ctx.strokeStyle = '#18222b'
  ctx.stroke()

  const hiltStartInner = hiltStart + 8
  const hiltEndInner = tsubaPos - 8
  const hiltLen = hiltEndInner - hiltStartInner

  if (sakuraPattern) {
    ctx.save()
    traceStrip(hiltStartInner, hiltEndInner, halfW * 0.88, halfW * 0.92, 12)
    ctx.clip()
    const flowerCount = 3
    for (let i = 0; i < flowerCount; i++) {
      const sc = hiltStartInner + ((i + 0.5) / flowerCount) * hiltLen
      const p = samplePoint(sc)
      const off = (i % 2 === 0 ? -1 : 1) * halfW * 0.14
      drawSakuraFlower(ctx, p.x + p.nx * off, p.y + p.ny * off, halfW * 0.86, i * 0.7)
    }
    for (let i = 0; i < flowerCount - 1; i++) {
      const sc = hiltStartInner + ((i + 1) / flowerCount) * hiltLen
      const p = samplePoint(sc)
      ctx.fillStyle = '#fbcfe8'
      ctx.beginPath()
      ctx.ellipse(p.x - p.nx * 2.2, p.y - p.ny * 2.2, 2.8, 1.5, 0.5, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
  else {
    const diamonds = Math.max(4, Math.round(hiltLen / 9.2))
    for (let i = 0; i < diamonds; i++) {
      const sc = hiltStartInner + ((i + 0.5) / diamonds) * hiltLen
      const p = samplePoint(sc)
      const tx = p.ny
      const ty = -p.nx
      const rx = (hiltLen / diamonds) * 0.36
      const ry = halfW * 0.62
      ctx.beginPath()
      ctx.moveTo(p.x - tx * rx, p.y - ty * rx)
      ctx.lineTo(p.x - p.nx * ry, p.y - p.ny * ry)
      ctx.lineTo(p.x + tx * rx, p.y + ty * rx)
      ctx.lineTo(p.x + p.nx * ry, p.y + p.ny * ry)
      ctx.closePath()
      ctx.fillStyle = wrapStripe
      ctx.fill()
    }
  }

  // 柄头与缘金属箍
  for (const [f0, f1] of [[hiltStart - 2, hiltStart + 7], [tsubaPos - 9, tsubaPos - 2]] as const) {
    traceStrip(f0, f1, halfW * 0.98, halfW * 1.02, 4)
    ctx.fillStyle = fittingColor
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = '#18222b'
    ctx.stroke()
  }

  // 4) 雕花刀镡
  const tp = samplePoint(tsubaPos)
  const tAngle = Math.atan2(-tp.nx, tp.ny)
  ctx.save()
  ctx.translate(tp.x, tp.y)
  ctx.rotate(tAngle)
  ctx.beginPath()
  ctx.ellipse(0, 0, 4.4, thickness * 1.15, 0, 0, Math.PI * 2)
  ctx.fillStyle = tsubaColor
  ctx.fill()
  ctx.lineWidth = 2.0
  ctx.strokeStyle = '#18222b'
  ctx.stroke()

  ctx.beginPath()
  ctx.ellipse(-0.6, -thickness * 0.35, 1.5, thickness * 0.42, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)'
  ctx.fill()
  ctx.restore()

  // 5) 楼观剑柄端：幽灵般的蓬松白毛
  if (ghostFurTuft) {
    const kp = samplePoint(hiltStart - 2)
    drawGhostFurTuft(ctx, kp.x, kp.y, angle, t, fittingColor, tuftScale)
  }

  ctx.restore()
}

export const ROUKANKEN_PALETTE = {
  scabbardDark: '#172b30',
  scabbardMid: '#2f5c5b',
  scabbardHi: '#85c4ba',
  fittingColor: '#ebd48f',
  tsubaColor: '#f0da96',
  wrapBase: '#22383d',
  wrapStripe: '#ffb3d1',
  sakuraPattern: true,
  ghostFurTuft: true,
} as const

export const HAKUROUKEN_PALETTE = {
  scabbardDark: '#7a90a6',
  scabbardMid: '#cddceb',
  scabbardHi: '#f4faff',
  fittingColor: '#edf5ff',
  tsubaColor: '#dce9f7',
  wrapBase: '#486675',
  wrapStripe: '#eef7ff',
} as const
