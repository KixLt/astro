---
title: 用 Astro 构建高性能静态博客
description: 为什么选择 Astro 7 + Vue 3 岛屿架构,以及三栏布局、内容集合与主题系统的最佳实践。
pubDate: 2025-11-08
tags: [astro, 博客, 静态站点]
category: 工程化
cover: /full/13.jpg
---

## 为什么是 Astro

博客这类以内容为主的站点,99% 的页面都是静态的。Astro 的核心理念"默认零 JS"天然契合这个场景:页面在构建期生成纯 HTML,只有需要交互的部分才以"岛屿"形式加载脚本。

## 岛屿架构与 Vue 3

本项目采用 Astro 7 + Vue 3.5 的组合:布局与页面骨架全部用 Astro 组件,搜索过滤、主题切换、分页等交互用 Vue 组件承载,通过 `client:load` 挂载。三栏布局中,只有中间的文章列表需要响应式过滤,左右两侧的聚合列表也只是展示数据——这种按需水合的方式,让首屏几乎不带任何框架代码。

## 内容集合与数据层

内容集合(Content Collections)提供了类型安全的 frontmatter 校验。`glob` loader 配合 zod schema,写文章时字段缺失或类型错误会在构建期直接暴露,而不是等到运行时。

```ts
const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    tags: z.array(z.string()).default([]),
  }),
})
```

## 主题系统的取舍

深色模式采用 `light-dark()` 函数配合 `color-scheme`,四组 CSS 变量覆盖背景、文字与强调色,三态主题(自动/亮/暗)由页面外壳统一注入,组件零感知。这套方案的代价是浏览器兼容性,但对于现代浏览器而言,收益远大于成本。

静态站点不是技术的倒退,而是对"什么该在客户端做、什么不该做"更清醒的认识。
