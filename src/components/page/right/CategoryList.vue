<script setup lang="ts">
import type { TaxonomyItem } from '@/types/post'
import cfg from 'blog.config'
import { onMounted } from 'vue'
import SvgIcon from '@/components/icons/SvgIcon.vue'
import {
  buildBlogListUrl,
  hydrateBlogStoreFromUrl,
  isBlogListPath,
  store,
  syncBlogUrlQuery,
} from '@/store/blogStore'

const props = defineProps<{
  /** 全站分类聚合 */
  categories: TaxonomyItem[]
  /** true = 详情页(点击跳转);false = 列表页(点击过滤) */
  isDetail: boolean
  /** 站点 base 前缀,如 '/astro' */
  base: string
}>()

onMounted(() => {
  if (!props.isDetail)
    hydrateBlogStoreFromUrl()
})

function onClick(name: string) {
  // 非列表页:跳转回博客列表页并携带 category 参数以保持激活态
  if (props.isDetail || !isBlogListPath(props.base)) {
    window.location.href = buildBlogListUrl(props.base, { category: name })
    return
  }
  // 列表页:切换 store.category(相同值取消)并同步 URL 参数
  store.category = store.category === name ? '' : name
  syncBlogUrlQuery()
}
</script>

<template>
  <section class="category-list" :aria-label="cfg.WebsiteSettings.text.categories">
    <h2 class="category-list__title">
      {{ cfg.WebsiteSettings.text.categories }}
    </h2>
    <div v-if="!categories.length" class="category-list__empty">
      {{ cfg.WebsiteSettings.text.emptyCategories }}
    </div>
    <div v-else class="category-list__items">
      <button
        v-for="cat in categories"
        :key="cat.name"
        class="category-list__item"
        :class="{ 'is-active': !isDetail && store.category === cat.name }"
        type="button"
        :aria-pressed="!isDetail ? store.category === cat.name : undefined"
        @click="onClick(cat.name)"
      >
        <span class="category-list__left">
          <SvgIcon
            name="k-arrow-right"
            :size="13"
            class="k-arrow k-arrow--right category-list__arrow"
          />
          <span class="category-list__name">{{ cat.name }}</span>
        </span>
        <span class="category-list__count">{{ cat.count }}</span>
      </button>
    </div>
  </section>
</template>

<style lang="scss" scoped>
  .category-list {
    display: flex;
    flex-flow: column nowrap;
    gap: 0.75rem;
    padding: 1rem;
    border-radius: var(--radius-large);
    color: var(--text-default);
    background-color: var(--background-card);
    box-shadow: var(--shadow-card);
  }

  .category-list__title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 700;
    line-height: 1.25;
    color: var(--text-default);

    &::before {
      content: '';
      flex-shrink: 0;
      width: 0.25rem;
      height: 1rem;
      border-radius: 999px;
      background-color: var(--primary);
    }
  }

  .category-list__items {
    display: flex;
    flex-flow: column nowrap;
    gap: 0.35rem;
  }

  .category-list__empty {
    font-size: 0.875rem;
    text-align: center;
    color: var(--tips-default);
  }

  .category-list__item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    min-height: 2.35rem;
    padding: 0.42rem 0.78rem;
    border: 1px solid transparent;
    border-radius: 0.7rem;
    font-size: 0.9rem;
    color: var(--text-default);
    background-color: transparent;
    cursor: pointer;
    transition:
      color 0.22s ease,
      border-color 0.22s ease,
      background-color 0.22s ease,
      transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);

    @media (max-width: 640px) {
      min-height: 2.5rem;
    }

    &:hover {
      color: var(--primary);
      border-color: var(--btn-border-hover);
      background-color: var(--btn-bg);
      transform: translateY(-1px);

      .category-list__arrow {
        opacity: 1;
      }
    }

    &:active {
      transform: translateY(0) scale(0.99);
    }

    &.is-active {
      color: var(--primary);
      border-color: var(--btn-active-border);
      background-color: var(--btn-active-bg);
      font-weight: 600;

      .category-list__arrow {
        opacity: 1;
      }
    }
  }

  .category-list__left {
    display: inline-flex;
    align-items: center;
    gap: 0.48rem;
    min-width: 0;
  }

  .category-list__arrow {
    opacity: 0.42;
    transition: opacity 0.22s ease;
  }

  .category-list__count {
    font-size: 0.74rem;
    opacity: 0.62;
  }
</style>
