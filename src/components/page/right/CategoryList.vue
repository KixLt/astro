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
            :size="11"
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
    gap: 0.6rem;
    padding: 1.05rem 1rem;
    border-radius: var(--radius-large);
    color: var(--text-default);
    background-color: var(--background-card);
    box-shadow: var(--shadow-card);
  }

  .category-list__title {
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

  .category-list__items {
    display: flex;
    flex-flow: column nowrap;
    gap: 0.28rem;
  }

  .category-list__empty {
    font-size: 0.8125rem;
    text-align: center;
    color: var(--tips-default);
  }

  .category-list__item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    min-height: 1.95rem;
    padding: 0.3rem 0.65rem;
    border: 0;
    border-radius: 0.55rem;
    font-size: 0.8125rem;
    color: var(--text-default);
    background-color: transparent;
    cursor: pointer;
    transition:
      color 0.22s ease,
      background-color 0.22s ease,
      transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);

    @media (max-width: 640px) {
      min-height: 2.25rem;
    }

    &:hover {
      color: var(--primary);
      background-color: var(--btn-hover-bg);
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
    gap: 0.38rem;
    min-width: 0;
  }

  .category-list__arrow {
    opacity: 0.42;
    transition: opacity 0.22s ease;
  }

  .category-list__count {
    font-size: 0.68rem;
    opacity: 0.62;
  }
</style>
