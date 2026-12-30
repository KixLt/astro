<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

type SchemeId = 'current' | 'fuwari' | 'catppuccin' | 'flexoki' | 'radix' | 'rosepine' | 'everforest' | 'nord' | 'primer' | 'tokyonight'

interface ModeTokens {
  bg: string
  card: string
  surface: string
  active: string
  text: string
  muted: string
  border: string
  primary: string
  onPrimary: string
  codeBg: string
  shadowCard: string
}

interface AccentOption {
  name: string
  light: string
  dark: string
  onLight?: string
  onDark?: string
}

interface ColorSystem {
  id: SchemeId
  name: string
  source: string
  vibe: string
  category: string
  dynamicHue?: boolean
  summary: string
  whyGreat: string
  light: ModeTokens
  dark: ModeTokens
  accents?: AccentOption[]
}

defineProps<{
  base: string
  avatar: string
  userName: string
  userIntro: string
}>()

const SYSTEMS: ColorSystem[] = [
  {
    id: 'current',
    name: '现网基线',
    source: 'astro_blog 当前方案',
    vibe: 'HSL 柔和冷灰',
    category: '对照组',
    dynamicHue: true,
    summary: 'HSL 色相驱动主色，画布/卡片/控件通过 color-mix 与主色轻微调和，卡片无边框靠明度与柔影分层。',
    whyGreat: '作为对照组，便于横向直观感受其他开源色系在纸面温度、层次分明度与对比度上的差异。',
    light: {
      bg: '#eef0f5',
      card: '#ffffff',
      surface: '#e6e9f2',
      active: '#dce0ee',
      text: '#1e2028',
      muted: '#5f6578',
      border: 'rgba(15, 23, 42, 0.08)',
      primary: '#4b3fe8',
      onPrimary: '#ffffff',
      codeBg: '#eaeef6',
      shadowCard: '0 2px 10px rgba(15, 23, 42, 0.05), 0 0 0 1px rgba(15, 23, 42, 0.04)',
    },
    dark: {
      bg: '#101116',
      card: '#1c1d26',
      surface: '#282a38',
      active: '#34374a',
      text: '#f4f5f8',
      muted: '#9ca3b8',
      border: 'rgba(255, 255, 255, 0.08)',
      primary: '#8e84f8',
      onPrimary: '#101116',
      codeBg: '#232533',
      shadowCard: '0 4px 16px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.045)',
    },
  },
  {
    id: 'fuwari',
    name: 'Fuwari OKLCH',
    source: 'saicaca/fuwari',
    vibe: '感知等亮 · 单色相引擎',
    category: 'Astro 博客标杆',
    dynamicHue: true,
    summary: '基于 OKLCH 色彩空间用单一 --hue 派生整站底色、卡片、按钮与文字，拖动任意色相都能保持人眼明度稳定。',
    whyGreat: '同样支持自定义主题色滑块，但在黄色/青色/绿色等区间不会像 HSL 那样突然刺眼或发脏。',
    light: {
      bg: 'oklch(0.95 0.01 var(--demo-hue))',
      card: '#ffffff',
      surface: 'oklch(0.94 0.025 var(--demo-hue))',
      active: 'oklch(0.88 0.055 var(--demo-hue))',
      text: 'oklch(0.25 0.02 var(--demo-hue))',
      muted: 'oklch(0.50 0.02 var(--demo-hue))',
      border: 'rgba(0, 0, 0, 0.08)',
      primary: 'oklch(0.60 0.15 var(--demo-hue))',
      onPrimary: '#ffffff',
      codeBg: 'oklch(0.95 0.022 var(--demo-hue))',
      shadowCard: '0 2px 10px rgba(0, 0, 0, 0.04)',
    },
    dark: {
      bg: 'oklch(0.16 0.014 var(--demo-hue))',
      card: 'oklch(0.23 0.015 var(--demo-hue))',
      surface: 'oklch(0.31 0.030 var(--demo-hue))',
      active: 'oklch(0.38 0.040 var(--demo-hue))',
      text: 'oklch(0.93 0.01 var(--demo-hue))',
      muted: 'oklch(0.70 0.02 var(--demo-hue))',
      border: 'rgba(255, 255, 255, 0.08)',
      primary: 'oklch(0.75 0.14 var(--demo-hue))',
      onPrimary: 'oklch(0.18 0.02 var(--demo-hue))',
      codeBg: 'oklch(0.28 0.024 var(--demo-hue))',
      shadowCard: '0 4px 16px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.04)',
    },
  },
  {
    id: 'catppuccin',
    name: 'Catppuccin',
    source: 'catppuccin/catppuccin',
    vibe: '粉彩柔雾 · 低疲劳',
    category: '社区顶流',
    summary: '官方 Latte（亮）与 Mocha（暗）色板，Crust → Mantle → Base → Surface0 → Surface1 五级蓝紫雾感阶梯极为顺滑。',
    whyGreat: '暗色不是生硬纯黑而是深邃夜空蓝紫，亮色也不刺眼；长时间写代码和读长文极度柔和。',
    light: {
      bg: '#e6e9ef',
      card: '#eff1f5',
      surface: '#dce0e8',
      active: '#ccd0da',
      text: '#4c4f69',
      muted: '#6c6f85',
      border: 'rgba(76, 79, 105, 0.12)',
      primary: '#7287fd',
      onPrimary: '#ffffff',
      codeBg: '#dce0e8',
      shadowCard: '0 2px 10px rgba(76, 79, 105, 0.06)',
    },
    dark: {
      bg: '#11111b',
      card: '#1e1e2e',
      surface: '#313244',
      active: '#45475a',
      text: '#cdd6f4',
      muted: '#a6adc8',
      border: 'rgba(205, 214, 244, 0.08)',
      primary: '#b4befe',
      onPrimary: '#11111b',
      codeBg: '#181825',
      shadowCard: '0 4px 18px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(205, 214, 244, 0.05)',
    },
    accents: [
      { name: 'Lavender', light: '#7287fd', dark: '#b4befe', onLight: '#ffffff', onDark: '#11111b' },
      { name: 'Mauve', light: '#8839ef', dark: '#cba6f7', onLight: '#ffffff', onDark: '#11111b' },
      { name: 'Teal', light: '#179299', dark: '#94e2d5', onLight: '#ffffff', onDark: '#11111b' },
      { name: 'Blue', light: '#1e66f5', dark: '#89b4fa', onLight: '#ffffff', onDark: '#11111b' },
      { name: 'Peach', light: '#fe640b', dark: '#fab387', onLight: '#ffffff', onDark: '#11111b' },
    ],
  },
  {
    id: 'flexoki',
    name: 'Flexoki 墨纸',
    source: 'kepano/flexoki (Obsidian CEO)',
    vibe: '暖纸钢笔墨水',
    category: '长文阅读神器',
    summary: '抛弃冰冷屏幕蓝灰，用暖白纸张（#FFFCF0 / #F2F0E5）与暖炭黑墨（#100F0F / #1C1B1A / #282726）搭配颜料感低噪强调色。',
    whyGreat: '专门为深度阅读与写作设计，纸面质感高级、完全不晃眼，中文排版的书卷气极强。',
    light: {
      bg: '#F2F0E5',
      card: '#FFFCF0',
      surface: '#E6E4D9',
      active: '#DAD8CE',
      text: '#100F0F',
      muted: '#6F6E69',
      border: 'rgba(16, 15, 15, 0.1)',
      primary: '#24837B',
      onPrimary: '#FFFCF0',
      codeBg: '#E6E4D9',
      shadowCard: '0 2px 10px rgba(16, 15, 15, 0.045)',
    },
    dark: {
      bg: '#100F0F',
      card: '#1C1B1A',
      surface: '#282726',
      active: '#343331',
      text: '#CECDC3',
      muted: '#878580',
      border: 'rgba(206, 205, 195, 0.09)',
      primary: '#3AA99F',
      onPrimary: '#100F0F',
      codeBg: '#282726',
      shadowCard: '0 4px 16px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 252, 240, 0.04)',
    },
    accents: [
      { name: 'Cyan 墨青', light: '#24837B', dark: '#3AA99F', onLight: '#FFFCF0', onDark: '#100F0F' },
      { name: 'Purple 墨紫', light: '#5E409D', dark: '#8B7EC8', onLight: '#FFFCF0', onDark: '#100F0F' },
      { name: 'Blue 钢蓝', light: '#205EA6', dark: '#4385BE', onLight: '#FFFCF0', onDark: '#100F0F' },
      { name: 'Orange 朱砂', light: '#BC5215', dark: '#DA702C', onLight: '#FFFCF0', onDark: '#100F0F' },
    ],
  },
  {
    id: 'everforest',
    name: 'Everforest 森青',
    source: 'sainnhe/everforest',
    vibe: '温润茶纸 · 白玉楼松青',
    category: '与妖梦绝配',
    summary: '自然森林绿基调的护眼低刺激色系：暗色松墨灰绿（#232A2E → #2D353B → #343F44）配暖米文字，亮色古卷茶纸配玉青强调。',
    whyGreat: '和本站首页白玉楼/魂魄妖梦的松青视觉语言一脉相承，全站统一感拉满且长时间阅读毫无压迫感。',
    light: {
      bg: '#EFEBD4',
      card: '#FFFBEF',
      surface: '#F4F0D9',
      active: '#E6E2CC',
      text: '#5C6A72',
      muted: '#829181',
      border: 'rgba(92, 106, 114, 0.14)',
      primary: '#35A77C',
      onPrimary: '#FFFBEF',
      codeBg: '#F4F0D9',
      shadowCard: '0 2px 10px rgba(92, 106, 114, 0.06)',
    },
    dark: {
      bg: '#232A2E',
      card: '#2D353B',
      surface: '#343F44',
      active: '#3D484D',
      text: '#D3C6AA',
      muted: '#9DA9A0',
      border: 'rgba(211, 198, 170, 0.1)',
      primary: '#83C092',
      onPrimary: '#232A2E',
      codeBg: '#272E33',
      shadowCard: '0 4px 16px rgba(0, 0, 0, 0.32), inset 0 1px 0 rgba(211, 198, 170, 0.05)',
    },
    accents: [
      { name: 'Aqua 玉青', light: '#35A77C', dark: '#83C092', onLight: '#FFFBEF', onDark: '#232A2E' },
      { name: 'Green 苔绿', light: '#6B7C01', dark: '#A7C080', onLight: '#FFFBEF', onDark: '#232A2E' },
      { name: 'Blue 雾蓝', light: '#3A94C5', dark: '#7FBBB3', onLight: '#FFFBEF', onDark: '#232A2E' },
      { name: 'Red 绯樱', light: '#E66868', dark: '#E67E80', onLight: '#FFFBEF', onDark: '#232A2E' },
    ],
  },
  {
    id: 'radix',
    name: 'Radix Slate',
    source: 'radix-ui/colors · Linear 派',
    vibe: '12 级精密冷灰 · 工业克制',
    category: '设计系统教科书',
    summary: '严格按 Radix 12 步语义色阶分配（Slate 1/2/3/4/11/12 + Indigo 9/11），冷灰干净犀利，是 Linear/Vercel 系的灵魂。',
    whyGreat: '每个色阶都有严格对比度数学保证，极客工具感与现代 SaaS 精致度一流，完全不过时。',
    light: {
      bg: '#f0f0f3',
      card: '#fcfcfd',
      surface: '#e8e8ec',
      active: '#e0e1e6',
      text: '#1c2024',
      muted: '#60646c',
      border: '#d9d9e0',
      primary: '#3e63dd',
      onPrimary: '#ffffff',
      codeBg: '#f0f0f3',
      shadowCard: '0 2px 8px rgba(28, 32, 36, 0.045), 0 0 0 1px rgba(28, 32, 36, 0.04)',
    },
    dark: {
      bg: '#111113',
      card: '#18191b',
      surface: '#212225',
      active: '#2e3135',
      text: '#edeef0',
      muted: '#b0b4ba',
      border: '#363a3f',
      primary: '#9eb1ff',
      onPrimary: '#111113',
      codeBg: '#212225',
      shadowCard: '0 4px 18px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
    },
    accents: [
      { name: 'Indigo', light: '#3e63dd', dark: '#9eb1ff', onLight: '#ffffff', onDark: '#111113' },
      { name: 'Iris', light: '#5b5bd6', dark: '#b1a9ff', onLight: '#ffffff', onDark: '#111113' },
      { name: 'Jade', light: '#29a383', dark: '#56ba9f', onLight: '#ffffff', onDark: '#111113' },
      { name: 'Crimson', light: '#e93d82', dark: '#ff92ad', onLight: '#ffffff', onDark: '#111113' },
    ],
  },
  {
    id: 'rosepine',
    name: 'Rosé Pine',
    source: 'rose-pine/palette',
    vibe: '晨雾暖粉 · 午夜鸢尾',
    category: '独立博客文艺派',
    summary: '官方 Dawn（柔雾暖纸 #faf4ed/#fffaf3）与 Main（午夜紫黑 #191724/#1f1d2e/#26233a），搭配松青 Pine、柔粉 Rose 与鸢尾 Iris。',
    whyGreat: '辨识度极高的独立美学，既柔和又带点神秘氛围，非常适合个人随笔与技术混合博客。',
    light: {
      bg: '#f2e9e1',
      card: '#fffaf3',
      surface: '#f4ede8',
      active: '#dfdad9',
      text: '#464261',
      muted: '#797593',
      border: 'rgba(70, 66, 97, 0.12)',
      primary: '#286983',
      onPrimary: '#fffaf3',
      codeBg: '#f4ede8',
      shadowCard: '0 2px 10px rgba(70, 66, 97, 0.055)',
    },
    dark: {
      bg: '#191724',
      card: '#1f1d2e',
      surface: '#26233a',
      active: '#403d52',
      text: '#e0def4',
      muted: '#908caa',
      border: 'rgba(224, 222, 244, 0.09)',
      primary: '#c4a7e7',
      onPrimary: '#191724',
      codeBg: '#26233a',
      shadowCard: '0 4px 18px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(224, 222, 244, 0.05)',
    },
    accents: [
      { name: 'Iris / Pine', light: '#286983', dark: '#c4a7e7', onLight: '#fffaf3', onDark: '#191724' },
      { name: 'Rose 柔玫', light: '#b4637a', dark: '#ebbcba', onLight: '#fffaf3', onDark: '#191724' },
      { name: 'Foam 海沫', light: '#56949f', dark: '#9ccfd8', onLight: '#fffaf3', onDark: '#191724' },
      { name: 'Gold 琥珀', light: '#ea9d34', dark: '#f6c177', onLight: '#191724', onDark: '#191724' },
    ],
  },
  {
    id: 'nord',
    name: 'Nord 北极霜蓝',
    source: 'nordtheme/nord',
    vibe: '极夜灰蓝 · 冰霜极简',
    category: '北欧经典',
    summary: 'Polar Night (#2e3440 → #3b4252 → #434c5e) × Snow Storm (#eceff4 / #e5e9f0 / #d8dee9) × Frost 霜蓝，冷静纯净。',
    whyGreat: '整体色调高度统一，绝无刺眼高饱和跳色，暗色底偏灰蓝柔和不闷，非常耐看。',
    light: {
      bg: '#e5e9f0',
      card: '#eceff4',
      surface: '#d8dee9',
      active: '#cad2e0',
      text: '#2e3440',
      muted: '#4c566a',
      border: 'rgba(46, 52, 64, 0.12)',
      primary: '#5e81ac',
      onPrimary: '#eceff4',
      codeBg: '#d8dee9',
      shadowCard: '0 2px 10px rgba(46, 52, 64, 0.06)',
    },
    dark: {
      bg: '#2e3440',
      card: '#3b4252',
      surface: '#434c5e',
      active: '#4c566a',
      text: '#eceff4',
      muted: '#d8dee9',
      border: 'rgba(236, 239, 244, 0.09)',
      primary: '#88c0d0',
      onPrimary: '#2e3440',
      codeBg: '#2e3440',
      shadowCard: '0 4px 16px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(236, 239, 244, 0.06)',
    },
  },
  {
    id: 'primer',
    name: 'GitHub Primer',
    source: 'primer/primitives',
    vibe: '标准工程 · 锐利高可读',
    category: '技术文档基准',
    summary: '开发者最熟悉的中性蓝灰画布（#f6f8fa / #ffffff）与深邃 GitHub Dark（#0d1117 / #161b22 / #21262d）配标准链接蓝。',
    whyGreat: '零风格干扰、对比度教科书级，读技术排查文档与长代码段时几乎感觉不到主题存在。',
    light: {
      bg: '#f6f8fa',
      card: '#ffffff',
      surface: '#eaeef2',
      active: '#dce3ea',
      text: '#1f2328',
      muted: '#636c76',
      border: '#d0d7de',
      primary: '#0969da',
      onPrimary: '#ffffff',
      codeBg: '#f6f8fa',
      shadowCard: '0 1px 3px rgba(31, 35, 40, 0.05), 0 0 0 1px rgba(208, 215, 222, 0.6)',
    },
    dark: {
      bg: '#0d1117',
      card: '#161b22',
      surface: '#21262d',
      active: '#30363d',
      text: '#e6edf3',
      muted: '#8b949e',
      border: '#30363d',
      primary: '#58a6ff',
      onPrimary: '#0d1117',
      codeBg: '#0d1117',
      shadowCard: '0 4px 16px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(48, 54, 61, 0.7)',
    },
  },
  {
    id: 'tokyonight',
    name: 'Tokyo Night',
    source: 'folke/tokyonight.nvim',
    vibe: '深夜东京 · 霓虹夜蓝',
    category: '终端玩家最爱',
    summary: '经典深靛蓝底（#16161e → #1a1b26 → #292e42）配清澈电光蓝 #7aa2f7 与晴昼亮色，氛围感极强。',
    whyGreat: '和本站 Terminal 页脚及黑客帝国启动页的极客终端气质天然契合。',
    light: {
      bg: '#d5d9e6',
      card: '#eef0f6',
      surface: '#dfe3ef',
      active: '#cbd1e4',
      text: '#293452',
      muted: '#5f6c94',
      border: 'rgba(41, 52, 82, 0.12)',
      primary: '#2e7de9',
      onPrimary: '#ffffff',
      codeBg: '#dfe3ef',
      shadowCard: '0 2px 10px rgba(41, 52, 82, 0.07)',
    },
    dark: {
      bg: '#16161e',
      card: '#1a1b26',
      surface: '#292e42',
      active: '#343b58',
      text: '#c0caf5',
      muted: '#737aa2',
      border: 'rgba(192, 202, 245, 0.09)',
      primary: '#7aa2f7',
      onPrimary: '#16161e',
      codeBg: '#16161e',
      shadowCard: '0 4px 18px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(192, 202, 245, 0.05)',
    },
    accents: [
      { name: 'Blue 霓虹蓝', light: '#2e7de9', dark: '#7aa2f7', onLight: '#ffffff', onDark: '#16161e' },
      { name: 'Purple 紫罗兰', light: '#7847bd', dark: '#bb9af7', onLight: '#ffffff', onDark: '#16161e' },
      { name: 'Cyan 冰青', light: '#007197', dark: '#7dcfff', onLight: '#ffffff', onDark: '#16161e' },
      { name: 'Teal 碧青', light: '#118c74', dark: '#73daca', onLight: '#ffffff', onDark: '#16161e' },
    ],
  },
]

const activeId = ref<SchemeId>('fuwari')
const mode = ref<'dark' | 'light'>('dark')
const splitCompare = ref(false)
const demoHue = ref(260)
const accentIndex = ref(0)
const selectedTag = ref('组件库')
const selectedCategory = ref('组件库实战')
const copied = ref(false)

const activeSystem = computed(() => SYSTEMS.find(s => s.id === activeId.value) ?? SYSTEMS[0]!)

function selectSystem(id: SchemeId) {
  activeId.value = id
  accentIndex.value = 0
  const url = new URL(window.location.href)
  url.searchParams.set('s', id)
  window.history.replaceState({}, '', url)
}

function resolveModeTokens(sys: ColorSystem, targetMode: 'dark' | 'light'): ModeTokens {
  const base = targetMode === 'dark' ? { ...sys.dark } : { ...sys.light }
  if (sys.id === 'current') {
    const h = demoHue.value
    if (targetMode === 'light') {
      base.primary = `hsl(${h} 80% 55%)`
      base.bg = `color-mix(in srgb, hsl(${h} 35% 50%) 3%, #eef0f5)`
      base.surface = `color-mix(in srgb, hsl(${h} 30% 50%) 5%, #e6e9f2)`
    }
    else {
      base.primary = `hsl(${h} 80% 70%)`
      base.bg = `color-mix(in srgb, hsl(${h} 30% 45%) 3%, #101116)`
      base.card = `color-mix(in srgb, hsl(${h} 30% 45%) 5%, #1c1d26)`
      base.surface = `color-mix(in srgb, hsl(${h} 30% 50%) 8%, #282a38)`
    }
  }
  else if (sys.accents && sys.accents[accentIndex.value]) {
    const acc = sys.accents[accentIndex.value]!
    base.primary = targetMode === 'dark' ? acc.dark : acc.light
    base.onPrimary = targetMode === 'dark' ? (acc.onDark ?? '#111111') : (acc.onLight ?? '#ffffff')
  }
  return base
}

function tokensToStyle(t: ModeTokens, targetMode: 'dark' | 'light') {
  return {
    '--demo-hue': String(demoHue.value),
    '--p-bg': t.bg,
    '--p-card': t.card,
    '--p-surface': t.surface,
    '--p-active': t.active,
    '--p-text': t.text,
    '--p-muted': t.muted,
    '--p-border': t.border,
    '--p-primary': t.primary,
    '--p-on-primary': t.onPrimary,
    '--p-code-bg': t.codeBg,
    '--p-shadow-card': t.shadowCard,
    'colorScheme': targetMode,
  } as Record<string, string>
}

// ── WCAG 2.1 实时对比度计算（仅对 HEX 精确计算，动态 oklch/hsl 标明由色相空间保障） ──
function parseHex(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m)
    return null
  const n = Number.parseInt(m[1]!, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function relLuminance([r, g, b]: [number, number, number]): number {
  const conv = (v: number) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * conv(r) + 0.7152 * conv(g) + 0.0722 * conv(b)
}

function calcContrast(fg: string, bg: string): { ratio: string, grade: 'AAA' | 'AA' | 'WARN' | 'DYN' } {
  const c1 = parseHex(fg)
  const c2 = parseHex(bg)
  if (!c1 || !c2)
    return { ratio: '动态 OKLCH/HSL', grade: 'DYN' }
  const l1 = relLuminance(c1)
  const l2 = relLuminance(c2)
  const r = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
  const grade = r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : 'WARN'
  return { ratio: `${r.toFixed(2)}:1`, grade }
}

const currentTokens = computed(() => resolveModeTokens(activeSystem.value, mode.value))
const lightTokens = computed(() => resolveModeTokens(activeSystem.value, 'light'))
const darkTokens = computed(() => resolveModeTokens(activeSystem.value, 'dark'))

const swatches = computed(() => {
  const t = currentTokens.value
  return [
    { role: '页面画布', token: '--background-default', val: t.bg },
    { role: '主卡片层', token: '--background-card', val: t.card },
    { role: '控件表面', token: '--background-surface', val: t.surface },
    { role: '主文字', token: '--text-default', val: t.text },
    { role: '弱提示字', token: '--text-muted', val: t.muted },
    { role: '主强调色', token: '--primary', val: t.primary },
  ]
})

const contrastChecks = computed(() => {
  const t = currentTokens.value
  return [
    { label: '正文 / 卡片', ...calcContrast(t.text, t.card) },
    { label: '弱字 / 卡片', ...calcContrast(t.muted, t.card) },
    { label: '强调色 / 卡片', ...calcContrast(t.primary, t.card) },
    { label: '按钮字 / 主色', ...calcContrast(t.onPrimary, t.primary) },
  ]
})

const generatedCss = computed(() => {
  const l = lightTokens.value
  const d = darkTokens.value
  const name = activeSystem.value.name
  const hueLine = activeSystem.value.dynamicHue ? `  --hue: ${demoHue.value};\n` : ''
  return `/* ${name} (${activeSystem.value.source}) */
:root {
${hueLine}  --background-default: light-dark(${l.bg}, ${d.bg});
  --background-card: light-dark(${l.card}, ${d.card});
  --background-surface: light-dark(${l.surface}, ${d.surface});
  --background-active: light-dark(${l.active}, ${d.active});
  --text-default: light-dark(${l.text}, ${d.text});
  --primary: light-dark(${l.primary}, ${d.primary});
}`
})

async function copyCss() {
  try {
    await navigator.clipboard.writeText(generatedCss.value)
    copied.value = true
    window.setTimeout(() => {
      copied.value = false
    }, 1600)
  }
  catch {
    copied.value = false
  }
}

const previewModes = computed<Array<'light' | 'dark'>>(() =>
  splitCompare.value ? ['light', 'dark'] : [mode.value],
)

onMounted(() => {
  const rootTheme = document.documentElement.dataset.theme
  if (rootTheme === 'light' || rootTheme === 'dark')
    mode.value = rootTheme
  else if (!window.matchMedia('(prefers-color-scheme: dark)').matches)
    mode.value = 'light'

  const s = new URLSearchParams(window.location.search).get('s') as SchemeId | null
  if (s && SYSTEMS.some(item => item.id === s))
    activeId.value = s
})
</script>

<template>
  <div class="clab">
    <!-- 顶部控制台 -->
    <header class="clab__panel">
      <div class="clab__head">
        <div>
          <span class="clab__eyebrow">OPEN-SOURCE COLOR SYSTEM LAB</span>
          <h1 class="clab__title">
            开源项目 &amp; 博客颜色体系交互实验室（10 套实测）
          </h1>
        </div>

        <div class="clab__actions">
          <div class="clab__seg" role="group" aria-label="预览明暗模式">
            <button
              class="clab__seg-btn"
              :class="{ 'is-active': !splitCompare && mode === 'light' }"
              type="button"
              @click="splitCompare = false; mode = 'light'"
            >
              亮色
            </button>
            <button
              class="clab__seg-btn"
              :class="{ 'is-active': !splitCompare && mode === 'dark' }"
              type="button"
              @click="splitCompare = false; mode = 'dark'"
            >
              暗色
            </button>
            <button
              class="clab__seg-btn"
              :class="{ 'is-active': splitCompare }"
              type="button"
              @click="splitCompare = true"
            >
              亮 / 暗并排
            </button>
          </div>

          <button class="clab__btn" type="button" @click="copyCss">
            {{ copied ? '已复制 CSS Tokens ✓' : '复制当前 CSS Tokens' }}
          </button>
          <a class="clab__btn clab__btn--primary" :href="`${base}/blog`">
            返回博客
          </a>
        </div>
      </div>

      <!-- 10 套开源颜色体系选择器 -->
      <div class="clab__grid" role="tablist" aria-label="颜色体系列表" :style="{ '--demo-hue': String(demoHue) }">
        <button
          v-for="sys in SYSTEMS"
          :key="sys.id"
          class="clab__item"
          :class="{ 'is-active': activeId === sys.id }"
          type="button"
          role="tab"
          :aria-selected="activeId === sys.id"
          @click="selectSystem(sys.id)"
        >
          <div class="clab__item-top">
            <span class="clab__dots" aria-hidden="true">
              <i :style="{ background: sys.dark.bg }"></i>
              <i :style="{ background: sys.dark.card }"></i>
              <i :style="{ background: sys.dark.primary }"></i>
              <i :style="{ background: sys.light.card }"></i>
            </span>
            <span class="clab__item-cat">{{ sys.category }}</span>
          </div>
          <strong class="clab__item-name">{{ sys.name }}</strong>
          <small class="clab__item-vibe">{{ sys.vibe }}</small>
        </button>
      </div>

      <!-- 动态色相滑块（Fuwari OKLCH / 现网）或官方强调色切换 -->
      <div class="clab__subbar">
        <div class="clab__info">
          <div class="clab__info-head">
            <strong>{{ activeSystem.name }}</strong>
            <code>{{ activeSystem.source }}</code>
          </div>
          <p class="clab__info-desc">
            {{ activeSystem.summary }}
          </p>
          <p class="clab__info-why">
            亮点：{{ activeSystem.whyGreat }}
          </p>
        </div>

        <div class="clab__tune">
          <div v-if="activeSystem.dynamicHue" class="clab__hue-box">
            <div class="clab__hue-head">
              <span>动态色相 <code>--hue: {{ demoHue }}°</code></span>
              <button class="clab__mini-btn" type="button" @click="demoHue = 260">
                重置 260°
              </button>
            </div>
            <input
              v-model.number="demoHue"
              class="clab__hue-slider"
              type="range"
              min="0"
              max="360"
              step="1"
              aria-label="拖动调整色相角度"
            />
            <div class="clab__hue-presets">
              <button type="button" @click="demoHue = 165">
                妖梦松青 165°
              </button>
              <button type="button" @click="demoHue = 220">
                晴空蓝 220°
              </button>
              <button type="button" @click="demoHue = 260">
                鸢尾紫 260°
              </button>
              <button type="button" @click="demoHue = 350">
                绯樱粉 350°
              </button>
              <button type="button" @click="demoHue = 45">
                暖琥珀 45°
              </button>
            </div>
          </div>

          <div v-else-if="activeSystem.accents" class="clab__accent-box">
            <span class="clab__accent-label">官方强调色（点击切换）</span>
            <div class="clab__accent-list">
              <button
                v-for="(acc, idx) in activeSystem.accents"
                :key="acc.name"
                class="clab__accent-chip"
                :class="{ 'is-active': accentIndex === idx }"
                type="button"
                @click="accentIndex = idx"
              >
                <i :style="{ background: mode === 'dark' ? acc.dark : acc.light }"></i>
                <span>{{ acc.name }}</span>
              </button>
            </div>
          </div>

          <!-- 对比度实时校验条 -->
          <div class="clab__contrast">
            <div v-for="c in contrastChecks" :key="c.label" class="clab__c-item">
              <span>{{ c.label }}</span>
              <strong :class="`g-${c.grade.toLowerCase()}`">{{ c.ratio }} <em>{{ c.grade }}</em></strong>
            </div>
          </div>
        </div>
      </div>

      <!-- 6 级语义色票条 -->
      <div class="clab__swatches">
        <div
          v-for="sw in swatches"
          :key="sw.token"
          class="clab__swatch"
          :style="{ '--demo-hue': String(demoHue) }"
        >
          <span class="clab__swatch-chip" :style="{ background: sw.val }"></span>
          <div class="clab__swatch-meta">
            <strong>{{ sw.role }}</strong>
            <code>{{ sw.val }}</code>
          </div>
        </div>
      </div>
    </header>

    <!-- 真实本站布局仿真舞台（支持单模式或亮/暗双栏同屏对比） -->
    <section
      class="clab__stages"
      :class="{ 'is-split': splitCompare }"
      aria-label="颜色体系博客实景预览"
    >
      <div
        v-for="m in previewModes"
        :key="m"
        class="stage"
        :style="tokensToStyle(resolveModeTokens(activeSystem, m), m)"
      >
        <!-- 仿真顶栏 -->
        <div class="stage__nav">
          <div class="stage__nav-inner">
            <strong class="stage__brand">{{ userName }}</strong>
            <nav class="stage__nav-links">
              <span class="is-active">博客</span>
              <span>归档</span>
              <span>关于我</span>
            </nav>
            <span class="stage__mode-pill">
              {{ activeSystem.name }} · {{ m === 'dark' ? 'Dark' : 'Light' }}
            </span>
          </div>
        </div>

        <!-- 仿真 232px 左侧栏 + 右主区（严格 1:1 复刻当前本站双栏结构） -->
        <div class="stage__container">
          <aside class="stage__side">
            <!-- 个人名片正方形 -->
            <div class="stage__card stage__profile">
              <img
                class="stage__avatar"
                :src="`${base}${avatar}`"
                :alt="userName"
                width="72"
                height="72"
              />
              <strong class="stage__name">{{ userName }}</strong>
              <span class="stage__intro">{{ userIntro }}</span>
              <button class="stage__pill-btn" type="button">
                GitHub
              </button>
            </div>

            <!-- 分类卡片 -->
            <div class="stage__card">
              <div class="stage__widget-title">
                分类
              </div>
              <div class="stage__cat-list">
                <button
                  v-for="cat in [
                    { name: '组件库实战', count: 5 },
                    { name: '博客迁移', count: 3 },
                    { name: '视觉实验', count: 2 },
                  ]"
                  :key="cat.name"
                  class="stage__cat-btn"
                  :class="{ 'is-active': selectedCategory === cat.name }"
                  type="button"
                  @click="selectedCategory = cat.name"
                >
                  <span>{{ cat.name }}</span>
                  <span class="stage__count">{{ cat.count }}</span>
                </button>
              </div>
            </div>

            <!-- 标签卡片 -->
            <div class="stage__card">
              <div class="stage__widget-title">
                标签
              </div>
              <div class="stage__tag-list">
                <button
                  v-for="tag in ['组件库', '前端', 'Vue', 'CSS', 'typescript', '工程化']"
                  :key="tag"
                  class="stage__tag-btn"
                  :class="{ 'is-active': selectedTag === tag }"
                  type="button"
                  @click="selectedTag = tag"
                >
                  {{ tag }}
                </button>
              </div>
            </div>
          </aside>

          <!-- 主阅读内容列 -->
          <main class="stage__main">
            <!-- 面包屑 -->
            <div class="stage__card stage__crumb">
              <span class="stage__crumb-chip">首页</span>
              <span class="stage__crumb-sep">/</span>
              <span class="stage__crumb-chip is-active">博客</span>
              <span class="stage__crumb-sep">/</span>
              <span class="stage__crumb-cur">颜色体系实景体验</span>
            </div>

            <!-- 列表卡片样本 -->
            <article class="stage__card stage__post-card">
              <div class="stage__post-body">
                <h2 class="stage__post-title">
                  组件库实战（三）：把 UI 规范写进代码——Design Tokens 与视觉标尺
                </h2>
                <div class="stage__post-meta">
                  <span>2026-06-08</span>
                  <span class="stage__meta-accent">组件库实战</span>
                  <span>#前端</span>
                  <span>#组件库</span>
                  <span>#CSS</span>
                </div>
                <p class="stage__post-desc">
                  三层 Design Tokens 架构、零闪烁亮暗主题、间距高度与 z-index 硬标尺，以及交互六态与 BEM 命名空间。
                </p>
              </div>
              <button class="stage__enter-btn" type="button" aria-label="进入文章">
                →
              </button>
            </article>

            <!-- 正文排版 + 引用 + 代码块 + 表格样本 -->
            <article class="stage__card stage__article">
              <div class="stage__kicker">
                正文阅读质感预览 · 对比纸面底色、卡片明度、行内代码与强调色和谐度
              </div>
              <h2 class="stage__h2">
                为什么好的颜色体系看起来“毫不费力”？
              </h2>
              <p class="stage__p">
                优秀开源色系从来不是靠堆高饱和度抢眼球，而是先建立一条<strong>克制、等距的中性表面阶梯</strong>：画布底色退后、主卡片承托文字、次级控件（按钮、标签、行内码 <code>--background-surface</code>）微微浮起或下沉，最后把唯一的亮色预算留给链接、激活态与核心 CTA。
              </p>

              <blockquote class="stage__quote">
                暗色模式忌讳纯黑 <code>#000000</code> 配纯白 <code>#FFFFFF</code>（眩光发散）；亮色模式同样建议画布略带微灰或暖纸感，让纯白/暖白卡片自然浮现层次。
              </blockquote>

              <pre class="stage__pre"><code>{{ `/* 当前色系生成的语义 Token 变量预览 */\n${generatedCss}` }}</code></pre>

              <div class="stage__cta-row">
                <button class="stage__btn-primary" type="button">
                  主操作按钮
                </button>
                <button class="stage__btn-soft" type="button">
                  次级填充按钮
                </button>
                <span class="stage__link-sample">链接悬停与强调色效果 →</span>
              </div>
            </article>

            <!-- 终端风格页脚样本 -->
            <footer class="stage__footer">
              <span class="stage__foot-host">
                <i class="stage__online-dot"></i>
                kixlt@seventh_column <small>// Fight Forever Guardian</small>
              </span>
              <span class="stage__foot-badges">
                <span>posts:11</span>
                <span>words:28.4k</span>
              </span>
              <button class="stage__foot-top" type="button">
                ^top
              </button>
            </footer>
          </main>
        </div>
      </div>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.clab {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  min-height: 100dvh;
  padding: 1.15rem clamp(0.75rem, 2vw, 1.5rem) 2.5rem;
  color: var(--text-default);
  background: var(--background-default);
}

.clab__panel {
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  width: min(100%, 88rem);
  margin: 0 auto;
  padding: 1.2rem 1.35rem;
  border-radius: var(--radius-large);
  background: var(--background-card);
  box-shadow: var(--shadow-card);
}

.clab__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1rem;
}

.clab__eyebrow {
  display: inline-block;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--primary);
}

.clab__title {
  margin: 0.12rem 0 0;
  font-size: clamp(1.12rem, 2vw, 1.4rem);
  line-height: 1.3;
}

.clab__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.clab__seg {
  display: inline-flex;
  padding: 0.2rem;
  border-radius: 999px;
  background: var(--background-surface);
}

.clab__seg-btn {
  padding: 0.3rem 0.72rem;
  border: 0;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-default);
  background: transparent;
  cursor: pointer;
  transition: background-color 0.18s, color 0.18s;

  &.is-active {
    color: #fff;
    background: var(--primary);
  }
}

.clab__btn {
  display: inline-flex;
  align-items: center;
  padding: 0.4rem 0.88rem;
  border: 0;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-default);
  background: var(--btn-bg);
  cursor: pointer;
  transition: background-color 0.18s, color 0.18s;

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

.clab__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(11.8rem, 1fr));
  gap: 0.55rem;
}

.clab__item {
  display: flex;
  flex-direction: column;
  gap: 0.22rem;
  padding: 0.65rem 0.75rem;
  border: 0;
  border-radius: 0.75rem;
  text-align: left;
  color: var(--text-default);
  background: var(--background-surface);
  cursor: pointer;
  transition: background-color 0.18s, transform 0.15s, box-shadow 0.18s;

  &:hover {
    background: var(--btn-hover-bg);
    transform: translateY(-1px);
  }

  &.is-active {
    background: var(--btn-active-bg);
    box-shadow: inset 0 0 0 1.5px var(--primary);
  }
}

.clab__item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.35rem;
}

.clab__dots {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;

  i {
    display: inline-block;
    width: 0.72rem;
    height: 0.72rem;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px rgba(128, 128, 128, 0.25);
  }
}

.clab__item-cat {
  font-size: 0.66rem;
  opacity: 0.68;
}

.clab__item-name {
  font-size: 0.86rem;
  line-height: 1.25;
}

.clab__item-vibe {
  font-size: 0.72rem;
  opacity: 0.66;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.clab__subbar {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 0.9rem;
  padding: 0.85rem 1rem;
  border-radius: 0.85rem;
  background: var(--background-surface);

  @media (max-width: 900px) {
    grid-template-columns: 1fr;
  }
}

.clab__info {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.clab__info-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;

  code {
    padding: 0.12rem 0.45rem;
    border-radius: 0.35rem;
    font-family: 'JetBrains Mono', Consolas, monospace;
    font-size: 0.72rem;
    color: var(--primary);
    background: var(--background-card);
  }
}

.clab__info-desc,
.clab__info-why {
  margin: 0;
  font-size: 0.82rem;
  line-height: 1.55;
}

.clab__info-why {
  color: var(--tips-default);
}

.clab__tune {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.clab__hue-box,
.clab__accent-box {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.clab__hue-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.78rem;

  code {
    font-family: 'JetBrains Mono', Consolas, monospace;
    color: var(--primary);
  }
}

.clab__mini-btn {
  padding: 0.16rem 0.5rem;
  border: 0;
  border-radius: 999px;
  font-size: 0.7rem;
  color: var(--text-default);
  background: var(--background-card);
  cursor: pointer;

  &:hover {
    color: var(--primary);
  }
}

.clab__hue-slider {
  width: 100%;
  height: 0.65rem;
  border-radius: 999px;
  appearance: none;
  cursor: pointer;
  background: linear-gradient(
    to right,
    oklch(0.72 0.14 0),
    oklch(0.72 0.14 60),
    oklch(0.72 0.14 120),
    oklch(0.72 0.14 180),
    oklch(0.72 0.14 240),
    oklch(0.72 0.14 300),
    oklch(0.72 0.14 360)
  );
}

.clab__hue-presets,
.clab__accent-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.clab__hue-presets button {
  padding: 0.2rem 0.52rem;
  border: 0;
  border-radius: 999px;
  font-size: 0.72rem;
  color: var(--text-default);
  background: var(--background-card);
  cursor: pointer;

  &:hover {
    color: var(--primary);
  }
}

.clab__accent-label {
  font-size: 0.74rem;
  opacity: 0.72;
}

.clab__accent-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.24rem 0.58rem;
  border: 0;
  border-radius: 999px;
  font-size: 0.74rem;
  color: var(--text-default);
  background: var(--background-card);
  cursor: pointer;

  i {
    width: 0.68rem;
    height: 0.68rem;
    border-radius: 50%;
  }

  &.is-active {
    box-shadow: inset 0 0 0 1.5px var(--primary);
    font-weight: 600;
  }
}

.clab__contrast {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.4rem;

  @media (max-width: 600px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.clab__c-item {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  padding: 0.35rem 0.5rem;
  border-radius: 0.5rem;
  background: var(--background-card);

  span {
    font-size: 0.66rem;
    opacity: 0.68;
  }

  strong {
    font-family: 'JetBrains Mono', Consolas, monospace;
    font-size: 0.72rem;

    em {
      font-style: normal;
      font-size: 0.64rem;
      margin-left: 0.15rem;
    }

    &.g-aaa,
    &.g-aa {
      color: light-dark(#15803d, #4ade80);
    }

    &.g-warn {
      color: light-dark(#b45309, #fbbf24);
    }

    &.g-dyn {
      color: var(--primary);
    }
  }
}

.clab__swatches {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 0.5rem;

  @media (max-width: 900px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.clab__swatch {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.45rem 0.55rem;
  border-radius: 0.65rem;
  background: var(--background-surface);
}

.clab__swatch-chip {
  flex-shrink: 0;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 0.45rem;
  box-shadow: inset 0 0 0 1px rgba(128, 128, 128, 0.22);
}

.clab__swatch-meta {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.08rem;

  strong {
    font-size: 0.74rem;
  }

  code {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: 'JetBrains Mono', Consolas, monospace;
    font-size: 0.66rem;
    opacity: 0.72;
  }
}

/* ==================== 实景博客预览舞台 ==================== */
.clab__stages {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.25rem;
  width: min(100%, 88rem);
  margin: 0 auto;

  &.is-split {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    @media (max-width: 1120px) {
      grid-template-columns: 1fr;
    }
  }
}

.stage {
  overflow: hidden;
  border-radius: var(--radius-large);
  color: var(--p-text);
  background: var(--p-bg);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.16);
  transition: background-color 0.22s ease, color 0.22s ease;
}

.stage__nav {
  padding: 0.75rem 1.25rem;
  background: var(--p-card);
  box-shadow: var(--p-shadow-card);
}

.stage__nav-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  max-width: 72rem;
  margin: 0 auto;
}

.stage__brand {
  font-size: 1rem;
  font-weight: 700;
}

.stage__nav-links {
  display: flex;
  gap: 1.25rem;
  font-size: 0.86rem;

  span {
    color: var(--p-muted);
    cursor: default;

    &.is-active {
      color: var(--p-primary);
      font-weight: 700;
    }
  }
}

.stage__mode-pill {
  padding: 0.2rem 0.65rem;
  border-radius: 999px;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--p-primary);
  background: color-mix(in srgb, var(--p-primary) 15%, var(--p-surface));
}

.stage__container {
  display: grid;
  grid-template-columns: 14.5rem minmax(0, 1fr);
  gap: 1rem;
  max-width: 72rem;
  margin: 0 auto;
  padding: 1.25rem;

  .clab__stages.is-split & {
    grid-template-columns: 12.25rem minmax(0, 1fr);
    padding: 1rem;
  }

  @media (max-width: 760px) {
    grid-template-columns: 1fr;
  }
}

.stage__side,
.stage__main {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  min-width: 0;
}

.stage__card {
  padding: 1.05rem;
  border-radius: 1rem;
  background: var(--p-card);
  box-shadow: var(--p-shadow-card);
  transition: background-color 0.22s ease;
}

.stage__profile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  text-align: center;
  aspect-ratio: 1 / 1;

  .clab__stages.is-split & {
    aspect-ratio: auto;
    padding: 1rem 0.75rem;
  }
}

.stage__avatar {
  width: 4.4rem;
  height: 4.4rem;
  border-radius: 50%;
  object-fit: cover;
}

.stage__name {
  font-size: 1rem;
}

.stage__intro {
  font-size: 0.76rem;
  color: var(--p-primary);
}

.stage__pill-btn {
  margin-top: 0.3rem;
  padding: 0.3rem 0.85rem;
  border: 0;
  border-radius: 999px;
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--p-text);
  background: var(--p-surface);
  cursor: pointer;

  &:hover {
    color: var(--p-primary);
    background: var(--p-active);
  }
}

.stage__widget-title {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin-bottom: 0.65rem;
  font-size: 0.86rem;
  font-weight: 700;

  &::before {
    content: '';
    width: 3px;
    height: 0.85em;
    border-radius: 999px;
    background: var(--p-primary);
  }
}

.stage__cat-list {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.stage__cat-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.4rem 0.65rem;
  border: 0;
  border-radius: 0.55rem;
  font-size: 0.8rem;
  color: var(--p-text);
  background: transparent;
  cursor: pointer;
  transition: background-color 0.16s, color 0.16s;

  &:hover {
    color: var(--p-primary);
    background: var(--p-surface);
  }

  &.is-active {
    color: var(--p-primary);
    font-weight: 700;
    background: color-mix(in srgb, var(--p-primary) 18%, var(--p-surface));
  }
}

.stage__count {
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.72rem;
  color: var(--p-muted);
}

.stage__tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.stage__tag-btn {
  padding: 0.24rem 0.58rem;
  border: 0;
  border-radius: 999px;
  font-size: 0.74rem;
  color: var(--p-text);
  background: var(--p-surface);
  cursor: pointer;
  transition: background-color 0.16s, color 0.16s;

  &:hover {
    color: var(--p-primary);
    background: var(--p-active);
  }

  &.is-active {
    color: var(--p-primary);
    font-weight: 700;
    background: color-mix(in srgb, var(--p-primary) 20%, var(--p-surface));
  }
}

.stage__crumb {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.6rem 0.9rem;
  font-size: 0.78rem;
}

.stage__crumb-chip {
  padding: 0.16rem 0.55rem;
  border-radius: 999px;
  color: var(--p-muted);
  background: var(--p-surface);

  &.is-active {
    color: var(--p-primary);
    font-weight: 600;
    background: color-mix(in srgb, var(--p-primary) 18%, var(--p-surface));
  }
}

.stage__crumb-sep,
.stage__crumb-cur {
  color: var(--p-muted);
}

.stage__post-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.15rem 1.25rem;
}

.stage__post-body {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  min-width: 0;
}

.stage__post-title {
  margin: 0;
  font-size: 1.05rem;
  line-height: 1.4;
}

.stage__post-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  font-size: 0.75rem;
  color: var(--p-muted);
}

.stage__meta-accent {
  color: var(--p-primary);
  font-weight: 600;
}

.stage__post-desc {
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.55;
  color: var(--p-muted);
}

.stage__enter-btn {
  flex-shrink: 0;
  width: 2.3rem;
  height: 2.3rem;
  border: 0;
  border-radius: 50%;
  font-size: 0.95rem;
  color: var(--p-text);
  background: var(--p-surface);
  cursor: pointer;
  transition: background-color 0.16s, color 0.16s, transform 0.16s;

  &:hover {
    color: var(--p-primary);
    background: color-mix(in srgb, var(--p-primary) 18%, var(--p-surface));
    transform: translateX(2px);
  }
}

.stage__article {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  padding: 1.35rem 1.45rem;
}

.stage__kicker {
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.72rem;
  color: var(--p-primary);
}

.stage__h2 {
  margin: 0;
  font-size: 1.2rem;
  line-height: 1.4;
}

.stage__p {
  margin: 0;
  font-size: 0.92rem;
  line-height: 1.8;

  code {
    padding: 0.1rem 0.35rem;
    border-radius: 0.3rem;
    font-family: 'JetBrains Mono', Consolas, monospace;
    font-size: 0.84em;
    background: var(--p-surface);
  }
}

.stage__quote {
  margin: 0;
  padding: 0.7rem 0.95rem;
  border-left: 3px solid var(--p-primary);
  border-radius: 0 0.55rem 0.55rem 0;
  font-size: 0.86rem;
  line-height: 1.65;
  color: var(--p-muted);
  background: var(--p-surface);

  code {
    font-family: 'JetBrains Mono', Consolas, monospace;
    color: var(--p-text);
  }
}

.stage__pre {
  margin: 0;
  padding: 0.85rem 1rem;
  border-radius: 0.65rem;
  overflow-x: auto;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.76rem;
  line-height: 1.6;
  color: var(--p-text);
  background: var(--p-code-bg);
}

.stage__cta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  padding-top: 0.2rem;
}

.stage__btn-primary {
  padding: 0.45rem 1.05rem;
  border: 0;
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--p-on-primary);
  background: var(--p-primary);
  cursor: pointer;
}

.stage__btn-soft {
  padding: 0.45rem 1.05rem;
  border: 0;
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--p-text);
  background: var(--p-surface);
  cursor: pointer;

  &:hover {
    color: var(--p-primary);
    background: var(--p-active);
  }
}

.stage__link-sample {
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--p-primary);
}

.stage__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 0.9rem;
  padding: 0.65rem 0.95rem;
  border-radius: 0.9rem;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 0.74rem;
  background: var(--p-card);
  box-shadow: var(--p-shadow-card);
}

.stage__foot-host {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-weight: 600;

  small {
    font-weight: 400;
    color: var(--p-muted);
  }
}

.stage__online-dot {
  width: 0.45rem;
  height: 0.45rem;
  border-radius: 50%;
  background: #22c55e;
}

.stage__foot-badges {
  display: inline-flex;
  gap: 0.4rem;

  span {
    padding: 0.14rem 0.45rem;
    border-radius: 0.35rem;
    color: var(--p-muted);
    background: var(--p-surface);
  }
}

.stage__foot-top {
  padding: 0.22rem 0.58rem;
  border: 0;
  border-radius: 0.4rem;
  font-family: inherit;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--p-primary);
  background: var(--p-surface);
  cursor: pointer;
}
</style>
