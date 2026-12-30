import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import { defineCollection } from 'astro:content'

const blog = defineCollection({
  // 扫描根目录及一级子目录中的 md/mdx（不递归扫描更深层级）；子目录名自动作为分类名
  loader: glob({ pattern: ['*.{md,mdx}', '*/*.{md,mdx}'], base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    category: z.string().optional(),
    cover: z.string().optional(),
  }),
})

const about = defineCollection({
  loader: glob({ pattern: 'about.md', base: './src/content' }),
  schema: z.object({
    title: z.string(),
  }),
})

export const collections = { blog, about }
