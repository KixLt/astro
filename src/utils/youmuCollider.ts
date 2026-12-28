/**
 * 妖梦字符画与黑客帝国瀑布流共享的实时轮廓碰撞场
 * 由 YoumuHomeAscii 从每帧离屏画布提取平滑占据度与外法线场并按帧缓存，
 * MatrixRainBg 查询该场让下落字符流沿着妖梦的头、肩、手臂、手与半灵边缘顺滑滑落。
 */

export interface ColliderField {
  w: number
  h: number
  /** 平滑占据度 [0..1]（>0.12 表示靠近/接触人物边缘） */
  occ: Float32Array
  /** 单位外法线 X（指向人物外部空气） */
  nx: Float32Array
  /** 单位外法线 Y（指向人物外部空气） */
  ny: Float32Array
}

export interface ColliderSample {
  occ: number
  nx: number
  ny: number
  /** 相对人物中心线的水平偏移（-1..1），用于头顶平坦处稳定分流 */
  relX: number
}

interface ColliderState {
  active: boolean
  left: number
  top: number
  width: number
  height: number
  field: ColliderField | null
}

const state: ColliderState = {
  active: false,
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  field: null,
}

/** 从仅包含妖梦本体、半灵与双剑的离屏画布生成紧凑平滑碰撞场（约 110×155） */
export function buildColliderField(
  sourceCanvas: HTMLCanvasElement,
  gridW = 110,
  gridH = 155,
): ColliderField {
  const tmp = document.createElement('canvas')
  tmp.width = gridW
  tmp.height = gridH
  const ctx = tmp.getContext('2d', { willReadFrequently: true })
  const size = gridW * gridH
  const occ = new Float32Array(size)
  const nx = new Float32Array(size)
  const ny = new Float32Array(size)

  if (!ctx)
    return { w: gridW, h: gridH, occ, nx, ny }

  ctx.clearRect(0, 0, gridW, gridH)
  ctx.drawImage(sourceCanvas, 0, 0, gridW, gridH)
  const rgba = ctx.getImageData(0, 0, gridW, gridH).data

  // 1) 二值占据掩码 + 1 格膨胀（让字符贴着外轮廓外缘滑落而非埋入头发/肩部内部）
  const raw = new Uint8Array(size)
  for (let i = 0; i < size; i++) {
    if (rgba[i * 4 + 3] > 42)
      raw[i] = 1
  }

  let cur = new Float32Array(size)
  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      let hit = 0
      for (let dy = -1; dy <= 1 && !hit; dy++) {
        const yy = y + dy
        if (yy < 0 || yy >= gridH)
          continue
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx
          if (xx >= 0 && xx < gridW && raw[yy * gridW + xx]) {
            hit = 1
            break
          }
        }
      }
      cur[y * gridW + x] = hit
    }
  }

  // 2) 4 次 3×3 平滑模糊，生成连续光滑的边缘势场以提取平滑外法线
  let next = new Float32Array(size)
  for (let pass = 0; pass < 4; pass++) {
    for (let y = 0; y < gridH; y++) {
      const y0 = Math.max(0, y - 1)
      const y1 = Math.min(gridH - 1, y + 1)
      for (let x = 0; x < gridW; x++) {
        const x0 = Math.max(0, x - 1)
        const x1 = Math.min(gridW - 1, x + 1)
        let sum = 0
        let cnt = 0
        for (let yy = y0; yy <= y1; yy++) {
          const row = yy * gridW
          for (let xx = x0; xx <= x1; xx++) {
            sum += cur[row + xx]
            cnt++
          }
        }
        next[y * gridW + x] = sum / cnt
      }
    }
    const swap = cur
    cur = next
    next = swap
  }
  occ.set(cur)

  // 3) 负梯度计算指向人物外部空气的单位外法线
  for (let y = 1; y < gridH - 1; y++) {
    for (let x = 1; x < gridW - 1; x++) {
      const idx = y * gridW + x
      const gx = occ[idx + 1] - occ[idx - 1]
      const gy = occ[idx + gridW] - occ[idx - gridW]
      const len = Math.hypot(gx, gy)
      if (len > 1e-4) {
        nx[idx] = -gx / len
        ny[idx] = -gy / len
      }
    }
  }

  return { w: gridW, h: gridH, occ, nx, ny }
}

export function updateYoumuCollider(rect: DOMRect, field: ColliderField | null) {
  state.active = rect.width > 10 && rect.height > 10 && field !== null
  state.left = rect.left
  state.top = rect.top
  state.width = rect.width
  state.height = rect.height
  state.field = field
}

export function clearYoumuCollider() {
  state.active = false
  state.field = null
}

/** 在视口像素坐标 (vx, vy) 处双线性采样妖梦轮廓占据度与外法线 */
export function sampleYoumuCollider(vx: number, vy: number): ColliderSample | null {
  const f = state.field
  if (!state.active || !f)
    return null

  const u = (vx - state.left) / state.width
  const v = (vy - state.top) / state.height
  if (u <= 0 || u >= 1 || v <= 0 || v >= 1)
    return null

  const fx = u * (f.w - 1)
  const fy = v * (f.h - 1)
  const x0 = Math.floor(fx)
  const y0 = Math.floor(fy)
  const x1 = Math.min(f.w - 1, x0 + 1)
  const y1 = Math.min(f.h - 1, y0 + 1)
  const tx = fx - x0
  const ty = fy - y0

  const i00 = y0 * f.w + x0
  const i10 = y0 * f.w + x1
  const i01 = y1 * f.w + x0
  const i11 = y1 * f.w + x1

  const w00 = (1 - tx) * (1 - ty)
  const w10 = tx * (1 - ty)
  const w01 = (1 - tx) * ty
  const w11 = tx * ty

  const occ = f.occ[i00] * w00 + f.occ[i10] * w10 + f.occ[i01] * w01 + f.occ[i11] * w11
  if (occ < 0.04)
    return null

  let snx = f.nx[i00] * w00 + f.nx[i10] * w10 + f.nx[i01] * w01 + f.nx[i11] * w11
  let sny = f.ny[i00] * w00 + f.ny[i10] * w10 + f.ny[i01] * w01 + f.ny[i11] * w11
  const len = Math.hypot(snx, sny)
  if (len > 1e-4) {
    snx /= len
    sny /= len
  }

  return {
    occ,
    nx: snx,
    ny: sny,
    relX: u * 2 - 1,
  }
}
