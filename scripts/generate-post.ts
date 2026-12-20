import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { argv, cwd } from 'node:process'

const [, , rawName] = argv

if (!rawName) {
  throw new Error('Usage: pnpm post <filename>')
}

const hasExt = /\.mdx?$/i.test(rawName)
const fileName = hasExt ? rawName : `${rawName}.mdx`
const title = path.basename(fileName, path.extname(fileName))

const root = cwd()
const blogDir = path.join(root, 'src', 'content', 'blog')
const filePath = path.join(blogDir, fileName)

const content = `---
title: ${title}
description: ""
pubDate: ${new Date().toISOString().slice(0, 10)}
tags: []
---

`

await mkdir(blogDir, { recursive: true })

await writeFile(filePath, content, {
  encoding: 'utf8',
  flag: 'wx',
})

console.log(`Created: ${path.relative(root, filePath)}`)
