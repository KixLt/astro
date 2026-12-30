import type { CollectionEntry } from 'astro:content'
import type { PostMeta, TaxonomyItem, YearPostGroup } from '@/types/post'
import { getCollection } from 'astro:content'
import { getCoverImage } from '@/utils/cover'

const BLOG_CONTENT_PREFIX = 'src/content/blog/'

/**
 * 解析文章分类：
 * - 若文章位于 src/content/blog/<文件夹>/<文章>.{md,mdx}（仅一级目录，不递归），
 *   自动以该文件夹名作为分类，确保同一文件夹下文章归入同一分类；
 * - 若位于 blog 根目录，则沿用 frontmatter 中的 category。
 */
export function getPostCategory(entry: CollectionEntry<'blog'>): string | undefined {
  if (entry.filePath) {
    const normalized = entry.filePath.replace(/\\/g, '/')
    const idx = normalized.indexOf(BLOG_CONTENT_PREFIX)
    if (idx !== -1) {
      const rel = normalized.slice(idx + BLOG_CONTENT_PREFIX.length)
      const parts = rel.split('/').filter(Boolean)
      if (parts.length === 2)
        return parts[0]
    }
  }

  const idParts = entry.id.split('/').filter(Boolean)
  if (idParts.length === 2)
    return idParts[0]

  return entry.data.category
}

/** 将 Content Collection 条目转换为可序列化的 PostMeta */
export function toPostMeta(entry: CollectionEntry<'blog'>): PostMeta {
  const chars = (entry.body ?? '').replace(/\s+/g, '').length
  return {
    slug: entry.id,
    title: entry.data.title,
    description: entry.data.description,
    date: entry.data.pubDate.toISOString(),
    updatedDate: entry.data.updatedDate?.toISOString(),
    tags: entry.data.tags,
    category: getPostCategory(entry),
    cover: getCoverImage(entry),
    minutes: Math.max(1, Math.ceil(chars / 400)),
    words: chars,
  }
}

/** 获取按发布时间降序排列的原始文章集合 */
export async function getSortedBlogEntries(): Promise<CollectionEntry<'blog'>[]> {
  const entries = await getCollection('blog')
  return entries.sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime())
}

/** 获取按发布时间降序排列的文章元信息列表 */
export async function getSortedPosts(): Promise<PostMeta[]> {
  const entries = await getSortedBlogEntries()
  return entries.map(toPostMeta)
}

/** 统计全站标签与分类及各自文章数(按名称升序) */
export function getTaxonomyCounts(
  items: Iterable<Pick<PostMeta, 'tags' | 'category'>>,
): { tags: TaxonomyItem[], categories: TaxonomyItem[] } {
  const tagCounts = new Map<string, number>()
  const categoryCounts = new Map<string, number>()

  for (const item of items) {
    for (const tag of item.tags)
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1)

    if (item.category)
      categoryCounts.set(item.category, (categoryCounts.get(item.category) ?? 0) + 1)
  }

  const tags = [...tagCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name))

  const categories = [...categoryCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name))

  return { tags, categories }
}

/** 将文章列表按发布年份降序聚合 */
export function groupPostsByYear(posts: PostMeta[]): YearPostGroup[] {
  const groupMap = new Map<number, PostMeta[]>()
  for (const post of posts) {
    const year = new Date(post.date).getFullYear()
    const list = groupMap.get(year) ?? []
    list.push(post)
    groupMap.set(year, list)
  }

  return [...groupMap.entries()]
    .map(([year, yearPosts]) => ({ year, posts: yearPosts }))
    .sort((a, b) => b.year - a.year)
}
