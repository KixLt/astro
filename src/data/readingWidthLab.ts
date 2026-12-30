export const layoutProfiles = [
  {
    id: 'current',
    name: '当前博客',
    label: '80% · 三栏基线',
    description: '80% 限制的是整个三栏外壳，不是文章正文。两侧各 280px，再扣除列间距与文章内边距，才是实际阅读宽度。',
    rules: ['桌面外壳 80%，两侧栏各 17.5rem，列间距 16px。', '≤1023px 外壳 100%，右侧栏移到文章下方；≤767px 全部纵向排列。', '没有正文最大宽度，宽屏上行长仍会持续增加。'],
    caveat: '按本次工作目录中的 PageLayout、GridShell 和文章内边距复现宽度；不加载正式文章或改动现有布局。',
    sources: [],
  },
  {
    id: 'papermod',
    name: 'PaperMod',
    label: '720px · 专注阅读',
    description: '先给正文一个可读的宽度上限，再把剩余空间留给两侧。屏幕继续变宽，文字不会跟着变长。',
    rules: ['正文上限 720px，桌面外壳含左右各 24px 内边距，总宽上限 768px。', '≤768px 时内边距改为 14px，正文仍以 720px 为上限。', '默认阅读布局没有常驻左右侧栏。'],
    caveat: '复现默认单栏宽度，不移植主题配色、字体、导航和文章功能。',
    sources: [
      { label: '宽度变量', url: 'https://github.com/adityatelange/hugo-PaperMod/blob/2ede2cdb9cdbfffdf2419a40d238bc80dd87c227/assets/css/core/theme-vars.css#L1' },
      { label: '正文容器', url: 'https://github.com/adityatelange/hugo-PaperMod/blob/2ede2cdb9cdbfffdf2419a40d238bc80dd87c227/assets/css/common/main.css#L1' },
      { label: '移动端断点', url: 'https://github.com/adityatelange/hugo-PaperMod/blob/2ede2cdb9cdbfffdf2419a40d238bc80dd87c227/assets/css/core/zmedia.css#L1' },
      { label: '官方演示', url: 'https://adityatelange.github.io/hugo-PaperMod/' },
    ],
  },
  {
    id: 'casper',
    name: 'Ghost Casper',
    label: '720 / 1200px · 宽媒体',
    description: '把文字与图片分开约束：段落保持窄行，大图可以突破正文宽度，获得杂志式的舒展感。',
    rules: ['普通正文 main 轨道默认上限 720px，wide 轨道默认上限 1200px。', '两侧最小留白 max(4vmin, 20px)，随视口较短边变化。', '原版还支持 full 轨道，让特定媒体全幅出血。'],
    caveat: '这里把 wide 轨道记为“布局外壳”，复现 main / wide 的宽度；不展示 full 出血卡片。预览视口高度固定为 800px。',
    sources: [
      { label: 'Grid 轨道源码', url: 'https://github.com/TryGhost/Casper/blob/b221acf759f2d589aeddfcb912d00c9f9bed639c/assets/css/screen.css#L1339' },
      { label: '官方仓库', url: 'https://github.com/TryGhost/Casper' },
    ],
  },
  {
    id: 'fuwari',
    name: 'Fuwari',
    label: '1200px · 非对称双栏',
    description: '控制整个页面的最大宽度，把稳定的左侧栏与弹性的文章卡片组合起来，而不是让三个区域一起等比增长。',
    rules: ['页面上限 75rem（1200px），桌面左右内边距各 16px。', '≥1024px 左栏 17.5rem（280px），列间距 16px；文章内边距各 36px。', '<1024px 侧栏移到文章下方；<768px 去掉外壳内边距，文章内边距各 24px。'],
    caveat: '统一以 16px 根字号比较；原版移动端根字号为 14px。未复刻位于主网格外的浮动目录；正文原版也没有额外 max-width。',
    sources: [
      { label: '页面宽度常量', url: 'https://github.com/saicaca/fuwari/blob/6d39b0dec41282e7852e23e032998a5789abee28/src/constants/constants.ts#L17' },
      { label: '网格与断点', url: 'https://github.com/saicaca/fuwari/blob/6d39b0dec41282e7852e23e032998a5789abee28/src/layouts/MainGridLayout.astro#L62' },
      { label: '文章内边距', url: 'https://github.com/saicaca/fuwari/blob/6d39b0dec41282e7852e23e032998a5789abee28/src/pages/posts/%5B...slug%5D.astro#L60' },
      { label: '移动端根字号', url: 'https://github.com/saicaca/fuwari/blob/6d39b0dec41282e7852e23e032998a5789abee28/src/layouts/Layout.astro#L94' },
      { label: '官方演示', url: 'https://fuwari.vercel.app/' },
    ],
  },
  {
    id: 'vitepress',
    name: 'VitePress',
    label: '688px 上限 · 分区三栏',
    description: '文档站的思路是为导航、正文、页内目录分别预算空间；到断点才显示侧栏，不要求正文永远居中于整个屏幕。',
    rules: ['外壳上限 90rem（1440px），左导航宽 17rem（272px）。', '启用 aside 的文档正文上限 43rem（688px），实际宽度还受可用空间约束。', '≥960px 显示左栏，≥1280px 显示右目录；右侧区域上限 16rem（256px）。'],
    caveat: '这是文档项目而非博客主题。复现默认 has-sidebar + has-aside 的宽度预算和嵌套内边距，不移植其导航抽屉。',
    sources: [
      { label: '外壳与侧栏变量', url: 'https://github.com/vuejs/vitepress/blob/82705dd4c47e349ca05fab497283b5fa618f43b7/src/client/theme-default/styles/vars.css#L358' },
      { label: '正文与目录宽度', url: 'https://github.com/vuejs/vitepress/blob/82705dd4c47e349ca05fab497283b5fa618f43b7/src/client/theme-default/components/VPDoc.vue#L82' },
      { label: '页面为导航让位', url: 'https://github.com/vuejs/vitepress/blob/82705dd4c47e349ca05fab497283b5fa618f43b7/src/client/theme-default/components/VPContent.vue#L98' },
      { label: '官方文档', url: 'https://vitepress.dev/guide/what-is-vitepress' },
    ],
  },
  {
    id: 'recommended',
    name: '本站候选',
    label: '正文优先 · 渐进侧栏',
    description: '保留本站的卡片与侧栏结构，但把约束顺序改成：先保证正文，再决定能容纳几个侧栏。它只是实验候选，不是已经应用的改版。',
    rules: ['外壳上限 1440px，正文独立上限 46rem（736px）。', '≥1280px 三栏；1024–1279px 保留右目录；<1024px 专注单栏。', '侧栏分别为 240 / 208px；窄屏保留安全留白，超宽屏不再拉长正文。'],
    caveat: '这是基于当前博客结构提出的独立候选，不属于某个开源主题；未修改正式布局、共享样式或配置。',
    sources: [],
  },
] as const

export type LayoutModel = typeof layoutProfiles[number]['id']

export interface LabSettings {
  model: LayoutModel
  width: number
  font: number
  guides: boolean
  compare: boolean
  actual: boolean
}

export interface MeasuredBox {
  left: number
  width: number
}

export interface LayoutMetrics {
  model: LayoutModel
  viewport: number
  font: number
  shell: MeasuredBox
  prose: MeasuredBox
  media: MeasuredBox
  sidebars: string[]
  overflow: boolean
}

export const labChannel = 'reading-width-lab'
export const previewHeight = 800
export const defaultSettings: LabSettings = { model: 'recommended', width: 1440, font: 18, guides: true, compare: false, actual: false }

export function isLayoutModel(value: unknown): value is LayoutModel {
  return layoutProfiles.some(profile => profile.id === value)
}

export function boundedNumber(value: unknown, fallback: number, minimum: number, maximum: number) {
  if (value === null || value === '')
    return fallback
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.round(Math.min(maximum, Math.max(minimum, parsed))) : fallback
}

export function settingsFromQuery(params: URLSearchParams): LabSettings {
  const model = params.get('model')
  return {
    model: isLayoutModel(model) ? model : defaultSettings.model,
    width: boundedNumber(params.get('width'), defaultSettings.width, 320, 2560),
    font: boundedNumber(params.get('font'), defaultSettings.font, 14, 24),
    guides: params.get('guides') !== '0',
    compare: params.get('compare') === '1',
    actual: params.get('actual') === '1',
  }
}
