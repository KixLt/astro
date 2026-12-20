import type { BadAppleRenderer, LyricLang, RenderStatus } from '@/utils/AArender'
import cfg from 'blog.config'
import { reactive } from 'vue'

export type BannerMode = 'aa' | 'image'
export type BannerRenderStatus = 'idle' | RenderStatus

const STORAGE_MODE_KEY = 'banner-mode'
const STORAGE_LANG_KEY = 'aa-lang'

const defaultMode: BannerMode = cfg.PageDefaultSettings.banner?.showBadApple ? 'aa' : 'image'

/**
 * Banner 与字符动画共享状态：供 Navbar 显示设置面板、Banner 轮播、AACanvas 跨岛屿共享。
 */
export const bannerStore = reactive<{
  /** 当前页面是否包含 Banner（如 404 页会隐藏 Banner） */
  hasBanner: boolean
  /** 顶部背景模式：'aa' 为字符动画，'image' 为背景图轮播 */
  mode: BannerMode
  /** 字符动画加载状态 */
  status: BannerRenderStatus
  /** 是否处于播放状态 */
  playing: boolean
  /** 是否静音 */
  muted: boolean
  /** 字符画歌词语言 */
  lang: LyricLang
}>({
  hasBanner: false,
  mode: defaultMode,
  status: 'idle',
  playing: true,
  muted: true,
  lang: 'jp',
})

// 渲染器实例含 Canvas/Audio/RAF，保持原始引用避免被 Vue Proxy 包装
let activeRenderer: BadAppleRenderer | null = null
let hydrated = false

export function hydrateBannerPrefs(): void {
  if (hydrated || typeof window === 'undefined')
    return
  hydrated = true

  const savedMode = localStorage.getItem(STORAGE_MODE_KEY)
  if (savedMode === 'aa' || savedMode === 'image')
    bannerStore.mode = savedMode

  const savedLang = localStorage.getItem(STORAGE_LANG_KEY)
  if (savedLang === 'jp' || savedLang === 'en')
    bannerStore.lang = savedLang
}

export function setBannerMode(mode: BannerMode): void {
  if (bannerStore.mode === mode)
    return
  bannerStore.mode = mode
  if (typeof window !== 'undefined')
    localStorage.setItem(STORAGE_MODE_KEY, mode)
}

export function registerBannerRenderer(renderer: BadAppleRenderer): void {
  activeRenderer = renderer
  bannerStore.playing = true
  bannerStore.muted = true
  bannerStore.status = 'loading'
}

export function unregisterBannerRenderer(renderer: BadAppleRenderer): void {
  if (activeRenderer !== renderer)
    return
  activeRenderer = null
  bannerStore.status = 'idle'
  bannerStore.playing = false
  bannerStore.muted = true
}

export function toggleBannerPlay(): void {
  if (!activeRenderer || bannerStore.status !== 'ready')
    return
  bannerStore.playing = activeRenderer.togglePlay()
}

export async function toggleBannerMute(): Promise<void> {
  if (!activeRenderer || bannerStore.status !== 'ready')
    return
  bannerStore.muted = await activeRenderer.toggleMute()
}

export function setBannerLang(lang: LyricLang): void {
  if (bannerStore.lang === lang)
    return
  bannerStore.lang = lang
  if (typeof window !== 'undefined')
    localStorage.setItem(STORAGE_LANG_KEY, lang)
  activeRenderer?.setLang(lang)
}

export function toggleBannerLang(): void {
  setBannerLang(bannerStore.lang === 'jp' ? 'en' : 'jp')
}
