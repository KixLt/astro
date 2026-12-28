<script setup lang="ts">
import cfg from 'blog.config'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AACanvas from '@/components/AACanvas/index.vue'
import SvgIcon from '@/components/icons/SvgIcon.vue'
import { bannerStore, hydrateBannerPrefs } from '@/store/bannerStore'

const props = withDefaults(defineProps<{
  /** 页面标题 */
  title: string
  /** 标题语义标签（文章详情页使用 'p'，保证每页仅有一个 <h1>） */
  headingTag?: 'h1' | 'p'
  /** 轮播背景图路径(public 根相对路径,如 '/full/6.webp';http 原样) */
  images: string[]
  /** 站点 base 前缀,如 '/astro' */
  base: string
}>(), {
  headingTag: 'h1',
})

const defaultShowBadApple = Boolean(cfg.PageDefaultSettings.banner?.showBadApple)
const mounted = ref(false)
const showBadApple = computed(() => (mounted.value ? bannerStore.mode === 'aa' : defaultShowBadApple))
const active = ref(0)
const bannerEl = ref<HTMLElement | null>(null)
const resolved = computed(() => props.images.map(resolve))

let timer: ReturnType<typeof setInterval> | null = null

function resolve(src: string) {
  return /^https?:/i.test(src) || src.startsWith('//') ? src : `${props.base}${src}`
}

function stopImageCarousel() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

function startImageCarousel() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    return
  // ~5s 切换
  if (resolved.value.length > 1 && !timer) {
    timer = setInterval(() => {
      if (!document.hidden)
        active.value = (active.value + 1) % resolved.value.length
    }, 5000)
  }
}

watch(() => bannerStore.mode, (mode) => {
  if (mode === 'image')
    startImageCarousel()
  else
    stopImageCarousel()
})

onMounted(() => {
  hydrateBannerPrefs()
  bannerStore.hasBanner = true
  mounted.value = true
  if (bannerStore.mode === 'image')
    startImageCarousel()
})

onBeforeUnmount(() => {
  bannerStore.hasBanner = false
  stopImageCarousel()
})
</script>

<template>
  <div
    ref="bannerEl"
    class="banner"
    :class="{ 'banner--empty': !showBadApple && !resolved.length }"
  >
    <!-- 渐变兜底层:图片加载前/缺省回退都可见 -->
    <div class="banner__gradient" aria-hidden="true"></div>

    <AACanvas v-if="showBadApple" :base="base" />

    <template v-else>
      <img
        v-for="(src, i) in resolved"
        :key="src"
        class="banner__slide"
        :class="{ 'is-active': i === active }"
        :src="src"
        alt=""
        decoding="async"
        :fetchpriority="i === 0 ? 'high' : 'low'"
        aria-hidden="true"
      />
    </template>

    <div class="banner__content">
      <component :is="headingTag" class="banner__title">
        {{ title }}
      </component>
    </div>
    <!-- Banner 底部水波纹(Mizuki 风格) -->
    <div id="header-waves" class="banner__waves" aria-hidden="true">
      <SvgIcon name="banner-waves" size="auto" class="banner__waves-svg" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
  .banner {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 60vh;
    min-height: 18rem;
    overflow: hidden;
    color: #fff;
    background-color: var(--background-default);

    // images 为空时的纯渐变回退
    &--empty {
      background-image: linear-gradient(
        to left,
        #12c2e9,
        #c471ed,
        #f64f59
      );
    }

    // 响应式 Banner 高度：移动端紧凑呈现，确保首屏可见主体内容
    @media (max-width: 767px) {
      height: clamp(13.5rem, 34svh, 19rem);
      min-height: 13.5rem;
    }

    @media (min-width: 768px) and (max-width: 1279px) {
      height: clamp(22rem, 52vh, 32rem);
    }

    @media (min-width: 1280px) {
      height: 65vh;
    }
  }

  .banner__gradient {
    position: absolute;
    inset: 0;
    background-image: linear-gradient(
      to left,
      #12c2e9,
      #c471ed,
      #f64f59
    );
  }

  .banner__slide {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center;
    opacity: 0;
    transition: opacity 1.5s ease;

    &.is-active {
      opacity: 1;
    }

    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  }

  .banner__content {
    position: relative;
    z-index: 2;
    padding: 1rem 2rem;
    text-align: center;

    @media (max-width: 767px) {
      padding: calc(var(--navbar-h) * 0.45) 1.25rem 1.25rem;
    }
  }

  .banner__title {
    font-size: clamp(1.5rem, 5vw, 2.25rem);
    font-weight: 700;
    letter-spacing: 0.05em;
    text-shadow: 0 2px 12px rgba(0, 0, 0, 0.75), 0 0 24px rgba(0, 0, 0, 0.55);
  }

  .banner__waves {
    position: absolute;
    bottom: -1px;
    left: 0;
    z-index: 1;
    width: 100%;
    height: 3.25rem;
    min-height: 2.75rem;
    max-height: 3.75rem;
    overflow: visible;
    pointer-events: none;
    isolation: isolate;

    @media (min-width: 768px) {
      height: 15vh;
      min-height: 50px;
      max-height: 150px;
    }
  }

  .banner__waves-svg {
    display: block;
    width: 100%;
    height: 100%;
    transform: translateZ(0);
    backface-visibility: hidden;

    :deep(.banner__waves-parallax use) {
      transform: translateZ(0);
      backface-visibility: hidden;
      will-change: transform;
      fill: var(--background-default);

      @media (prefers-reduced-motion: no-preference) {
        animation: banner-wave-move 25s cubic-bezier(0.5, 0.5, 0.45, 0.5) infinite;
      }
    }

    :deep(.banner__waves-layer:nth-child(1)) {
      animation-duration: 7s;
      animation-delay: -2s;
      opacity: 0.25;
    }

    :deep(.banner__waves-layer:nth-child(2)) {
      animation-duration: 10s;
      animation-delay: -3s;
      opacity: 0.5;
    }

    :deep(.banner__waves-layer:nth-child(3)) {
      animation-duration: 13s;
      animation-delay: -4s;
      opacity: 0.75;
    }

    :deep(.banner__waves-layer:nth-child(4)) {
      animation-duration: 20s;
      animation-delay: -5s;
      opacity: 1;
    }
  }

  @keyframes banner-wave-move {
    0% {
      transform: translate3d(-90px, 0, 0);
    }

    100% {
      transform: translate3d(85px, 0, 0);
    }
  }

  @keyframes banner-bounce {
    0%,
    100% {
      transform: translateX(-50%) translateY(0);
    }

    50% {
      transform: translateX(-50%) translateY(0.5rem);
    }
  }
</style>
