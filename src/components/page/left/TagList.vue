<script setup lang="ts">
import type { TaxonomyItem } from '@/types/post'
import cfg from 'blog.config'
import { onMounted } from 'vue'
import {
  buildBlogListUrl,
  hydrateBlogStoreFromUrl,
  isBlogListPath,
  store,
  syncBlogUrlQuery,
} from '@/store/blogStore'

const props = withDefaults(defineProps<{
  /** 全站 tag 聚合 */
  tags: TaxonomyItem[]
  /** true = 详情页(点击跳转回列表页并选中);false = 列表页(切换过滤) */
  isDetail?: boolean
  /** 站点 base 前缀,如 '/astro' */
  base: string
}>(), {
  isDetail: false,
})

onMounted(() => {
  if (!props.isDetail)
    hydrateBlogStoreFromUrl()
})

function toggle(name: string) {
  if (props.isDetail || !isBlogListPath(props.base)) {
    window.location.href = buildBlogListUrl(props.base, { tag: name })
    return
  }
  store.tag = store.tag === name ? '' : name
  syncBlogUrlQuery()
}
</script>

<template>
  <section class="tag-list" :aria-label="cfg.WebsiteSettings.text.tags">
    <h2 class="tag-list__title">
      {{ cfg.WebsiteSettings.text.tags }}
    </h2>
    <div v-if="!tags.length" class="tag-list__empty">
      {{ cfg.WebsiteSettings.text.emptyTags }}
    </div>
    <div v-else class="tag-list__items">
      <button
        v-for="tag in tags"
        :key="tag.name"
        class="tag-list__item"
        :class="{ 'is-active': !isDetail && store.tag === tag.name }"
        type="button"
        :aria-pressed="!isDetail ? store.tag === tag.name : undefined"
        @click="toggle(tag.name)"
      >
        <span class="tag-list__dot" aria-hidden="true"></span>
        <span class="tag-list__name">{{ tag.name }}</span>
        <span class="tag-list__count">{{ tag.count }}</span>
      </button>
    </div>
  </section>
</template>

<style lang="scss" scoped>
  .tag-list {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    padding: 1.05rem 1rem;
    border-radius: var(--radius-large);
    color: var(--text-default);
    background-color: var(--background-card);
    box-shadow: var(--shadow-card);
  }

  .tag-list__title {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    gap: 0.42rem;
    margin: 0;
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

  .tag-list__items {
    display: flex;
    flex-wrap: wrap;
    flex-wrap: balance;
    align-content: flex-start;
    gap: 0.38rem;
  }

  .tag-list__empty {
    width: 100%;
    font-size: 0.8125rem;
    text-align: center;
    color: var(--tips-default);
  }

  .tag-list__item {
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
    min-height: 1.65rem;
    padding: 0.2rem 0.6rem;
    border: 0;
    border-radius: 999px;
    font-size: 0.74rem;
    font-weight: 500;
    color: var(--text-default);
    background-color: var(--btn-bg);
    cursor: pointer;
    transition:
      color 0.22s ease,
      background-color 0.22s ease,
      transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);

    @media (max-width: 640px) {
      min-height: 2rem;
      padding: 0.3rem 0.72rem;
    }

    &:hover {
      color: var(--primary);
      background-color: var(--btn-hover-bg);
      transform: translateY(-1px);
    }

    &:active {
      transform: translateY(0) scale(0.985);
    }

    &.is-active {
      color: var(--primary);
      background-color: var(--btn-active-bg);
      font-weight: 600;

      .tag-list__dot {
        width: 5px;
        height: 5px;
        opacity: 1;
      }

      .tag-list__count {
        opacity: 0.9;
      }
    }
  }

  .tag-list__dot {
    width: 0;
    height: 0;
    border-radius: 50%;
    background-color: currentColor;
    opacity: 0;
    transition:
      width 0.2s ease,
      height 0.2s ease,
      opacity 0.2s ease;
  }

  .tag-list__count {
    font-size: 0.65rem;
    opacity: 0.56;
  }
</style>
