<script setup lang="ts">
import cfg from 'blog.config'
import { computed } from 'vue'
import SvgIcon from '@/components/icons/SvgIcon.vue'
import { store } from '@/store/blogStore'

const props = defineProps<{
  /** 过滤后的文章总数 */
  total: number
  /** 每页文章数 */
  pageSize: number
}>()

type PageItem = number | 'ellipsis'

const pageCount = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const current = computed(() => Math.min(store.page, pageCount.value))
const show = computed(() => props.total > props.pageSize)

// 页码窗口:1、末页、当前页±1,间隔用省略号
const pages = computed<PageItem[]>(() => {
  const total = pageCount.value
  const cur = current.value
  if (total <= 7)
    return Array.from({ length: total }, (_, i) => i + 1)

  const set = new Set<number>([1, total, cur - 1, cur, cur + 1])
  const nums = [...set].filter(p => p >= 1 && p <= total).sort((a, b) => a - b)
  const out: PageItem[] = []
  let prev = 0
  for (const p of nums) {
    if (prev && p - prev > 1)
      out.push('ellipsis')
    out.push(p)
    prev = p
  }
  return out
})

function go(page: number) {
  store.page = Math.min(Math.max(1, page), pageCount.value)
}
</script>

<template>
  <div v-if="show" class="pagination">
    <button
      class="pagination__btn"
      type="button"
      :disabled="current <= 1"
      :aria-label="cfg.WebsiteSettings.text.previousPage"
      @click="go(current - 1)"
    >
      <SvgIcon name="k-arrow-left" :size="14" class="k-arrow k-arrow--left" />
      <span>{{ cfg.WebsiteSettings.text.previousPage }}</span>
    </button>

    <template v-for="(p, i) in pages" :key="i">
      <span v-if="typeof p === 'string'" class="pagination__ellipsis" aria-hidden="true">…</span>
      <button
        v-else
        class="pagination__num"
        :class="{ 'is-active': p === current }"
        type="button"
        :aria-current="p === current ? 'page' : undefined"
        @click="go(p)"
      >
        {{ p }}
      </button>
    </template>

    <button
      class="pagination__btn"
      type="button"
      :disabled="current >= pageCount"
      :aria-label="cfg.WebsiteSettings.text.nextPage"
      @click="go(current + 1)"
    >
      <span>{{ cfg.WebsiteSettings.text.nextPage }}</span>
      <SvgIcon name="k-arrow-right" :size="14" class="k-arrow k-arrow--right" />
    </button>
  </div>
</template>

<style lang="scss" scoped>
  .pagination {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    margin-top: 1.25rem;
  }

  .pagination__btn,
  .pagination__num {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    min-width: 2.35rem;
    height: 2.35rem;
    padding: 0 0.72rem;
    border: 1px solid var(--btn-border);
    border-radius: 999px;
    font-size: 0.84rem;
    font-weight: 600;
    color: var(--text-default);
    background-color: var(--btn-bg);
    box-shadow: var(--shadow-subtle);
    cursor: pointer;
    transition:
      color 0.22s ease,
      border-color 0.22s ease,
      background-color 0.22s ease,
      transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);

    @media (max-width: 640px) {
      min-width: 2.5rem;
      height: 2.5rem;
    }

    &:hover:not(:disabled) {
      color: var(--primary);
      border-color: var(--btn-border-hover);
      background-color: var(--background-card);
      transform: translateY(-1px);
    }

    &:active:not(:disabled) {
      transform: translateY(0) scale(0.98);
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.36;
    }
  }

  .pagination__num {
    padding: 0 0.55rem;
    font-family: 'JetBrains Mono', 'Cascadia Code', Consolas, monospace;

    &.is-active {
      color: var(--primary);
      border-color: var(--btn-active-border);
      background-color: var(--btn-active-bg);
    }
  }

  .pagination__ellipsis {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 1.5rem;
    color: var(--tips-default);
  }
</style>
