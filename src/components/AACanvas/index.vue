<script setup lang="ts">
import type { RenderStatus } from '@/utils/AArender'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  bannerStore,
  registerBannerRenderer,
  unregisterBannerRenderer,
} from '@/store/bannerStore'
import { BadAppleRenderer } from '@/utils/AArender'

const props = withDefaults(defineProps<{
  /** 站点 base 前缀，如 '/astro' */
  base?: string
  /** 帧率覆盖 */
  fps?: number
  /** 行数覆盖 */
  rows?: number
}>(), {
  base: '',
})

const rootRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const status = ref<RenderStatus>('loading')

let renderer: BadAppleRenderer | null = null
let visibilityObserver: IntersectionObserver | null = null
let pausedByVisibility = false
let inViewport = true

function syncPlaybackForVisibility() {
  if (!renderer)
    return
  // 页面切到后台始终暂停；静音状态下滚出视口自动暂停省电，开启声音时允许滚读继续收听
  const shouldPause = document.hidden || (!inViewport && bannerStore.muted)
  if (shouldPause) {
    if (bannerStore.playing && !pausedByVisibility) {
      renderer.pause()
      pausedByVisibility = true
    }
  }
  else if (pausedByVisibility) {
    pausedByVisibility = false
    if (bannerStore.playing)
      renderer.play()
  }
}

function onVisibilityChange() {
  syncPlaybackForVisibility()
}

onMounted(() => {
  const el = canvasRef.value
  if (!el)
    return

  renderer = new BadAppleRenderer(el, {
    base: props.base,
    fps: props.fps,
    rows: props.rows,
    lang: bannerStore.lang,
    onStatusChange: (next) => {
      status.value = next
      bannerStore.status = next
    },
  })

  registerBannerRenderer(renderer)
  // 暴露调试句柄，方便在控制台跳帧检查
  ;(window as Window & { __badApple?: BadAppleRenderer }).__badApple = renderer
  void renderer.init()

  if (rootRef.value && 'IntersectionObserver' in window) {
    visibilityObserver = new IntersectionObserver(([entry]) => {
      inViewport = entry.isIntersecting
      syncPlaybackForVisibility()
    }, { threshold: 0.01 })
    visibilityObserver.observe(rootRef.value)
  }
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
  visibilityObserver?.disconnect()
  visibilityObserver = null
  const win = window as Window & { __badApple?: BadAppleRenderer }
  if (win.__badApple === renderer)
    delete win.__badApple
  if (renderer)
    unregisterBannerRenderer(renderer)
  renderer?.destroy()
  renderer = null
})
</script>

<template>
  <div ref="rootRef" class="aa-canvas" :class="`aa-canvas--${status}`">
    <canvas
      id="canvas"
      ref="canvasRef"
      class="aa-canvas__stage"
      aria-label="Bad Apple 歌词字符画动画"
    ></canvas>
  </div>
</template>

<style lang="scss" scoped>
.aa-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: #090b10;

  // 顶部柔和暗角，避免全白帧时透明导航栏文字与高亮字符融为一体
  &::after {
    content: '';
    position: absolute;
    inset: 0 0 auto 0;
    height: 6rem;
    pointer-events: none;
    background: linear-gradient(to bottom, rgba(9, 11, 16, 0.65) 0%, rgba(9, 11, 16, 0) 100%);
  }

  &--loading {
    opacity: 0;
  }

  &--ready {
    opacity: 1;
    transition: opacity 0.4s ease;
  }

  &--error {
    display: none;
  }
}

.aa-canvas__stage {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
