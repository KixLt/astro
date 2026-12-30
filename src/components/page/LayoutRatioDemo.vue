<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

type PresetId = 'current' | 'fuwari' | 'vitepress' | 'astropaper' | 'starlight' | 'comeau' | 'hybrid'

interface LayoutSpec {
  containerPx: number
  gutterLeftPx: number
  gutterRightPx: number
  leftPx: number
  middlePx: number
  prosePx: number
  codePx: number
  rightPx: number
  rightMode: 'column' | 'floating' | 'stacked' | 'hidden'
  leftMode: 'column' | 'stacked' | 'hidden'
  columnsLabel: string
  gapPx: number
}

interface PresetDef {
  id: PresetId
  name: string
  project: string
  repo: string
  tag: string
  summary: string
  formula: string
  pros: string
  cons: string
  compute: (vw: number) => LayoutSpec
}

defineProps<{
  base: string
  sampleTitle: string
  sampleDate: string
  sampleCategory: string
  sampleTags: string[]
}>()

const VIEWPORT_CHIPS = [
  { label: '真实窗口', width: 0 },
  { label: '390 手机', width: 390 },
  { label: '768 平板', width: 768 },
  { label: '1024 窄本', width: 1024 },
  { label: '1280 13寸', width: 1280 },
  { label: '1440 MacBook', width: 1440 },
  { label: '1920 1080p', width: 1920 },
  { label: '2560 2K', width: 2560 },
]

const MATRIX_WIDTHS = [390, 768, 1024, 1280, 1440, 1920, 2560]

const PRESETS: PresetDef[] = [
  {
    id: 'current',
    name: '现网基线 (80%)',
    project: '当前 astro_blog',
    repo: 'PageLayout.astro + GridShell.astro',
    tag: '对照组',
    summary: 'PC 端外框固定 80%，双侧栏各死占 17.5rem (280px)；<1024px 切 100%。',
    formula: 'width: 80% (>=1024px) | grid: 280px 1fr 280px',
    pros: '规则直白；1440px 屏幕下视觉比例还算凑合。',
    cons: '1024–1280px 中间栏被压到 227–432px 极窄；1920–2560px 超宽屏正文无限拉宽到 944–1456px，阅读易丢行。',
    compute(vw) {
      const gap = vw < 768 ? 12 : 16
      if (vw < 768) {
        const pad = 12
        const container = vw - pad * 2
        return {
          containerPx: container,
          gutterLeftPx: pad,
          gutterRightPx: pad,
          leftPx: 0,
          middlePx: container,
          prosePx: Math.max(0, container - 36),
          codePx: Math.max(0, container - 36),
          rightPx: 0,
          leftMode: 'stacked',
          rightMode: 'stacked',
          columnsLabel: '1 栏（侧栏下沉）',
          gapPx: gap,
        }
      }
      if (vw < 1024) {
        const pad = 16
        const container = vw - pad * 2
        const left = 280
        const mid = Math.max(200, container - left - gap)
        return {
          containerPx: container,
          gutterLeftPx: pad,
          gutterRightPx: pad,
          leftPx: left,
          middlePx: mid,
          prosePx: Math.max(160, mid - 48),
          codePx: Math.max(160, mid - 48),
          rightPx: 0,
          leftMode: 'column',
          rightMode: 'stacked',
          columnsLabel: '2 栏（右栏下沉）',
          gapPx: gap,
        }
      }
      const container = Math.round(vw * 0.8)
      const gutter = Math.round((vw - container) / 2)
      const left = 280
      const right = 280
      const mid = Math.max(140, container - left - right - gap * 2)
      return {
        containerPx: container,
        gutterLeftPx: gutter,
        gutterRightPx: gutter,
        leftPx: left,
        middlePx: mid,
        prosePx: Math.max(120, mid - 48),
        codePx: Math.max(120, mid - 48),
        rightPx: right,
        leftMode: 'column',
        rightMode: 'column',
        columnsLabel: '3 栏（固定双 280px）',
        gapPx: gap,
      }
    },
  },
  {
    id: 'fuwari',
    name: 'Fuwari 固定框+外挂 TOC',
    project: 'saicaca/fuwari',
    repo: 'PAGE_WIDTH = 75rem (1200px)',
    tag: 'Astro 热门博客',
    summary: '外容器锁顶 75rem (1200px) 做双栏（280px 左栏 + 1fr 正文）；TOC 绝不占主框，仅 >=1536px 挂在右外留白区。',
    formula: 'max-width: 75rem (1200px) | grid: 17.5rem 1fr | TOC: 2xl+ 外挂',
    pros: '1024–1440px 笔记本把宽度全留给正文（680–904px 极舒展）；超宽屏锁顶不散架，外挂 TOC 充分利用空白。',
    cons: '1024–1535px 间看不到桌面常驻右侧 TOC；4K 屏下 1200px 略显收敛（社区有 clamp(75rem, 75vw, 100rem) 变体）。',
    compute(vw) {
      const gap = 16
      const pad = vw < 768 ? 12 : 16
      const container = Math.min(vw - pad * 2, 1200)
      const gutter = Math.max(pad, Math.round((vw - container) / 2))
      if (vw < 1024) {
        return {
          containerPx: container,
          gutterLeftPx: gutter,
          gutterRightPx: gutter,
          leftPx: 0,
          middlePx: container,
          prosePx: Math.max(180, container - 48),
          codePx: Math.max(180, container - 48),
          rightPx: 0,
          leftMode: 'stacked',
          rightMode: 'hidden',
          columnsLabel: '1 栏（侧栏下沉）',
          gapPx: gap,
        }
      }
      const left = 280
      const mid = Math.max(320, container - left - gap)
      const hasFloatToc = vw >= 1536
      const tocW = hasFloatToc ? Math.min(240, Math.max(160, gutter - 24)) : 0
      return {
        containerPx: container,
        gutterLeftPx: gutter,
        gutterRightPx: Math.max(16, gutter - (hasFloatToc ? tocW + 16 : 0)),
        leftPx: left,
        middlePx: mid,
        prosePx: Math.max(240, mid - 56),
        codePx: Math.max(240, mid - 56),
        rightPx: tocW,
        leftMode: 'column',
        rightMode: hasFloatToc ? 'floating' : 'hidden',
        columnsLabel: hasFloatToc ? '2 栏 + 2xl 外挂 TOC' : '2 栏（无右侧挤占）',
        gapPx: gap,
      }
    },
  },
  {
    id: 'vitepress',
    name: 'VitePress 688px 黄金核',
    project: 'vuejs/vitepress',
    repo: '--vp-layout-max-width: 1440px',
    tag: '技术阅读标杆',
    summary: '全站 1440px 锁顶居中；左栏定宽 272px，右侧 TOC 仅 >=1280px 现身（224px）；正文内核死守 max-width: 688px 并留对称呼吸垫。',
    formula: 'layout-max: 1440px | sidebar: 272px | doc-body: 688px | aside: 224px',
    pros: '任何 PC 屏幕下每行字数恒定（约 38–42 汉字），眼睛扫视最不累；侧栏永不变形。',
    cons: '1920/2560px 超宽屏左右空白偏大；宽表格与长代码块在 688px 内需要横向滚动。',
    compute(vw) {
      const gap = 24
      if (vw < 960) {
        const pad = vw < 768 ? 16 : 32
        const container = vw - pad * 2
        const prose = Math.min(container, 688)
        return {
          containerPx: container,
          gutterLeftPx: pad,
          gutterRightPx: pad,
          leftPx: 0,
          middlePx: container,
          prosePx: prose,
          codePx: prose,
          rightPx: 0,
          leftMode: 'hidden',
          rightMode: 'hidden',
          columnsLabel: '1 栏（侧栏抽屉化）',
          gapPx: gap,
        }
      }
      const layoutMax = Math.min(vw, 1440)
      const outerGutter = Math.round((vw - layoutMax) / 2)
      const sidePad = 32
      const left = 240
      const hasAside = vw >= 1280
      const right = hasAside ? 224 : 0
      const innerAvail = layoutMax - sidePad * 2 - left - right - (hasAside ? gap * 2 : gap)
      const prose = Math.min(innerAvail, 688)
      return {
        containerPx: layoutMax - sidePad * 2,
        gutterLeftPx: outerGutter + sidePad,
        gutterRightPx: outerGutter + sidePad,
        leftPx: left,
        middlePx: innerAvail,
        prosePx: Math.max(240, prose),
        codePx: Math.max(240, prose),
        rightPx: right,
        leftMode: 'column',
        rightMode: hasAside ? 'column' : 'hidden',
        columnsLabel: hasAside ? '3 栏（正文内核锁 688px）' : '2 栏（>=1280px 才出 TOC）',
        gapPx: gap,
      }
    },
  },
  {
    id: 'astropaper',
    name: 'AstroPaper 单栏 768px',
    project: 'satnaing/astro-paper',
    repo: 'max-w-3xl (48rem / 768px)',
    tag: '极简专注',
    summary: '彻底移除常驻左侧栏，单主列绝对居中在 768px (48rem)；>=1280px 时在右侧自然留白区静默浮出 192px 细目录。',
    formula: 'max-w-3xl (768px) centered | TOC: left: calc(50% + 25rem) (>=1280px)',
    pros: '视觉干扰最低，无论 1024px 还是 2560px 都拥有完美居中阅读焦点；小屏零布局跳变。',
    cons: '缺少左侧个人名片与常驻标签/分类发现入口，适合写作流而非高信息密度站点。',
    compute(vw) {
      const pad = vw < 768 ? 16 : 24
      const container = Math.min(vw - pad * 2, 768)
      const gutter = Math.max(pad, Math.round((vw - container) / 2))
      const hasFloatToc = vw >= 1280
      const tocW = hasFloatToc ? Math.min(192, Math.max(120, gutter - 28)) : 0
      return {
        containerPx: container,
        gutterLeftPx: gutter,
        gutterRightPx: Math.max(16, gutter - (hasFloatToc ? tocW + 16 : 0)),
        leftPx: 0,
        middlePx: container,
        prosePx: Math.max(200, container - 40),
        codePx: Math.max(200, container - 40),
        rightPx: tocW,
        leftMode: 'hidden',
        rightMode: hasFloatToc ? 'floating' : 'hidden',
        columnsLabel: hasFloatToc ? '居中单栏 768px + 浮出 TOC' : '纯居中单栏 768px',
        gapPx: 16,
      }
    },
  },
  {
    id: 'starlight',
    name: 'Starlight 内容测量驱动',
    project: 'withastro/starlight',
    repo: '--sl-content-width: 45rem (720px)',
    tag: 'Astro 官方文档',
    summary: '左侧导航 18.75rem (300px) 贴左、右侧 TOC >=1152px 现身；中间正文死守 45rem (720px)，多出来的宽度全转化为弹性留白。',
    formula: 'sidebar: 18.75rem | content-measure: 45rem (720px) | 1fr 留白吸收',
    pros: '以“文字测量宽度”反推整页弹性，绝不出现超长难读行；72em (1152px) 断点精细。',
    cons: '贴左的导航栏在超宽屏下偏离屏幕视觉重心，更偏文档站而非卡片博客味。',
    compute(vw) {
      const gap = 24
      if (vw < 800) {
        const pad = 16
        const container = vw - pad * 2
        return {
          containerPx: container,
          gutterLeftPx: pad,
          gutterRightPx: pad,
          leftPx: 0,
          middlePx: container,
          prosePx: Math.min(container, 720),
          codePx: Math.min(container, 720),
          rightPx: 0,
          leftMode: 'hidden',
          rightMode: 'hidden',
          columnsLabel: '1 栏（移动顶栏 TOC）',
          gapPx: gap,
        }
      }
      const left = 260
      const hasRight = vw >= 1152
      const right = hasRight ? 240 : 0
      const pad = 24
      const midTotal = Math.max(320, vw - left - right - pad * 2 - (hasRight ? gap * 2 : gap))
      const prose = Math.min(midTotal, 720)
      return {
        containerPx: vw - pad * 2,
        gutterLeftPx: pad,
        gutterRightPx: pad,
        leftPx: left,
        middlePx: midTotal,
        prosePx: prose,
        codePx: prose,
        rightPx: right,
        leftMode: 'column',
        rightMode: hasRight ? 'column' : 'hidden',
        columnsLabel: hasRight ? '贴边 3 栏（文字锁 45rem）' : '贴边 2 栏（文字锁 45rem）',
        gapPx: gap,
      }
    },
  },
  {
    id: 'comeau',
    name: 'Comeau 破格满出血',
    project: 'joshwcomeau.com / Every Layout',
    repo: 'grid: 1fr min(45rem, 100%) 1fr',
    tag: '文字窄 · 代码宽',
    summary: '三轨居中流：普通段落严守 42–45rem (~65ch) 最佳阅读行宽，但代码块、表格与大图突破轨道展宽至 62rem，兼得舒适读文与完整看码。',
    formula: 'prose: min(44rem, 100%) | code/table breakout: min(62rem, 100%)',
    pros: '彻底破解技术博客「窄了代码折行、宽了文字累眼」的核心矛盾！',
    cons: '需要正文容器支持子元素破格轨道（CSS Grid 命名线），与卡片式窄中栏结合需留出足够卡片内宽。',
    compute(vw) {
      const pad = vw < 768 ? 16 : 32
      const breakout = Math.min(vw - pad * 2, 992)
      const prose = Math.min(breakout, 704)
      const gutter = Math.max(pad, Math.round((vw - breakout) / 2))
      const hasFloatToc = vw >= 1440
      const tocW = hasFloatToc ? Math.min(200, Math.max(140, gutter - 24)) : 0
      return {
        containerPx: breakout,
        gutterLeftPx: gutter,
        gutterRightPx: Math.max(16, gutter - (hasFloatToc ? tocW + 16 : 0)),
        leftPx: 0,
        middlePx: breakout,
        prosePx: prose,
        codePx: breakout - 32,
        rightPx: tocW,
        leftMode: 'hidden',
        rightMode: hasFloatToc ? 'floating' : 'hidden',
        columnsLabel: hasFloatToc ? '破格阅读流（文 704px / 码 960px）+ TOC' : '破格阅读流（文窄码宽）',
        gapPx: 16,
      }
    },
  },
  {
    id: 'hybrid',
    name: '推荐混合方案 (适配本站)',
    project: '建议升级方案',
    repo: 'min(100% - 2rem, 86rem) + 渐进 1→2→3 栏',
    tag: '推荐落地',
    summary: '抛弃裸 80%：用 min(100% - 2*gutter, 86rem) 封顶 1376px；1200px 以下降为双栏保正文宽；正文卡内文字柔限 68ch，代码块/表格撑满全卡！',
    formula: 'width: min(100% - 2rem, 86rem) | >=1200px 三栏(248/1fr/236) | 段落≤700px、代码全卡宽',
    pros: '保留本站三栏卡片美学，同时解决 1024px 挤爆和 2K 屏无限拉宽两大问题；代码和表格舒展、段落永远好读。',
    cons: '1024–1199px 窄桌面会将右侧栏下移或收起，换取正文 >=680px 的宽敞空间（非常值得的取舍）。',
    compute(vw) {
      const gap = vw < 768 ? 12 : 16
      if (vw < 768) {
        const pad = 12
        const container = vw - pad * 2
        return {
          containerPx: container,
          gutterLeftPx: pad,
          gutterRightPx: pad,
          leftPx: 0,
          middlePx: container,
          prosePx: Math.max(180, container - 32),
          codePx: Math.max(180, container - 32),
          rightPx: 0,
          leftMode: 'stacked',
          rightMode: 'stacked',
          columnsLabel: '1 栏（全宽阅读）',
          gapPx: gap,
        }
      }
      const pad = vw < 1200 ? 20 : 28
      const container = Math.min(vw - pad * 2, 1376)
      const gutter = Math.round((vw - container) / 2)
      if (vw < 1200) {
        const left = 240
        const mid = Math.max(360, container - left - gap)
        return {
          containerPx: container,
          gutterLeftPx: gutter,
          gutterRightPx: gutter,
          leftPx: left,
          middlePx: mid,
          prosePx: Math.min(mid - 48, 700),
          codePx: Math.max(240, mid - 48),
          rightPx: 0,
          leftMode: 'column',
          rightMode: 'stacked',
          columnsLabel: '2 栏（1200px 下保正文宽）',
          gapPx: gap,
        }
      }
      const left = vw >= 1440 ? 260 : 244
      const right = vw >= 1440 ? 244 : 228
      const mid = Math.max(500, container - left - right - gap * 2)
      return {
        containerPx: container,
        gutterLeftPx: gutter,
        gutterRightPx: gutter,
        leftPx: left,
        middlePx: mid,
        prosePx: Math.min(mid - 56, 720),
        codePx: Math.max(360, mid - 56),
        rightPx: right,
        leftMode: 'column',
        rightMode: 'column',
        columnsLabel: '3 栏（封顶 86rem + 文窄码宽）',
        gapPx: gap,
      }
    },
  },
]

const activeId = ref<PresetId>('current')
const simulatedWidth = ref<number>(0) // 0 表示跟随真实窗口宽度
const realWindowWidth = ref<number>(1440)
const showGuides = ref<boolean>(true)
const showMatrix = ref<boolean>(false)
const stageHostEl = ref<HTMLElement | null>(null)
const viewportEl = ref<HTMLElement | null>(null)
const hostWidth = ref<number>(1360)
const viewportUnscaledH = ref<number>(760)

const activePreset = computed(() => PRESETS.find(p => p.id === activeId.value) ?? PRESETS[0]!)
const effectiveVw = computed(() => (simulatedWidth.value > 0 ? simulatedWidth.value : realWindowWidth.value))
const spec = computed(() => activePreset.value.compute(effectiveVw.value))

// 当模拟分辨率 > 宿主容器宽度时自动等比缩放，让笔记本也能直观预览 1920px / 2560px 效果
const stageScale = computed(() => {
  const avail = Math.max(320, hostWidth.value)
  if (effectiveVw.value <= avail)
    return 1
  return Number((avail / effectiveVw.value).toFixed(4))
})

const metrics = computed(() => {
  const vw = effectiveVw.value
  const s = spec.value
  const containerRatio = (s.containerPx / vw) * 100
  const middleRatio = (s.middlePx / vw) * 100
  const proseRatio = (s.prosePx / vw) * 100
  // 16px 中文正文字宽约 16.5px，英文平均字符宽约 8.6px
  const zhChars = Math.round(s.prosePx / 16.5)
  const enChars = Math.round(s.prosePx / 8.6)

  let health: 'good' | 'narrow' | 'wide' = 'good'
  let healthText = '黄金阅读行宽'
  if (zhChars < 26) {
    health = 'narrow'
    healthText = '偏窄 · 频繁折行'
  }
  else if (zhChars > 50) {
    health = 'wide'
    healthText = '过宽 · 扫视易疲劳'
  }

  return {
    containerRatio: containerRatio.toFixed(1),
    middleRatio: middleRatio.toFixed(1),
    proseRatio: proseRatio.toFixed(1),
    zhChars,
    enChars,
    health,
    healthText,
  }
})

// 顶部可视化五段比例条数据
const barSegments = computed(() => {
  const vw = effectiveVw.value
  const s = spec.value
  const segs: Array<{ key: string, label: string, px: number, pct: number, cls: string }> = []
  const push = (key: string, label: string, px: number, cls: string) => {
    if (px <= 0)
      return
    segs.push({ key, label, px, pct: (px / vw) * 100, cls })
  }
  push('gl', '左留白', s.gutterLeftPx, 'seg--gutter')
  if (s.leftMode === 'column')
    push('left', '左侧栏', s.leftPx, 'seg--side')
  push('mid', '正文主区', s.middlePx, 'seg--main')
  if (s.rightMode === 'column' || s.rightMode === 'floating')
    push('right', s.rightMode === 'floating' ? '外挂 TOC' : '右侧栏', s.rightPx, 'seg--toc')
  push('gr', '右留白', s.gutterRightPx, 'seg--gutter')
  return segs
})

function matrixCell(preset: PresetDef, vw: number) {
  const s = preset.compute(vw)
  const zh = Math.round(s.prosePx / 16.5)
  const pct = ((s.middlePx / vw) * 100).toFixed(0)
  const status = zh < 26 ? 'is-narrow' : zh > 50 ? 'is-wide' : 'is-good'
  return { prosePx: s.prosePx, midPx: s.middlePx, pct, zh, status }
}

function toggleTheme() {
  const root = document.documentElement
  const meta = document.querySelector('meta[name="color-scheme"]')
  const explicit = root.dataset.theme
  const darkNow = explicit === 'dark'
    || (explicit !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  const next = darkNow ? 'light' : 'dark'
  root.dataset.theme = next
  localStorage.setItem('theme', next)
  if (meta)
    meta.setAttribute('content', next)
}

function updateSizes() {
  realWindowWidth.value = window.innerWidth
  if (stageHostEl.value)
    hostWidth.value = stageHostEl.value.clientWidth
  if (viewportEl.value)
    viewportUnscaledH.value = viewportEl.value.offsetHeight
}

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  updateSizes()
  const param = new URLSearchParams(window.location.search).get('p') as PresetId | null
  if (param && PRESETS.some(p => p.id === param))
    activeId.value = param
  window.addEventListener('resize', updateSizes)
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(updateSizes)
    if (stageHostEl.value)
      resizeObserver.observe(stageHostEl.value)
    if (viewportEl.value)
      resizeObserver.observe(viewportEl.value)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateSizes)
  resizeObserver?.disconnect()
})

function selectPreset(id: PresetId) {
  activeId.value = id
  const url = new URL(window.location.href)
  url.searchParams.set('p', id)
  window.history.replaceState({}, '', url)
}
</script>

<template>
  <div class="lab">
    <!-- 顶部试验台控制区 -->
    <header class="lab__panel">
      <div class="lab__head">
        <div class="lab__title-wrap">
          <span class="lab__eyebrow">LAYOUT PROPORTION LAB</span>
          <h1 class="lab__title">
            开源博客内容宽度 &amp; 弹性比例测试台
          </h1>
        </div>
        <div class="lab__head-actions">
          <label class="lab__toggle">
            <input v-model="showGuides" type="checkbox" />
            <span>65ch 黄金参考线</span>
          </label>
          <button class="lab__action-btn" type="button" @click="showMatrix = !showMatrix">
            {{ showMatrix ? '收起全分辨率对比表' : '展开全分辨率对比表' }}
          </button>
          <button class="lab__action-btn" type="button" @click="toggleTheme">
            亮 / 暗
          </button>
          <a class="lab__action-btn lab__action-btn--primary" :href="`${base}/blog`">
            返回博客
          </a>
        </div>
      </div>

      <!-- 方案选择栏 -->
      <div class="lab__presets" role="tablist" aria-label="开源博客布局预设">
        <button
          v-for="p in PRESETS"
          :key="p.id"
          class="lab__preset-btn"
          :class="{ 'is-active': activeId === p.id }"
          type="button"
          role="tab"
          :aria-selected="activeId === p.id"
          @click="selectPreset(p.id)"
        >
          <span class="lab__preset-name">{{ p.name }}</span>
          <span class="lab__preset-tag">{{ p.tag }}</span>
        </button>
      </div>

      <!-- 模拟视口宽度控制 -->
      <div class="lab__vp-row">
        <div class="lab__chips">
          <button
            v-for="chip in VIEWPORT_CHIPS"
            :key="chip.label"
            class="lab__chip"
            :class="{ 'is-active': simulatedWidth === chip.width }"
            type="button"
            @click="simulatedWidth = chip.width"
          >
            {{ chip.label }}
          </button>
        </div>

        <div class="lab__slider-wrap">
          <span class="lab__vp-readout">
            模拟视口 <strong>{{ effectiveVw }}px</strong>
            <em v-if="stageScale < 1">（等比缩放 {{ Math.round(stageScale * 100) }}%）</em>
          </span>
          <input
            class="lab__slider"
            type="range"
            min="360"
            max="2560"
            step="10"
            :value="effectiveVw"
            aria-label="自定义模拟视口宽度"
            @input="simulatedWidth = Number(($event.target as HTMLInputElement).value)"
          />
        </div>
      </div>

      <!-- 实时五段比例标尺 -->
      <div class="lab__ruler-block">
        <div class="lab__ruler" aria-label="横向空间占比标尺">
          <div
            v-for="seg in barSegments"
            :key="seg.key"
            class="lab__ruler-seg"
            :class="seg.cls"
            :style="{ width: `${seg.pct}%` }"
            :title="`${seg.label}: ${seg.px}px (${seg.pct.toFixed(1)}%)`"
          >
            <span v-if="seg.pct >= 8">{{ seg.label }} {{ seg.px }}px ({{ seg.pct.toFixed(0) }}%)</span>
          </div>
        </div>

        <!-- 实时指标胶囊 -->
        <div class="lab__stats">
          <div class="lab__stat">
            <span>布局结构</span>
            <strong>{{ spec.columnsLabel }}</strong>
          </div>
          <div class="lab__stat">
            <span>主容器占屏比</span>
            <strong>{{ spec.containerPx }}px ({{ metrics.containerRatio }}%)</strong>
          </div>
          <div class="lab__stat">
            <span>正文卡片 / 文字宽</span>
            <strong>{{ spec.middlePx }}px / {{ spec.prosePx }}px ({{ metrics.proseRatio }}%)</strong>
          </div>
          <div class="lab__stat">
            <span>估算每行字数</span>
            <strong>约 {{ metrics.zhChars }} 汉字 · {{ metrics.enChars }} 英文</strong>
          </div>
          <div class="lab__stat lab__stat--health" :class="`is-${metrics.health}`">
            <span>阅读舒适度</span>
            <strong>{{ metrics.healthText }}</strong>
          </div>
        </div>
      </div>

      <!-- 当前方案机制与优劣拆解 -->
      <div class="lab__meta-bar">
        <div class="lab__meta-item">
          <code>{{ activePreset.formula }}</code>
          <span class="lab__meta-repo">{{ activePreset.project }} · {{ activePreset.repo }}</span>
        </div>
        <p class="lab__meta-desc">
          {{ activePreset.summary }}
        </p>
        <div class="lab__tradeoffs">
          <span class="lab__pro">优势：{{ activePreset.pros }}</span>
          <span class="lab__con">局限：{{ activePreset.cons }}</span>
        </div>
      </div>

      <!-- 可展开的全分辨率横向矩阵 -->
      <div v-if="showMatrix" class="lab__matrix-wrap">
        <table class="lab__matrix">
          <thead>
            <tr>
              <th>方案</th>
              <th v-for="w in MATRIX_WIDTHS" :key="w">
                {{ w }}px
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in PRESETS"
              :key="p.id"
              :class="{ 'is-active': activeId === p.id }"
              @click="selectPreset(p.id)"
            >
              <td>
                <strong>{{ p.name }}</strong>
              </td>
              <td v-for="w in MATRIX_WIDTHS" :key="w">
                <span class="lab__cell" :class="matrixCell(p, w).status">
                  {{ matrixCell(p, w).prosePx }}px
                  <small>{{ matrixCell(p, w).zh }}字 · {{ matrixCell(p, w).pct }}%</small>
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </header>

    <!-- 实时弹性预览视口舞台 -->
    <section ref="stageHostEl" class="lab__stage-host" aria-label="实时布局比例模拟舞台">
      <div
        class="lab__viewport-outer"
        :style="{
          width: `${Math.round(effectiveVw * stageScale)}px`,
          height: stageScale < 1 ? `${Math.round(viewportUnscaledH * stageScale)}px` : undefined,
        }"
      >
        <div
          ref="viewportEl"
          class="lab__viewport"
          :class="{ 'has-guides': showGuides }"
          :style="{
            width: `${effectiveVw}px`,
            transform: stageScale < 1 ? `scale(${stageScale})` : undefined,
          }"
        >
          <!-- 模拟浏览器顶栏 -->
          <div class="mock-nav">
            <div class="mock-nav__inner" :style="{ width: `${Math.min(effectiveVw - 24, spec.containerPx)}px` }">
              <strong class="mock-nav__brand">KixLt</strong>
              <span class="mock-nav__links">首页 · 博客 · 归档 · 关于我</span>
              <span class="mock-nav__badge">{{ effectiveVw }}px · {{ activePreset.name }}</span>
            </div>
          </div>

          <!-- 模拟主内容区 -->
          <div
            class="mock-body"
            :style="{
              paddingLeft: `${spec.gutterLeftPx}px`,
              paddingRight: `${spec.gutterRightPx}px`,
            }"
          >
            <div
              class="mock-grid"
              :style="{
                gap: `${spec.gapPx}px`,
              }"
            >
              <!-- 左侧栏 -->
              <aside
                v-if="spec.leftMode === 'column'"
                class="mock-aside"
                :style="{ width: `${spec.leftPx}px` }"
              >
                <div class="mock-card mock-profile">
                  <div class="mock-avatar"></div>
                  <strong>KixLt</strong>
                  <span>just a gamer · {{ spec.leftPx }}px</span>
                </div>
                <div class="mock-card">
                  <div class="mock-widget-title">
                    标签
                  </div>
                  <div class="mock-tags">
                    <span v-for="t in sampleTags" :key="t">#{{ t }}</span>
                  </div>
                </div>
              </aside>

              <!-- 中央阅读区 -->
              <main
                class="mock-main"
                :style="{ width: `${spec.middlePx}px` }"
              >
                <article class="mock-article">
                  <!-- 65ch 黄金标尺参考框 -->
                  <div
                    v-if="showGuides"
                    class="mock-guide-65ch"
                    aria-hidden="true"
                  >
                    <span>65ch / ~700px 最佳阅读行宽参考线</span>
                  </div>

                  <div
                    class="mock-prose"
                    :style="{ maxWidth: `${spec.prosePx}px` }"
                  >
                    <div class="mock-kicker">
                      {{ sampleDate }} · {{ sampleCategory }} · 正文宽 {{ spec.prosePx }}px（约 {{ metrics.zhChars }} 汉字/行）
                    </div>
                    <h2 class="mock-h1">
                      {{ sampleTitle }}
                    </h2>
                    <p>
                      在桌面端做弹性博客布局时，最常见的误区是直接给主容器写一个纯百分比宽度（例如 <code>width: 80%</code>）。当屏幕落在 1024px 到 1280px 区间时，左右两侧固定栏会迅速吃掉大部分像素，把中间正文挤成一条狭窄的竖条；而到了 1920px 甚至 2560px 超宽显示器上，同一份 80% 规则又会让每行文字被无限拉长到上百个字符，读完一行折回下一行开头时视线极易跟丢。
                    </p>
                    <p>
                      Baymard 与经典排版研究普遍建议，拉丁文单行最佳阅读长度在 <strong>50–75 characters (约 65ch)</strong>，换算到 16px 中文技术博客大约是 <strong>34–44 个汉字（600px–740px）</strong>。开源社区里口碑最好的博客与文档框架，几乎都采用「外框 <code>max-width</code> 封顶 + 侧栏定宽不缩放 + 正文测宽独立受控 + 按断点渐进增减列数」的组合策略。
                    </p>
                  </div>

                  <!-- 代码块（在 Comeau / 混合方案下可突破正文列宽展宽！） -->
                  <div
                    class="mock-code-wrap"
                    :style="{ maxWidth: `${spec.codePx}px` }"
                  >
                    <div class="mock-code-head">
                      <span>layout.css · 代码块可用宽 {{ spec.codePx }}px</span>
                      <span v-if="spec.codePx > spec.prosePx" class="mock-breakout-badge">已破格展宽 +{{ spec.codePx - spec.prosePx }}px</span>
                    </div>
                    <pre class="mock-pre"><code>/* 推荐模式：外框封顶防超宽失控，小屏贴边不浪费像素，段落与代码块解耦 */
.page-shell {
  --layout-content-width: min(calc(100% - 2rem), 86rem); /* 1376px 封顶 */
}
.prose > p, .prose > ul {
  max-inline-size: min(68ch, 100%); /* 段落死守 38–42 汉字舒适区 */
}
.prose > pre, .prose > table {
  max-inline-size: 100%;            /* 代码块与宽表格可占满正文卡片 */
}</code></pre>
                  </div>

                  <div
                    class="mock-prose"
                    :style="{ maxWidth: `${spec.prosePx}px` }"
                  >
                    <h3>怎么判断哪套比例最贴合你的博客？</h3>
                    <p>
                      你可以直接拖动上方的模拟视口滑块，重点盯住三个分水岭：<strong>1024px</strong>（老笔记本 / 分屏窗口是否把正文挤垮）、<strong>1440px</strong>（主流笔记本阅读是否舒展且不空荡），以及 <strong>1920px / 2560px</strong>（大屏显示器上留白和行宽有没有失控）。对比切换「现网基线」「Fuwari」「VitePress」与「推荐混合方案」，差异一目了然。
                    </p>
                  </div>
                </article>

                <!-- 堆叠到底部的侧栏（小屏 / 2 栏降级时） -->
                <div v-if="spec.rightMode === 'stacked' || spec.leftMode === 'stacked'" class="mock-stacked-bar">
                  <span v-if="spec.rightMode === 'stacked'">↓ 右侧分类 &amp; TOC 已自动下沉至正文下方</span>
                  <span v-if="spec.leftMode === 'stacked'">↓ 左侧个人卡片 &amp; 标签已下沉</span>
                </div>
              </main>

              <!-- 右侧栏 / 外挂 TOC -->
              <aside
                v-if="spec.rightMode === 'column' || spec.rightMode === 'floating'"
                class="mock-aside"
                :class="{ 'mock-aside--float': spec.rightMode === 'floating' }"
                :style="{ width: `${spec.rightPx}px` }"
              >
                <div class="mock-card">
                  <div class="mock-widget-title">
                    {{ spec.rightMode === 'floating' ? '外挂 TOC (不占主框)' : '分类 & 目录' }}
                  </div>
                  <ul class="mock-toc">
                    <li class="is-active">
                      一、为什么裸 80% 会两头失效
                    </li>
                    <li>二、65ch 最佳阅读行宽</li>
                    <li>三、文窄码宽的破格策略</li>
                    <li>四、跨分辨率实测对比</li>
                  </ul>
                  <div class="mock-side-note">
                    列宽 {{ spec.rightPx }}px
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.lab {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  min-height: 100dvh;
  padding: 1.25rem clamp(0.75rem, 2vw, 1.5rem) 2.5rem;
  color: var(--text-default);
  background-color: var(--background-default);
}

.lab__panel {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  width: min(100%, 88rem);
  margin: 0 auto;
  padding: 1.25rem 1.35rem;
  border-radius: var(--radius-large);
  background-color: var(--background-card);
  box-shadow: var(--shadow-card);
}

.lab__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1rem;
}

.lab__eyebrow {
  display: inline-block;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--primary);
}

.lab__title {
  margin: 0.1rem 0 0;
  font-size: clamp(1.15rem, 2vw, 1.45rem);
  line-height: 1.3;
}

.lab__head-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.lab__toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.7rem;
  border-radius: 999px;
  font-size: 0.8rem;
  background: var(--background-surface);
  cursor: pointer;
  user-select: none;
}

.lab__action-btn {
  display: inline-flex;
  align-items: center;
  padding: 0.38rem 0.85rem;
  border: 0;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-default);
  background: var(--btn-bg);
  cursor: pointer;
  transition: color 0.2s, background-color 0.2s;

  &:hover {
    color: var(--primary);
    background: var(--btn-hover-bg);
  }

  &--primary {
    color: #fff;
    background: var(--primary);

    &:hover {
      color: #fff;
      background: var(--primary);
      opacity: 0.92;
    }
  }
}

.lab__presets {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.lab__preset-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem 0.85rem;
  border: 0;
  border-radius: 0.7rem;
  color: var(--text-default);
  background: var(--btn-bg);
  cursor: pointer;
  transition: background-color 0.2s, color 0.2s;

  &:hover {
    color: var(--primary);
    background: var(--btn-hover-bg);
  }

  &.is-active {
    color: var(--primary);
    background: var(--btn-active-bg);
    font-weight: 600;
  }
}

.lab__preset-name {
  font-size: 0.84rem;
}

.lab__preset-tag {
  padding: 0.1rem 0.4rem;
  border-radius: 999px;
  font-size: 0.68rem;
  color: var(--tips-default);
  background: color-mix(in srgb, var(--primary) 12%, transparent);
}

.lab__vp-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem 1.25rem;
  padding: 0.75rem 0.9rem;
  border-radius: 0.85rem;
  background: var(--background-surface);
}

.lab__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.lab__chip {
  padding: 0.28rem 0.65rem;
  border: 0;
  border-radius: 999px;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.74rem;
  color: var(--text-default);
  background: var(--background-card);
  cursor: pointer;
  transition: color 0.18s, background-color 0.18s;

  &:hover {
    color: var(--primary);
    background: var(--btn-hover-bg);
  }

  &.is-active {
    color: #fff;
    background: var(--primary);
  }
}

.lab__slider-wrap {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex: 1 1 18rem;
  justify-content: flex-end;
}

.lab__vp-readout {
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.78rem;
  white-space: nowrap;

  em {
    font-style: normal;
    color: var(--primary);
  }
}

.lab__slider {
  width: min(16rem, 100%);
  cursor: pointer;
}

.lab__ruler-block {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.lab__ruler {
  display: flex;
  width: 100%;
  height: 1.9rem;
  overflow: hidden;
  border-radius: 0.55rem;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.7rem;
  font-weight: 600;
  background: var(--background-surface);
}

.lab__ruler-seg {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  white-space: nowrap;
  padding: 0 0.25rem;
  transition: width 0.22s ease;

  &.seg--gutter {
    color: light-dark(#64748b, #94a3b8);
    background: repeating-linear-gradient(
      -45deg,
      light-dark(rgba(15, 23, 42, 0.04), rgba(255, 255, 255, 0.04)),
      light-dark(rgba(15, 23, 42, 0.04), rgba(255, 255, 255, 0.04)) 6px,
      transparent 6px,
      transparent 12px
    );
  }

  &.seg--side {
    color: light-dark(#334155, #e2e8f0);
    background: light-dark(#dbeafe, rgba(96, 165, 250, 0.28));
  }

  &.seg--main {
    color: #fff;
    background: var(--primary);
  }

  &.seg--toc {
    color: light-dark(#0f5132, #a7f3d0);
    background: light-dark(#d1fae5, rgba(52, 211, 153, 0.26));
  }
}

.lab__stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11.5rem, 1fr));
  gap: 0.55rem;
}

.lab__stat {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding: 0.55rem 0.75rem;
  border-radius: 0.65rem;
  background: var(--background-surface);

  span {
    font-size: 0.72rem;
    opacity: 0.68;
  }

  strong {
    font-family: 'JetBrains Mono', Consolas, monospace;
    font-size: 0.82rem;
  }

  &--health.is-good strong {
    color: light-dark(#15803d, #4ade80);
  }

  &--health.is-narrow strong {
    color: light-dark(#b45309, #fbbf24);
  }

  &--health.is-wide strong {
    color: light-dark(#b91c1c, #f87171);
  }
}

.lab__meta-bar {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding-top: 0.65rem;
  border-top: 1px solid light-dark(rgba(0, 0, 0, 0.07), rgba(255, 255, 255, 0.08));
}

.lab__meta-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;

  code {
    padding: 0.18rem 0.55rem;
    border-radius: 0.4rem;
    font-family: 'JetBrains Mono', Consolas, monospace;
    font-size: 0.76rem;
    color: var(--primary);
    background: color-mix(in srgb, var(--primary) 11%, transparent);
  }
}

.lab__meta-repo {
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.74rem;
  opacity: 0.65;
}

.lab__meta-desc {
  margin: 0;
  font-size: 0.86rem;
  line-height: 1.6;
}

.lab__tradeoffs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 1.25rem;
  font-size: 0.8rem;
}

.lab__pro {
  color: light-dark(#166534, #86efac);
}

.lab__con {
  color: light-dark(#9a3412, #fdba74);
}

.lab__matrix-wrap {
  overflow-x: auto;
  padding-top: 0.5rem;
}

.lab__matrix {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.78rem;

  th,
  td {
    padding: 0.45rem 0.55rem;
    border-bottom: 1px solid light-dark(rgba(0, 0, 0, 0.07), rgba(255, 255, 255, 0.08));
    text-align: left;
    white-space: nowrap;
  }

  tbody tr {
    cursor: pointer;
    transition: background-color 0.15s;

    &:hover {
      background: var(--background-surface);
    }

    &.is-active {
      background: color-mix(in srgb, var(--primary) 12%, transparent);
    }
  }
}

.lab__cell {
  display: inline-flex;
  flex-direction: column;
  padding: 0.2rem 0.45rem;
  border-radius: 0.4rem;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-weight: 600;

  small {
    font-size: 0.66rem;
    font-weight: 400;
    opacity: 0.82;
  }

  &.is-good {
    color: light-dark(#15803d, #86efac);
    background: light-dark(rgba(22, 163, 74, 0.1), rgba(74, 222, 128, 0.12));
  }

  &.is-narrow {
    color: light-dark(#b45309, #fcd34d);
    background: light-dark(rgba(217, 119, 6, 0.12), rgba(251, 191, 36, 0.14));
  }

  &.is-wide {
    color: light-dark(#b91c1c, #fca5a5);
    background: light-dark(rgba(220, 38, 38, 0.1), rgba(248, 113, 113, 0.14));
  }
}

/* ==================== 实时模拟视口舞台 ==================== */
.lab__stage-host {
  width: 100%;
  display: flex;
  justify-content: center;
  overflow: hidden;
}

.lab__viewport-outer {
  overflow: hidden;
  border-radius: var(--radius-large);
  border: 1px solid light-dark(rgba(15, 23, 42, 0.12), rgba(255, 255, 255, 0.12));
  box-shadow: var(--shadow-float);
  background: var(--background-default);
}

.lab__viewport {
  transform-origin: top left;
  background-color: var(--background-default);
  min-height: 46rem;
}

.mock-nav {
  display: flex;
  justify-content: center;
  padding: 0.75rem 0;
  border-bottom: 1px solid light-dark(rgba(0, 0, 0, 0.06), rgba(255, 255, 255, 0.08));
  background: var(--background-card);
}

.mock-nav__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0 0.75rem;
  font-size: 0.85rem;
}

.mock-nav__brand {
  font-size: 1rem;
}

.mock-nav__links {
  opacity: 0.72;
}

.mock-nav__badge {
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.72rem;
  color: var(--primary);
  background: color-mix(in srgb, var(--primary) 14%, transparent);
}

.mock-body {
  padding-top: 1.25rem;
  padding-bottom: 2.5rem;
  transition: padding 0.22s ease;
}

.mock-grid {
  display: flex;
  align-items: flex-start;
  width: 100%;
}

.mock-aside {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;

  &--float {
    opacity: 0.78;
    transition: opacity 0.2s;

    &:hover {
      opacity: 1;
    }
  }
}

.mock-main {
  flex-shrink: 0;
  min-width: 0;
}

.mock-card {
  padding: 1rem;
  border-radius: var(--radius-large);
  background: var(--background-card);
  box-shadow: var(--shadow-card);
}

.mock-profile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  text-align: center;

  span {
    font-size: 0.76rem;
    opacity: 0.7;
  }
}

.mock-avatar {
  width: 3.75rem;
  height: 3.75rem;
  border-radius: 50%;
  background: radial-gradient(circle at 30% 30%, var(--primary), color-mix(in srgb, var(--primary) 35%, #1e293b));
}

.mock-widget-title {
  margin-bottom: 0.65rem;
  padding-left: 0.55rem;
  border-left: 3px solid var(--primary);
  font-size: 0.85rem;
  font-weight: 700;
}

.mock-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;

  span {
    padding: 0.18rem 0.5rem;
    border-radius: 999px;
    font-size: 0.74rem;
    background: var(--background-surface);
  }
}

.mock-toc {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  font-size: 0.78rem;

  li {
    padding-left: 0.55rem;
    border-left: 2px solid transparent;
    opacity: 0.72;

    &.is-active {
      opacity: 1;
      font-weight: 600;
      color: var(--primary);
      border-left-color: var(--primary);
    }
  }
}

.mock-side-note {
  margin-top: 0.75rem;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.7rem;
  opacity: 0.55;
}

.mock-article {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.15rem;
  padding: 1.5rem 1.75rem;
  border-radius: var(--radius-large);
  background: var(--background-card);
  box-shadow: var(--shadow-card);
}

.mock-guide-65ch {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: min(700px, calc(100% - 1rem));
  transform: translateX(-50%);
  border-left: 1px dashed color-mix(in srgb, var(--primary) 55%, transparent);
  border-right: 1px dashed color-mix(in srgb, var(--primary) 55%, transparent);
  pointer-events: none;

  span {
    position: absolute;
    top: 0.35rem;
    right: 0.5rem;
    font-family: 'JetBrains Mono', Consolas, monospace;
    font-size: 0.68rem;
    color: var(--primary);
    opacity: 0.85;
  }
}

.mock-prose {
  width: 100%;
  font-size: 1rem;
  line-height: 1.8;

  p {
    margin: 0.75rem 0 0;
  }

  h3 {
    margin: 0.4rem 0 0;
    font-size: 1.15rem;
  }

  code {
    padding: 0.1rem 0.35rem;
    border-radius: 0.3rem;
    font-family: 'JetBrains Mono', Consolas, monospace;
    font-size: 0.86em;
    background: var(--background-surface);
  }
}

.mock-kicker {
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.76rem;
  color: var(--tips-default);
}

.mock-h1 {
  margin: 0.35rem 0 0.25rem;
  font-size: 1.55rem;
  line-height: 1.35;
}

.mock-code-wrap {
  width: 100%;
  border-radius: 0.75rem;
  overflow: hidden;
  background: light-dark(#f1f5f9, #13151a);
  border: 1px solid light-dark(rgba(15, 23, 42, 0.08), rgba(255, 255, 255, 0.08));
}

.mock-code-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.45rem 0.85rem;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.72rem;
  opacity: 0.75;
  border-bottom: 1px solid light-dark(rgba(15, 23, 42, 0.06), rgba(255, 255, 255, 0.06));
}

.mock-breakout-badge {
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  color: #fff;
  background: var(--primary);
  opacity: 1;
}

.mock-pre {
  margin: 0;
  padding: 0.9rem 1rem;
  overflow-x: auto;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.82rem;
  line-height: 1.6;
}

.mock-stacked-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 0.75rem;
  padding: 0.65rem 0.9rem;
  border-radius: 0.75rem;
  font-size: 0.78rem;
  color: var(--tips-default);
  background: var(--background-card);
  box-shadow: var(--shadow-subtle);
}
</style>
