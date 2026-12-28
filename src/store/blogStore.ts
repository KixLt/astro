import { reactive } from 'vue'

/**
 * 共享状态:由 SearchBox / TagList / CategoryList / BlogList 同页共享。
 * reactive 在无 Vue 组件上下文时仍可安全导出,供组件的 setup 使用。
 */
export const store = reactive({
  search: '',
  tag: '',
  category: '',
  page: 1,
})

let hydratedFromUrl = false
let popstateBound = false

/** 判断当前路径是否正处于博客列表页 */
export function isBlogListPath(base: string): boolean {
  if (typeof window === 'undefined')
    return false
  const normalizedBase = base.replace(/\/+$/, '')
  const current = window.location.pathname.replace(/\/+$/, '')
  return current === `${normalizedBase}/blog`
}

/** 生成带过滤参数的博客列表页链接 */
export function buildBlogListUrl(
  base: string,
  filter: { q?: string, tag?: string, category?: string } = {},
): string {
  const normalizedBase = base.replace(/\/+$/, '')
  const params = new URLSearchParams()
  if (filter.q)
    params.set('q', filter.q)
  if (filter.tag)
    params.set('tag', filter.tag)
  if (filter.category)
    params.set('category', filter.category)
  const qs = params.toString()
  return `${normalizedBase}/blog${qs ? `?${qs}` : ''}`
}

/** 从当前 URL query (?q= / ?tag= / ?category=) 同步状态 */
function applyUrlParamsToStore() {
  if (typeof window === 'undefined')
    return
  const params = new URLSearchParams(window.location.search)
  store.search = params.get('q') ?? ''
  store.tag = params.get('tag') ?? ''
  store.category = params.get('category') ?? ''
}

/**
 * 客户端首次挂载时从 URL 参数恢复筛选状态（幂等，多岛屿调用不重复覆盖交互），
 * 并监听浏览器前进/后退事件保持选中态同步。
 */
export function hydrateBlogStoreFromUrl() {
  if (typeof window === 'undefined')
    return
  if (!hydratedFromUrl) {
    hydratedFromUrl = true
    applyUrlParamsToStore()
  }
  if (!popstateBound) {
    popstateBound = true
    window.addEventListener('popstate', applyUrlParamsToStore)
  }
}

/** 将当前筛选条件同步写回地址栏 query，保持刷新与高亮态一致 */
export function syncBlogUrlQuery() {
  if (typeof window === 'undefined')
    return
  const url = new URL(window.location.href)
  if (store.search.trim())
    url.searchParams.set('q', store.search.trim())
  else
    url.searchParams.delete('q')

  if (store.tag)
    url.searchParams.set('tag', store.tag)
  else
    url.searchParams.delete('tag')

  if (store.category)
    url.searchParams.set('category', store.category)
  else
    url.searchParams.delete('category')

  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
}
