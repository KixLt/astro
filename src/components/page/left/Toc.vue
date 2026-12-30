<script setup lang="ts">
import type { Heading } from '@/types/post'
import cfg from 'blog.config'
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps<{
  /** 文章章节列表(详情页);为空时整个组件隐藏 */
  headings: Heading[]
}>()

const active = ref('')

let observer: IntersectionObserver | null = null
const intersecting = new Set<string>()

function updateActive() {
  const order = props.headings.map(h => h.slug)
  active.value = order.find(slug => intersecting.has(slug)) ?? ''
}

// 点击章节 → 平滑滚动(补偿吸顶 nav 高度); 若正处于 SSE 流式渲染中则先补齐全文
function jump(slug: string) {
  let el = document.getElementById(slug)
  if (!el) {
    window.dispatchEvent(new CustomEvent('blog-sse:flush'))
    el = document.getElementById(slug)
  }
  if (!el)
    return
  const top = el.getBoundingClientRect().top + window.scrollY - 96
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
  active.value = slug
}

function observeHeadings() {
  if (!observer)
    return
  observer.disconnect()
  intersecting.clear()
  for (const h of props.headings) {
    const el = document.getElementById(h.slug)
    if (el)
      observer.observe(el)
  }
}

onMounted(() => {
  if (!props.headings.length)
    return
  // 高亮"当前章节":只关注视口顶部下方一块带状区域(避开吸顶 nav)
  observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting)
        intersecting.add(entry.target.id)
      else
        intersecting.delete(entry.target.id)
    }
    updateActive()
  }, { rootMargin: '-80px 0px -70% 0px' })
  observeHeadings()
  window.addEventListener('blog-sse:heading', observeHeadings)
  window.addEventListener('blog-sse:done', observeHeadings)
})

onBeforeUnmount(() => {
  window.removeEventListener('blog-sse:heading', observeHeadings)
  window.removeEventListener('blog-sse:done', observeHeadings)
  observer?.disconnect()
})
</script>

<template>
  <nav v-if="headings.length" class="toc" :aria-label="cfg.WebsiteSettings.text.toc">
    <div class="toc__title">
      {{ cfg.WebsiteSettings.text.toc }}
    </div>
    <ul class="toc__list">
      <li
        v-for="h in headings"
        :key="h.slug"
        class="toc__item"
        :style="{ paddingLeft: `${Math.max(0, h.depth - 2) * 0.55}rem` }"
      >
        <a
          class="toc__link"
          :class="{ 'is-active': active === h.slug }"
          :href="`#${h.slug}`"
          @click.prevent="jump(h.slug)"
        >{{ h.text }}</a>
      </li>
    </ul>
  </nav>
</template>

<style lang="scss" scoped>
  .toc {
    display: flex;
    flex-direction: column;
    padding: 1.05rem 1rem;
    border-radius: var(--radius-large);
    color: var(--text-default);
    background-color: var(--background-card);
    box-shadow: var(--shadow-card);
  }

  .toc__title {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    gap: 0.42rem;
    margin-bottom: 0.55rem;
    font-size: 0.84rem;
    font-weight: 700;
    line-height: 1.25;
    color: var(--text-default);

    &::before {
      content: '';
      flex-shrink: 0;
      width: 0.2rem;
      height: 0.85rem;
      border-radius: 999px;
      background-color: var(--primary);
    }
  }

  .toc__list {
    display: flex;
    flex-flow: column nowrap;
    gap: 0.22rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .toc__item {
    line-height: 1.4;
  }

  .toc__link {
    display: block;
    padding: 0.24rem 0.5rem;
    border-radius: 0.45rem;
    font-size: 0.78rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    transition:
      color 0.2s,
      background-color 0.2s;

    @media (max-width: 767px) {
      padding: 0.4rem 0.5rem;
      white-space: normal;
    }

    &:hover {
      color: var(--primary);
      background-color: var(--btn-hover-bg);
    }

    &.is-active {
      color: var(--primary);
      background-color: var(--btn-active-bg);
      font-weight: 600;
    }
  }
</style>
