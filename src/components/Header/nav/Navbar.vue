<script setup lang="ts">
import cfg from 'blog.config'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import SvgIcon from '@/components/icons/SvgIcon.vue'
import {
  bannerStore,
  hydrateBannerPrefs,
  setBannerMode,
  toggleBannerLang,
  toggleBannerMute,
  toggleBannerPlay,
} from '@/store/bannerStore'
import { store } from '@/store/blogStore'
import {
  DEFAULT_ACCENT_ID,
  DEFAULT_HUE,
  findTokyoAccent,
  TOKYO_NIGHT_ACCENTS,
} from '@/utils/themePalette'

interface NavLink {
  text: string
  href?: string
  external?: boolean
  icon?: string
  children?: NavLink[]
}

const props = defineProps<{
  /** 博客名 */
  title: string
  /** 站点 base 前缀,如 '/astro' */
  base: string
  /** 当前页面路径(不含 query),如 '/blog'、'/blog/slug' */
  currentPath: string
  /** 导航链接列表;带 children 的项在桌面端渲染为下拉菜单 */
  links: NavLink[]
}>()

const isHome = computed(
  () => [
    props.base,
    `${props.base}/`,
    `${props.base}/page`,
    `${props.base}/page/`,
  ].includes(props.currentPath),
)

const isBlogList = computed(() => [
  `${props.base}/blog`,
  `${props.base}/blog/`,
].includes(props.currentPath))

// ── 显隐滚动逻辑 ──
const scrolled = ref(false)
const hidden = ref(false)

let bgObserver: IntersectionObserver | null = null
let hideObserver: IntersectionObserver | null = null
let bgSentinelEl: HTMLDivElement | null = null
let hideSentinelEl: HTMLDivElement | null = null

// ── 菜单 / 设置面板 ──
const mounted = ref(false)
const menuOpen = ref(false)
const settingsOpen = ref(false)
const searchActive = ref(false)
const expandedMenuKey = ref<string | null>(null)
const menuPanelEl = ref<HTMLElement | null>(null)
const settingsPanelEl = ref<HTMLElement | null>(null)
const themeBtnEl = ref<HTMLElement | null>(null)

// ── 搜索 ──
const searchValue = ref(store.search)
const desktopExpanded = ref(false)
const mobileSearchOpen = ref(false)
const desktopInputEl = ref<HTMLInputElement | null>(null)
const mobileInputEl = ref<HTMLInputElement | null>(null)
const searchRootEl = ref<HTMLElement | null>(null)
let blurTimer: ReturnType<typeof setTimeout> | undefined

// function isBlogList() {
//   if (typeof window === 'undefined')
//     return false
//   const path = window.location.pathname
//   return path === `${props.base}/blog` || path === `${props.base}/blog/`
// }

function setDesktopExpanded(v: boolean) {
  if (desktopExpanded.value === v)
    return
  desktopExpanded.value = v
  searchActive.value = v
}

function expandDesktop() {
  setDesktopExpanded(true)
  nextTick(() => desktopInputEl.value?.focus())
}

function collapseDesktop() {
  if (!searchValue.value.trim()) {
    blurTimer = setTimeout(() => {
      setDesktopExpanded(false)
    }, 150)
  }
}

function handleSearchFocus() {
  if (blurTimer)
    clearTimeout(blurTimer)
}

function handleSearchBlur() {
  collapseDesktop()
}

function onSearchEnter() {
  if (isBlogList.value) {
    desktopInputEl.value?.blur()
    mobileInputEl.value?.blur()
    return
  }

  const q = encodeURIComponent(searchValue.value.trim())
  window.location.href = `${props.base}/blog${q ? `?q=${q}` : ''}`
}

function toggleMobileSearch() {
  mobileSearchOpen.value = !mobileSearchOpen.value
  if (mobileSearchOpen.value) {
    menuOpen.value = false
    settingsOpen.value = false
    nextTick(() => mobileInputEl.value?.focus())
  }
}

watch(searchValue, (v) => {
  if (isBlogList.value)
    store.search = v
})

// ── 主题 ──
type Theme = 'auto' | 'light' | 'dark'

const themeMode = ref<Theme>('auto')
const systemDark = ref(false)
const mql = ref<MediaQueryList | null>(null)

const effectiveDark = computed(() => {
  if (themeMode.value === 'dark')
    return true
  if (themeMode.value === 'light')
    return false
  return systemDark.value
})

function syncColorSchemeMeta(value: Theme) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
  if (!meta)
    return
  meta.content = value === 'auto' ? 'light dark' : value
}

function applyTheme(value: Theme, persist = true) {
  themeMode.value = value
  document.documentElement.dataset.theme = value
  syncColorSchemeMeta(value)
  if (!persist)
    return
  try {
    if (value === 'auto')
      localStorage.removeItem('theme')
    else
      localStorage.setItem('theme', value)
  }
  catch {}
}

function toggleTheme() {
  applyTheme(effectiveDark.value ? 'light' : 'dark')
}

function onSystemThemeChange(e: MediaQueryListEvent) {
  systemDark.value = e.matches
}

// ── 主题色(设置面板：Tokyo Night 官方强调色 + 自定义色相) ──
const hue = ref(DEFAULT_HUE)
const activeAccentId = ref<string>(DEFAULT_ACCENT_ID)

const currentAccentLabel = computed(() => {
  const preset = findTokyoAccent(activeAccentId.value)
  return preset ? preset.name : `${hue.value}°`
})

function applyAccent(id: string, persist = true) {
  const preset = findTokyoAccent(id) ?? TOKYO_NIGHT_ACCENTS[0]!
  activeAccentId.value = preset.id
  hue.value = preset.hue
  const root = document.documentElement
  const color = `light-dark(${preset.light}, ${preset.dark})`
  root.style.setProperty('--hue', String(preset.hue))
  root.style.setProperty('--primary', color)
  root.style.setProperty('--tips-default', color)
  if (!persist)
    return
  try {
    localStorage.setItem('accent', preset.id)
    localStorage.removeItem('hue')
  }
  catch {}
}

function applyHue(value: number, persist = true) {
  hue.value = value
  activeAccentId.value = 'custom'
  const root = document.documentElement
  const color = `light-dark(hsl(${value} 78% 48%), hsl(${value} 86% 73%))`
  root.style.setProperty('--hue', String(value))
  root.style.setProperty('--primary', color)
  root.style.setProperty('--tips-default', color)
  if (!persist)
    return
  try {
    localStorage.setItem('hue', String(value))
    localStorage.removeItem('accent')
  }
  catch {}
}

function onStorageChange(e: StorageEvent) {
  if (e.key === 'theme') {
    const next = e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'auto'
    applyTheme(next, false)
  }
  else if (e.key === 'accent' && e.newValue) {
    if (findTokyoAccent(e.newValue))
      applyAccent(e.newValue, false)
  }
  else if (e.key === 'hue' && e.newValue !== null && e.newValue !== '') {
    const nextHue = Number(e.newValue)
    if (Number.isFinite(nextHue) && nextHue >= 0 && nextHue <= 360)
      applyHue(nextHue, false)
  }
}

function onHueInput(e: Event) {
  const value = Number((e.target as HTMLInputElement).value)
  if (Number.isFinite(value))
    applyHue(value)
}

function resetHue() {
  applyAccent(DEFAULT_ACCENT_ID)
}

// ── 链接工具 ──
function isActive(href?: string) {
  if (!href)
    return false
  return props.currentPath === href || props.currentPath.startsWith(`${href}/`)
}

function resolveHref(link: NavLink) {
  return link.href ?? `${props.base}/blog`
}

function toggleMenuKey(key: string) {
  expandedMenuKey.value = expandedMenuKey.value === key ? null : key
}

function toggleSettings() {
  settingsOpen.value = !settingsOpen.value
  if (settingsOpen.value) {
    menuOpen.value = false
    mobileSearchOpen.value = false
    nextTick(() => {
      const btn = themeBtnEl.value
      const panel = settingsPanelEl.value
      if (!btn || !panel)
        return
      if (window.innerWidth <= 640) {
        panel.style.top = ''
        panel.style.right = ''
        return
      }
      const rect = btn.getBoundingClientRect()
      // 桌面端锚定到主题切换按钮，避免小屏时左侧溢出视口
      panel.style.top = `${rect.bottom + 12}px`
      panel.style.right = `${Math.max(16, window.innerWidth - rect.right)}px`
    })
  }
}

// ── 全局点击 / 键盘 ──
function onDocClick(e: MouseEvent) {
  const target = e.target as Node
  if (settingsOpen.value && settingsPanelEl.value && !settingsPanelEl.value.contains(target))
    settingsOpen.value = false
  if (menuOpen.value && menuPanelEl.value && !menuPanelEl.value.contains(target))
    menuOpen.value = false
  if (mobileSearchOpen.value && searchRootEl.value && !searchRootEl.value.contains(target))
    mobileSearchOpen.value = false
  if (desktopExpanded.value && !searchValue.value.trim() && searchRootEl.value && !searchRootEl.value.contains(target))
    setDesktopExpanded(false)
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    setDesktopExpanded(false)
    mobileSearchOpen.value = false
    menuOpen.value = false
    settingsOpen.value = false
  }
}

onMounted(() => {
  // 哨兵 + IntersectionObserver 驱动吸顶/隐藏
  const header = document.querySelector('header')
  const contentBody = document.querySelector('.page-shell__main')
  bgSentinelEl = document.createElement('div')
  hideSentinelEl = document.createElement('div')
  header?.before(bgSentinelEl)
  contentBody?.before(hideSentinelEl)
  const hasBanner = Boolean(document.querySelector('.banner'))
  if (bgSentinelEl && 'IntersectionObserver' in window) {
    bgObserver = new IntersectionObserver(([entry]) => {
      scrolled.value = !hasBanner || (!entry.isIntersecting && entry.boundingClientRect.top < 0)
    }, {
      rootMargin: '50px 0px 0px 0px',
    })
    bgObserver.observe(bgSentinelEl)
  }

  if (hasBanner && hideSentinelEl && 'IntersectionObserver' in window) {
    hideObserver = new IntersectionObserver(([entry]) => {
      hidden.value = !entry.isIntersecting && entry.boundingClientRect.top < 72
    }, {
      rootMargin: '-72px 0px 0px 0px',
    })
    hideObserver.observe(hideSentinelEl)
  }
  else {
    hidden.value = false
    scrolled.value = true
  }

  // 搜索框 URL 参数初始化
  const params = new URLSearchParams(window.location.search)
  const q = params.get('q')
  if (q) {
    searchValue.value = q
    store.search = q
  }

  // 主题初始化
  mql.value = window.matchMedia('(prefers-color-scheme: dark)')
  systemDark.value = mql.value.matches
  let savedTheme: string | null = null
  let savedAccent: string | null = null
  let rawHue: string | null = null
  try {
    savedTheme = localStorage.getItem('theme')
    savedAccent = localStorage.getItem('accent')
    rawHue = localStorage.getItem('hue')
  }
  catch {}
  if (savedTheme === 'light' || savedTheme === 'dark')
    applyTheme(savedTheme, false)
  else
    applyTheme('auto', false)
  mql.value.addEventListener?.('change', onSystemThemeChange)

  // Banner 偏好初始化（跨页面持久化背景模式与歌词语言）
  hydrateBannerPrefs()
  mounted.value = true

  // 主题色初始化：优先官方 Tokyo Night 强调色，其次自定义色相，默认霓虹蓝
  if (savedAccent && findTokyoAccent(savedAccent)) {
    applyAccent(savedAccent, false)
  }
  else if (rawHue !== null && rawHue !== '') {
    const savedHue = Number(rawHue)
    if (Number.isFinite(savedHue) && savedHue >= 0 && savedHue <= 360)
      applyHue(savedHue, false)
  }
  else {
    applyAccent(DEFAULT_ACCENT_ID, false)
  }

  window.addEventListener('storage', onStorageChange)
  document.addEventListener('mousedown', onDocClick)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  bgObserver?.disconnect()
  hideObserver?.disconnect()
  bgSentinelEl?.remove()
  hideSentinelEl?.remove()
  bgSentinelEl = null
  hideSentinelEl = null
  if (blurTimer)
    clearTimeout(blurTimer)
  mql.value?.removeEventListener?.('change', onSystemThemeChange)
  window.removeEventListener('storage', onStorageChange)
  document.removeEventListener('mousedown', onDocClick)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <header
    id="navbar"
    class="navbar_warpper onload-animation"
    :class="{ 'is-searching': searchActive, 'is-hidden': hidden }"
    :data-is-home="isHome"
  >
    <div class="navbar__bar" :class="{ 'is-scrolled': scrolled }">
      <a
        class="mz-btn-plain mz-scale-animation navbar__brand"
        :href="`${base}/page`"
      >
        <span class="navbar__brand-text">{{ title }}</span>
      </a>

      <nav class="navbar__links" :aria-label="cfg.WebsiteSettings.text.navMenu">
        <template v-for="link in links" :key="`${link.text}-${link.href ?? ''}`">
          <a
            class="mz-btn-plain mz-scale-animation navbar__link"
            :class="{ 'is-active': isActive(link.href) }"
            :aria-current="isActive(link.href) ? 'page' : undefined"
            :href="resolveHref(link)"
            :target="link.external ? '_blank' : undefined"
            :rel="link.external ? 'noopener noreferrer' : undefined"
          >{{ link.text }}</a>
        </template>
      </nav>

      <div class="navbar__tools">
        <!-- 搜索 -->
        <div ref="searchRootEl" class="search">
          <div
            class="search__desktop"
            :class="{ 'is-expanded': desktopExpanded }"
          >
            <button
              class="mz-btn-plain mz-scale-animation mz-icon-btn search__toggle"
              type="button"
              :aria-label="cfg.WebsiteSettings.text.searchPlaceholder"
              :aria-expanded="desktopExpanded"
              :tabindex="desktopExpanded ? -1 : 0"
              @click="expandDesktop"
            >
              <SvgIcon name="search" />
            </button>

            <div
              class="search__field"
              :aria-hidden="!desktopExpanded"
            >
              <SvgIcon class="search__field-icon" name="search" />
              <input
                ref="desktopInputEl"
                v-model="searchValue"
                class="search__input"
                type="search"
                :tabindex="desktopExpanded ? 0 : -1"
                :placeholder="cfg.WebsiteSettings.text.searchPlaceholder"
                @keydown.enter="onSearchEnter"
                @focus="handleSearchFocus"
                @blur="handleSearchBlur"
              />
            </div>
          </div>

          <button
            class="mz-btn-plain mz-scale-animation mz-icon-btn search__mobile-toggle"
            type="button"
            :aria-label="cfg.WebsiteSettings.text.searchPlaceholder"
            @mousedown.stop
            @click="toggleMobileSearch"
          >
            <SvgIcon name="search" />
          </button>

          <div
            class="search__panel mz-float-panel"
            :class="{ 'mz-float-panel-closed': !mobileSearchOpen }"
            role="search"
          >
            <div class="search__panel-input">
              <SvgIcon class="search__panel-icon" name="search" />
              <input
                ref="mobileInputEl"
                v-model="searchValue"
                class="search__panel-field"
                type="search"
                :placeholder="cfg.WebsiteSettings.text.searchPlaceholder"
                @keydown.enter="onSearchEnter"
              />
            </div>
            <div v-if="isBlogList" class="search__panel-hint">
              {{ cfg.WebsiteSettings.text.searchHint }}
            </div>
          </div>
        </div>

        <!-- 显示设置 -->
        <button
          class="mz-btn-plain mz-scale-animation mz-icon-btn navbar__icon-btn"
          type="button"
          :aria-label="cfg.WebsiteSettings.text.displaySettings"
          :aria-expanded="settingsOpen"
          @mousedown.stop
          @click="toggleSettings"
        >
          <SvgIcon name="settings" />
        </button>

        <!-- 主题切换 -->
        <button
          ref="themeBtnEl"
          class="mz-btn-plain mz-scale-animation mz-icon-btn theme-switch"
          type="button"
          :aria-label="cfg.WebsiteSettings.text.toggleTheme"
          @click="toggleTheme"
        >
          <span
            class="theme-switch__icon"
            :class="{ 'is-hidden': effectiveDark, 'is-rotated': effectiveDark }"
          >
            <SvgIcon name="sun" />
          </span>
          <span
            class="theme-switch__icon"
            :class="{ 'is-hidden': !effectiveDark, 'is-rotated': !effectiveDark }"
          >
            <SvgIcon name="moon" />
          </span>
        </button>

        <!-- 移动端菜单按钮 -->
        <button
          class="mz-btn-plain mz-scale-animation mz-icon-btn navbar__icon-btn navbar__menu-btn"
          type="button"
          :aria-label="cfg.WebsiteSettings.text.menu"
          :aria-expanded="menuOpen"
          aria-controls="nav-menu"
          @mousedown.stop
          @click="menuOpen = !menuOpen"
        >
          <SvgIcon name="menu" />
        </button>
      </div>
    </div>

    <!-- 移动端导航菜单 -->
    <Transition name="mz-menu">
      <div
        v-if="menuOpen"
        id="nav-menu"
        ref="menuPanelEl"
        class="mz-float-panel nav-menu-panel"
        role="menu"
        :aria-label="cfg.WebsiteSettings.text.navMenu"
      >
        <div
          v-for="link in links"
          :key="`${link.text}-${link.href ?? ''}`"
          class="nav-menu-panel__item"
        >
          <template v-if="link.children && link.children.length">
            <button
              class="nav-menu-panel__trigger"
              type="button"
              :aria-expanded="expandedMenuKey === link.text"
              @click="toggleMenuKey(link.text)"
            >
              <span>{{ link.text }}</span>
              <SvgIcon class="nav-menu-panel__arrow" name="chevron-down" :size="18" />
            </button>
            <div
              class="nav-menu-panel__submenu"
              :class="{ 'is-open': expandedMenuKey === link.text }"
            >
              <a
                v-for="child in link.children"
                :key="`${child.text}-${child.href ?? ''}`"
                class="nav-menu-panel__child"
                :href="resolveHref(child)"
                :target="child.external ? '_blank' : undefined"
                :rel="child.external ? 'noopener noreferrer' : undefined"
                role="menuitem"
                @click="menuOpen = false"
              >
                <span>{{ child.text }}</span>
                <SvgIcon v-if="child.external" name="external-link" :size="12" />
              </a>
            </div>
          </template>
          <a
            v-else
            class="nav-menu-panel__link"
            :class="{ 'is-active': isActive(link.href) }"
            :aria-current="isActive(link.href) ? 'page' : undefined"
            :href="resolveHref(link)"
            :target="link.external ? '_blank' : undefined"
            :rel="link.external ? 'noopener noreferrer' : undefined"
            role="menuitem"
            @click="menuOpen = false"
          >
            <span>{{ link.text }}</span>
            <SvgIcon v-if="!link.external" name="chevron-right" :size="18" />
            <SvgIcon v-else name="external-link" :size="14" />
          </a>
        </div>
      </div>
    </Transition>

    <!-- 显示设置面板（主题色 + Banner 背景模式 & 字符动画控制） -->
    <div
      ref="settingsPanelEl"
      class="mz-float-panel settings-panel"
      :class="{ 'mz-float-panel-closed': !settingsOpen }"
      role="dialog"
      :aria-label="cfg.WebsiteSettings.text.displaySettings"
    >
      <div class="settings-panel__section">
        <div class="settings-panel__header">
          <span class="settings-panel__title">{{ cfg.WebsiteSettings.text.themeColor }}</span>
          <span class="settings-panel__value">
            <span class="settings-panel__value-dot" aria-hidden="true"></span>
            {{ currentAccentLabel }}
          </span>
          <button
            class="settings-panel__reset"
            type="button"
            :aria-label="cfg.WebsiteSettings.text.resetThemeColor"
            @click="resetHue"
          >
            <SvgIcon name="refresh" :size="14" />
          </button>
        </div>

        <div class="settings-panel__accents" role="radiogroup" aria-label="Tokyo Night 强调色">
          <button
            v-for="item in TOKYO_NIGHT_ACCENTS"
            :key="item.id"
            type="button"
            role="radio"
            class="settings-panel__accent-btn"
            :class="{ 'is-active': activeAccentId === item.id }"
            :aria-checked="activeAccentId === item.id"
            :title="`Tokyo Night ${item.en} (${item.name})`"
            @click="applyAccent(item.id)"
          >
            <span
              class="settings-panel__accent-dot"
              :style="{ background: `light-dark(${item.light}, ${item.dark})` }"
              aria-hidden="true"
            ></span>
            <span>{{ item.name }}</span>
          </button>
        </div>

        <div class="settings-panel__custom-row">
          <span class="settings-panel__sublabel">自定义色相</span>
          <span class="settings-panel__subval">{{ hue }}°</span>
        </div>
        <div class="settings-panel__slider">
          <input
            type="range"
            min="0"
            max="360"
            step="5"
            :value="hue"
            :aria-label="cfg.WebsiteSettings.text.themeColor"
            @input="onHueInput"
          />
        </div>
      </div>

      <template v-if="mounted && bannerStore.hasBanner">
        <div class="settings-panel__divider"></div>

        <div class="settings-panel__section">
          <div class="settings-panel__header settings-panel__header--compact">
            <span class="settings-panel__title">顶部背景</span>
            <div class="settings-panel__segmented" role="radiogroup" aria-label="顶部背景模式">
              <button
                type="button"
                role="radio"
                class="settings-panel__seg-btn"
                :class="{ 'is-active': bannerStore.mode === 'image' }"
                :aria-checked="bannerStore.mode === 'image'"
                @click="setBannerMode('image')"
              >
                背景图
              </button>
              <button
                type="button"
                role="radio"
                class="settings-panel__seg-btn"
                :class="{ 'is-active': bannerStore.mode === 'aa' }"
                :aria-checked="bannerStore.mode === 'aa'"
                @click="setBannerMode('aa')"
              >
                字符动画
              </button>
            </div>
          </div>

          <div v-if="bannerStore.mode === 'aa'" class="settings-panel__aa-controls">
            <button
              type="button"
              class="settings-panel__ctrl-btn"
              :class="{ 'is-active': bannerStore.status === 'ready' && bannerStore.playing }"
              :disabled="bannerStore.status !== 'ready'"
              :title="bannerStore.playing ? '暂停字符动画' : '播放字符动画'"
              @click="toggleBannerPlay"
            >
              {{ bannerStore.status === 'loading' ? '加载中…' : (bannerStore.playing ? '暂停' : '播放') }}
            </button>
            <button
              type="button"
              class="settings-panel__ctrl-btn"
              :class="{ 'is-active': bannerStore.status === 'ready' && !bannerStore.muted }"
              :disabled="bannerStore.status !== 'ready'"
              :title="bannerStore.muted ? '开启音乐' : '静音'"
              @click="toggleBannerMute"
            >
              {{ bannerStore.muted ? '静音' : '有声' }}
            </button>
            <button
              type="button"
              class="settings-panel__ctrl-btn"
              :disabled="bannerStore.status !== 'ready'"
              title="切换日文/英文歌词"
              @click="toggleBannerLang"
            >
              歌词 {{ bannerStore.lang === 'jp' ? 'JP' : 'EN' }}
            </button>
          </div>
          <p v-if="bannerStore.mode === 'aa' && bannerStore.status === 'error'" class="settings-panel__hint">
            字符动画资源加载失败
          </p>
        </div>
      </template>
    </div>
  </header>
</template>

<style lang="scss" scoped>
.navbar_warpper {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 60;
  pointer-events: none;
  transition:
    transform 0.4s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.3s ease,
    visibility 0.4s ease;

  &.onload-animation {
    animation: nav-fade-in 0.4s ease-out;
  }

  &.is-hidden {
    transform: translateY(-125%);
    opacity: 0;
    visibility: hidden;
  }
}

.navbar__bar {
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  height: var(--navbar-h);
  width: 100%;
  margin: 0 auto;
  padding: 0 1rem;
  border-radius: 0 0 1rem 1rem;
  background-color: transparent;
  view-transition-name: site-navbar;
  will-change: background, backdrop-filter, box-shadow;
  transition:
    width 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    background-color 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    backdrop-filter 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.navbar__bar.is-scrolled {
  width: min(calc(100% - 2rem), calc(var(--layout-page-width) - 2rem));
  background-color: color-mix(in srgb, var(--background-card) 82%, transparent);
  box-shadow: var(--shadow-float);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
}

.navbar__brand {
  flex-shrink: 0;
  height: 2.5rem;
  padding: 0 1.25rem;
  border-radius: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
  transition:
    color 0.2s,
    transform 0.15s;

  &:hover {
    color: var(--primary);
  }

  &:active {
    transform: scale(0.95);
  }
}

.navbar__brand-icon {
  width: 1.75rem;
  height: 1.75rem;
  margin-right: 0.5rem;
  flex-shrink: 0;
}

.navbar__brand-text {
  font-size: 1.125rem;
  color: var(--text-default);
  transition: color 0.2s;
}

.navbar__links {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  min-width: 0;
  overflow: hidden;
  transition: opacity 0.3s ease;

  @media (max-width: 1023.98px) {
    display: none;
  }
}

.navbar__link {
  height: 2.75rem;
  padding: 0 1.25rem;
  border-radius: 0.75rem;
  font-size: 0.9375rem;
  font-weight: 700;
  white-space: nowrap;

  &.is-active {
    color: var(--primary);
  }
}

.navbar__tools {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex-shrink: 0;
}

.navbar__icon-btn {
  color: color-mix(in srgb, var(--text-default) 84%, transparent);
}

.navbar__menu-btn {
  @media (min-width: 1024px) {
    display: none;
  }
}

// ── 桌面下拉菜单 ──
.dropdown {
  position: relative;
}

.dropdown__trigger {
  height: 2.75rem;
  padding: 0 1rem;
  border-radius: 0.75rem;
  gap: 0.25rem;
  font-size: 0.9375rem;
  font-weight: 700;
  white-space: nowrap;

  &:hover {
    color: var(--primary);
  }
}

.dropdown__arrow {
  transition: transform 0.2s ease;

  .dropdown:hover &,
  .dropdown:focus-within &,
  .dropdown__trigger[aria-expanded='true'] & {
    transform: rotate(180deg);
  }
}

.dropdown__menu {
  position: absolute;
  top: calc(100% + 0.5rem);
  left: 0;
  z-index: 50;
  min-width: 12rem;
  padding-top: 0.25rem;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(-0.5rem);
  transition:
    opacity 0.2s ease,
    transform 0.2s ease,
    visibility 0.2s;

  &.is-open {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: translateY(0);
  }
}

.dropdown__content {
  padding: 0.5rem;
  border-radius: 1rem;
  color: light-dark(rgba(0, 0, 0, 0.75), rgba(255, 255, 255, 0.75));
  background: light-dark(rgba(255, 255, 255, 0.88), rgba(28, 29, 40, 0.88));
  box-shadow: var(--shadow-float);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
}

.dropdown__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.6rem 0.75rem;
  border-radius: 0.5rem;
  font-size: 0.9375rem;
  font-weight: 500;
  color: light-dark(rgba(0, 0, 0, 0.75), rgba(255, 255, 255, 0.75));
  transition:
    color 0.15s ease,
    background-color 0.15s ease;

  &:hover {
    color: var(--primary);
    background-color: light-dark(rgba(0, 0, 0, 0.06), rgba(255, 255, 255, 0.1));
  }
}

.dropdown__external {
  flex-shrink: 0;
  color: light-dark(rgba(0, 0, 0, 0.25), rgba(255, 255, 255, 0.25));
}

// ── 搜索 ──
.search {
  display: flex;
  align-items: center;
}

.search__desktop {
  position: relative;
  display: none;
  align-items: center;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 0.75rem;

  @media (min-width: 1024px) {
    display: flex;
  }
}

.search__toggle {
  position: absolute;
  inset: 0;
  color: light-dark(rgba(0, 0, 0, 0.75), rgba(255, 255, 255, 0.75));
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;

  .search__desktop.is-expanded & {
    opacity: 0;
    pointer-events: none;
    transform: scale(0.85);
  }
}

.search__field {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  overflow: hidden;
  border-radius: 0.75rem;
  color: light-dark(rgba(0, 0, 0, 0.75), rgba(255, 255, 255, 0.75));
  background: color-mix(in srgb, var(--background-card) 88%, transparent);
  box-shadow: var(--shadow-subtle);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  opacity: 0;
  pointer-events: none;
  transition:
    width 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    padding 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.2s ease,
    background-color 0.15s ease,
    box-shadow 0.2s ease;

  &:hover,
  &:focus-within {
    background: var(--background-card);
    box-shadow: var(--shadow-card);
  }

  .search__desktop.is-expanded & {
    width: 12rem;
    padding: 0 0.75rem 0 2.5rem;
    opacity: 1;
    pointer-events: auto;
  }
}

.search__field-icon {
  position: absolute;
  left: 0.75rem;
  width: 1.25rem;
  height: 1.25rem;
  color: light-dark(rgba(0, 0, 0, 0.3), rgba(255, 255, 255, 0.3));
  pointer-events: none;
}

.search__input {
  width: 100%;
  height: 100%;
  border: 0;
  outline: 0;
  font-size: 0.875rem;
  color: inherit;
  background: transparent;

  &::placeholder {
    color: light-dark(rgba(0, 0, 0, 0.35), rgba(255, 255, 255, 0.35));
  }
}

.search__mobile-toggle {
  display: flex;
  color: light-dark(rgba(0, 0, 0, 0.75), rgba(255, 255, 255, 0.75));

  @media (min-width: 1024px) {
    display: none;
  }
}

.search__panel {
  right: 1rem;
  left: auto;
  width: min(24rem, calc(100% - 2rem));
  padding: 0.75rem;

  @media (max-width: 640px) {
    right: 0.75rem;
    left: 0.75rem;
    width: auto;
  }
}

.search__panel-input {
  position: relative;
  display: flex;
  align-items: center;
  height: 2.75rem;
  border-radius: 0.75rem;
  background: light-dark(rgba(0, 0, 0, 0.04), rgba(255, 255, 255, 0.05));

  &:focus-within {
    background: light-dark(rgba(0, 0, 0, 0.06), rgba(255, 255, 255, 0.1));
  }
}

.search__panel-icon {
  position: absolute;
  left: 0.75rem;
  width: 1.25rem;
  height: 1.25rem;
  color: light-dark(rgba(0, 0, 0, 0.3), rgba(255, 255, 255, 0.3));
  pointer-events: none;
}

.search__panel-field {
  width: 100%;
  height: 100%;
  padding: 0 0.75rem 0 2.5rem;
  border: 0;
  outline: 0;
  font-size: 0.875rem;
  color: inherit;
  background: transparent;

  &::placeholder {
    color: light-dark(rgba(0, 0, 0, 0.35), rgba(255, 255, 255, 0.35));
  }
}

.search__panel-hint {
  padding: 0.75rem 0.5rem 0.25rem;
  font-size: 0.8125rem;
  color: light-dark(rgba(0, 0, 0, 0.45), rgba(255, 255, 255, 0.45));
}

// ── 主题切换 ──
.theme-switch {
  position: relative;
  color: light-dark(rgba(0, 0, 0, 0.75), rgba(255, 255, 255, 0.75));
}

.theme-switch__icon {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    opacity 0.3s ease,
    transform 0.3s ease;

  svg {
    width: 1.25rem;
    height: 1.25rem;
  }
}

.theme-switch__icon.is-hidden {
  opacity: 0;
  transform: rotate(180deg) scale(0.5);
}

.theme-switch__icon.is-rotated:not(.is-hidden) {
  transform: rotate(0) scale(1);
}

// ── 设置面板 ──
.settings-panel {
  right: 1rem;
  left: auto;
  width: 20rem;
  max-width: calc(100% - 2rem);
  max-height: calc(100dvh - var(--navbar-h) - 1.5rem);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 1rem;

  @media (max-width: 640px) {
    right: 0.75rem;
    left: 0.75rem;
    width: auto;
    max-width: none;
  }
}

.settings-panel__header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.settings-panel__title {
  position: relative;
  margin-left: 0.75rem;
  font-size: 1rem;
  font-weight: 700;

  &::before {
    content: '';
    position: absolute;
    top: 50%;
    left: -0.75rem;
    width: 0.25rem;
    height: 1.125rem;
    border-radius: 0.125rem;
    background-color: var(--primary);
    transform: translateY(-50%);
  }
}

.settings-panel__value {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.22rem 0.55rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--text-default);
  background: var(--background-surface);
}

.settings-panel__value-dot {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 50%;
  background: var(--primary);
}

.settings-panel__accents {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.42rem;
  margin-bottom: 0.75rem;
}

.settings-panel__accent-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.36rem;
  padding: 0.4rem 0.45rem;
  border: 0;
  border-radius: 0.55rem;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.2;
  color: var(--text-default);
  background: var(--btn-bg);
  cursor: pointer;
  transition:
    color 0.18s ease,
    background-color 0.18s ease,
    box-shadow 0.18s ease,
    transform 0.15s ease;

  &:hover {
    color: var(--primary);
    background: var(--btn-hover-bg);
    transform: translateY(-1px);
  }

  &.is-active {
    color: var(--primary);
    background: var(--btn-active-bg);
    box-shadow: inset 0 0 0 1.5px var(--primary);
  }
}

.settings-panel__accent-dot {
  flex-shrink: 0;
  width: 0.62rem;
  height: 0.62rem;
  border-radius: 50%;
  box-shadow: 0 0 0 1px light-dark(rgba(41, 52, 82, 0.15), rgba(255, 255, 255, 0.18));
}

.settings-panel__custom-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.35rem;
  font-size: 0.72rem;
}

.settings-panel__sublabel {
  color: color-mix(in srgb, var(--text-default) 65%, transparent);
}

.settings-panel__subval {
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-weight: 600;
  color: color-mix(in srgb, var(--text-default) 78%, transparent);
}

.settings-panel__reset {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.85rem;
  height: 1.85rem;
  border: 0;
  border-radius: 999px;
  color: var(--text-default);
  background: var(--btn-bg);
  cursor: pointer;
  transition:
    color 0.22s ease,
    background-color 0.22s ease,
    transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);

  &:hover {
    color: var(--primary);
    background: var(--btn-hover-bg);
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(0) scale(0.96);
  }
}

.settings-panel__slider {
  padding: 0.25rem;
  border-radius: 0.5rem;
  background: linear-gradient(
    to right,
    hsl(0 80% 55%),
    hsl(60 80% 55%),
    hsl(120 80% 55%),
    hsl(180 80% 55%),
    hsl(240 80% 55%),
    hsl(300 80% 55%),
    hsl(360 80% 55%)
  );

  input[type='range'] {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 1rem;
    background: transparent;
    cursor: pointer;

    &::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 0.5rem;
      height: 1.125rem;
      border-radius: 0.125rem;
      background: rgba(255, 255, 255, 0.85);
      box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.1);
    }

    &::-moz-range-thumb {
      width: 0.5rem;
      height: 1.125rem;
      border: 0;
      border-radius: 0.125rem;
      background: rgba(255, 255, 255, 0.85);
      box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.1);
    }
  }
}

.settings-panel__divider {
  height: 1px;
  margin: 0.875rem 0;
  background: light-dark(rgba(0, 0, 0, 0.08), rgba(255, 255, 255, 0.1));
}

.settings-panel__header--compact {
  margin-bottom: 0;
}

.settings-panel__segmented {
  margin-left: auto;
  display: inline-flex;
  gap: 0.25rem;
  padding: 0.2rem;
  border-radius: 999px;
  background: var(--background-surface);
}

.settings-panel__seg-btn {
  padding: 0.28rem 0.7rem;
  border: 0;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.3;
  color: color-mix(in srgb, var(--text-default) 68%, transparent);
  background: transparent;
  cursor: pointer;
  transition:
    color 0.22s ease,
    background-color 0.22s ease,
    transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);

  &:hover:not(.is-active) {
    color: var(--primary);
    background: var(--background-card);
  }

  &:active {
    transform: scale(0.98);
  }

  &.is-active {
    color: var(--primary);
    background: var(--btn-active-bg);
  }
}

.settings-panel__aa-controls {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.settings-panel__ctrl-btn {
  padding: 0.4375rem 0.5rem;
  border: 0;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.2;
  color: var(--text-default);
  background: var(--btn-bg);
  cursor: pointer;
  transition:
    color 0.22s ease,
    background-color 0.22s ease,
    transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);

  &:hover:not(:disabled) {
    color: var(--primary);
    background: var(--btn-hover-bg);
    transform: translateY(-1px);
  }

  &:active:not(:disabled) {
    transform: translateY(0) scale(0.98);
  }

  &.is-active {
    color: var(--primary);
    background: var(--btn-active-bg);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

.settings-panel__hint {
  margin-top: 0.5rem;
  font-size: 0.75rem;
  color: light-dark(rgba(185, 28, 28, 0.85), rgba(248, 113, 113, 0.9));
}

// ── 移动端菜单 ──
.nav-menu-panel {
  right: 1rem;
  left: auto;
  min-width: 13rem;
  max-width: calc(100% - 2rem);
  max-height: calc(100dvh - var(--navbar-h) - 1.5rem);
  padding: 0.5rem;
  overflow-y: auto;
  overscroll-behavior: contain;

  @media (max-width: 640px) {
    right: 0.75rem;
    min-width: 12rem;
    max-width: calc(100% - 1.5rem);
  }
}

.nav-menu-panel__item {
  display: flex;
  flex-direction: column;
}

.nav-menu-panel__trigger,
.nav-menu-panel__link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  width: 100%;
  padding: 0.6rem 0.75rem;
  border: 0;
  border-radius: 0.5rem;
  font-size: 0.9375rem;
  font-weight: 700;
  color: light-dark(rgba(0, 0, 0, 0.75), rgba(255, 255, 255, 0.75));
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition:
    color 0.15s,
    background-color 0.15s;

  &:hover {
    color: var(--primary);
    background-color: light-dark(rgba(0, 0, 0, 0.06), rgba(255, 255, 255, 0.1));
  }

  &.is-active {
    color: var(--primary);
  }

  svg {
    flex-shrink: 0;
  }
}

.nav-menu-panel__arrow {
  color: var(--primary);
  transition: transform 0.25s ease;

  .nav-menu-panel__trigger[aria-expanded='true'] & {
    transform: rotate(180deg);
  }
}

.nav-menu-panel__submenu {
  block-size: 0;
  overflow: hidden;
  transition: block-size 0.3s ease;

  &.is-open {
    block-size: auto;
  }

  @supports not (interpolate-size: allow-keywords) {
    block-size: auto;
    max-block-size: 0;
    transition: max-block-size 0.3s ease;

    &.is-open {
      max-block-size: 24rem;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
}

.nav-menu-panel__child {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.5rem 0.75rem 0.5rem 1.5rem;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  font-weight: 500;
  color: light-dark(rgba(0, 0, 0, 0.6), rgba(255, 255, 255, 0.6));
  transition:
    color 0.15s,
    background-color 0.15s;

  &:hover {
    color: var(--primary);
    background-color: light-dark(rgba(0, 0, 0, 0.06), rgba(255, 255, 255, 0.1));
  }
}

// ── 过渡 ──
.mz-menu-enter-active,
.mz-menu-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.mz-menu-enter-from,
.mz-menu-leave-to {
  opacity: 0;
  transform: translateY(-0.5rem) scale(0.95);
}

@keyframes nav-fade-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

@media (max-width: 767.98px) {
  .navbar__bar {
    width: 100%;
    max-width: none;
    gap: 0.35rem;
    border-radius: 0 0 0.85rem 0.85rem;
    padding: 0 0.75rem;
  }

  .navbar__bar.is-scrolled {
    width: calc(100% - 1rem);
    border-radius: 0 0 0.85rem 0.85rem;
  }

  .navbar__brand {
    padding: 0 0.65rem;
  }
}

@media (max-width: 479.98px) {
  .navbar__bar {
    padding: 0 0.5rem;
  }

  .navbar__brand {
    padding: 0 0.45rem;
  }

  .navbar__tools {
    gap: 0.1rem;
  }
}
</style>
