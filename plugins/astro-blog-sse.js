import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  extractPostContentHtml,
  formatSseFrame,
  htmlToSseFrames,
  serializeSseStream,
} from './sse-protocol.js'

const DEFAULT_ENDPOINT = '/__sse/blog'

/**
 * 规范化 base 路径（无尾斜杠，根路径返回空串）
 * @param {string} [base]
 */
function normalizeBase(base = '') {
  if (!base || base === '/')
    return ''
  return `/${base.replace(/^\/+|\/+$/g, '')}`
}

/**
 * 校验 slug 防止路径穿越
 * @param {string} rawSlug
 */
function sanitizeSlug(rawSlug) {
  const cleaned = rawSlug.trim().replace(/^\/+|\/+$/g, '')
  if (!cleaned || cleaned.includes('..') || cleaned.includes('\\') || cleaned.includes('\0'))
    return null
  return cleaned
}

/**
 * 递归扫描目录下全部 index.html 文件
 * @param {string} rootDir
 * @param {string} [currentDir]
 */
function collectPostHtmlFiles(rootDir, currentDir = rootDir) {
  /** @type {string[]} */
  const results = []
  if (!fs.existsSync(currentDir))
    return results

  const entries = fs.readdirSync(currentDir, { withFileTypes: true })
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name)
    if (entry.isDirectory()) {
      results.push(...collectPostHtmlFiles(rootDir, fullPath))
    }
    else if (entry.isFile() && entry.name === 'index.html' && currentDir !== rootDir) {
      results.push(fullPath)
    }
  }
  return results
}

/**
 * 以真实 HTTP text/event-stream 协议逐帧推送 SSE 事件，自动合并非文本结构帧，
 * 并在客户端断开连接时立即清理定时器防止泄漏。
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {string[]} rawFrames 已格式化的 SSE 帧字符串数组（含 \n\n）
 * @param {number} intervalMs
 */
function streamRawSseFrames(req, res, rawFrames, intervalMs) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  })

  // 发送 SSE 注释保活握手，确保浏览器 EventSource 立即触发 open
  res.write(': blog-sse-stream-ready\n\n')

  let index = 0
  let closed = false
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null

  const cleanup = () => {
    closed = true
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
  }

  req.on('close', cleanup)
  res.on('close', cleanup)

  const pump = () => {
    if (closed)
      return

    // 将连续的 open/close/meta 结构帧与下一条可见内容帧一并写出，避免空转延迟
    let emittedVisible = false
    while (index < rawFrames.length && !emittedVisible) {
      const frame = rawFrames[index++]
      res.write(frame)
      if (frame.includes('event: text\n') || frame.includes('event: void\n') || frame.includes('event: done\n'))
        emittedVisible = true
    }

    if (index >= rawFrames.length) {
      cleanup()
      res.end()
      return
    }

    timer = setTimeout(pump, intervalMs)
  }

  pump()
}

/**
 * 从请求 URL 匹配本地 SSE 端点，提取校验后的 slug 与 scope（blog | page）
 * @param {string | undefined} reqUrl
 * @param {string} base
 * @param {string} endpoint
 */
function matchSseRequest(reqUrl, base, endpoint) {
  if (!reqUrl)
    return null

  const parsed = new URL(reqUrl, 'http://localhost')
  const withBase = `${base}${endpoint}`
  if (parsed.pathname !== withBase && parsed.pathname !== endpoint)
    return null

  const slug = sanitizeSlug(parsed.searchParams.get('slug') ?? '')
  const scope = parsed.searchParams.get('scope') === 'page' ? 'page' : 'blog'
  return { slug, scope }
}

/**
 * 本地博客 SSE 流式渲染插件（Astro Integration + 内置 Vite 中间件，零第三方依赖）
 * - dev 模式：通过 Vite configureServer 暴露真实 HTTP text/event-stream 接口
 * - preview 模式：通过 Vite configurePreviewServer 逐帧流式推送构建产物
 * - build 模式：在 astro:build:done 自动为每篇博客生成静态 .sse 流文件，支持 GitHub Pages 静态回退
 *
 * @param {{
 *   endpoint?: string
 *   chunkSize?: number
 *   codeChunkSize?: number
 *   intervalMs?: number
 *   maxDurationMs?: number
 * }} [options]
 * @returns {import('astro').AstroIntegration} Astro SSE 流式渲染集成实例
 */
export default function astroBlogSSE(options = {}) {
  const endpoint = options.endpoint ?? DEFAULT_ENDPOINT
  const chunkSize = options.chunkSize ?? 4
  const codeChunkSize = options.codeChunkSize ?? 18
  const intervalMs = options.intervalMs ?? 14
  const maxDurationMs = options.maxDurationMs ?? 4800

  let base = ''
  let outDirPath = ''

  /**
   * 构造嵌入 Astro Vite 管线的中间件插件
   * @returns {import('vite').Plugin} Vite 本地 SSE 中间件插件
   */
  const createVitePlugin = () => ({
    name: 'astro-blog:sse',

    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const matched = matchSseRequest(req.url, base, endpoint)
        if (!matched) {
          next()
          return
        }

        if (!matched.slug) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' })
          res.end(JSON.stringify({ error: 'Invalid or missing slug parameter' }))
          return
        }

        try {
          const host = req.headers.host || 'localhost:4321'
          const encodedSlug = matched.slug.split('/').map(encodeURIComponent).join('/')
          const pageUrl = matched.scope === 'page'
            ? `http://${host}${base}/${encodedSlug}/`
            : `http://${host}${base}/blog/${encodedSlug}/`
          const pageRes = await fetch(pageUrl, {
            headers: {
              'x-blog-sse-source': '1',
              'accept': 'text/html',
            },
          })

          if (!pageRes.ok) {
            res.writeHead(pageRes.status, { 'Content-Type': 'application/json; charset=utf-8' })
            res.end(JSON.stringify({ error: `Post not found: ${matched.slug}` }))
            return
          }

          const pageHtml = await pageRes.text()
          const contentHtml = extractPostContentHtml(pageHtml)
          if (contentHtml === null) {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' })
            res.end(JSON.stringify({ error: 'Post content container not found' }))
            return
          }

          const frames = htmlToSseFrames(contentHtml, {
            slug: matched.slug,
            chunkSize,
            codeChunkSize,
            intervalMs,
            maxDurationMs,
          })
          const rawFrames = frames.map(formatSseFrame)
          streamRawSseFrames(req, res, rawFrames, intervalMs)
        }
        catch (err) {
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' })
            res.end(JSON.stringify({
              error: err instanceof Error ? err.message : 'Failed to stream blog SSE',
            }))
          }
          else {
            res.end()
          }
        }
      })
    },

    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const matched = matchSseRequest(req.url, base, endpoint)
        if (!matched) {
          next()
          return
        }

        if (!matched.slug) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' })
          res.end(JSON.stringify({ error: 'Invalid or missing slug parameter' }))
          return
        }

        const distDir = outDirPath || path.resolve(server.config.root, server.config.build.outDir || 'dist')
        const sseFilePath = path.join(distDir, '__sse', matched.scope, `${matched.slug}.sse`)

        let rawStreamText = ''
        if (fs.existsSync(sseFilePath)) {
          rawStreamText = fs.readFileSync(sseFilePath, 'utf8')
        }
        else {
          const fallbackHtmlPath = matched.scope === 'page'
            ? path.join(distDir, matched.slug, 'index.html')
            : path.join(distDir, 'blog', matched.slug, 'index.html')
          if (!fs.existsSync(fallbackHtmlPath)) {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' })
            res.end(JSON.stringify({ error: `Static SSE not found: ${matched.slug}` }))
            return
          }
          const contentHtml = extractPostContentHtml(fs.readFileSync(fallbackHtmlPath, 'utf8'))
          if (contentHtml === null) {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' })
            res.end(JSON.stringify({ error: 'Post content container not found' }))
            return
          }
          rawStreamText = serializeSseStream(htmlToSseFrames(contentHtml, {
            slug: matched.slug,
            chunkSize,
            codeChunkSize,
            intervalMs,
            maxDurationMs,
          }))
        }

        const rawFrames = rawStreamText
          .split(/\r?\n\r?\n/)
          .filter(Boolean)
          .map(block => `${block}\n\n`)

        streamRawSseFrames(req, res, rawFrames, intervalMs)
      })
    },
  })

  return {
    name: 'astro-blog-sse',
    hooks: {
      'astro:config:setup': ({ config, updateConfig }) => {
        base = normalizeBase(config.base)
        outDirPath = fileURLToPath(config.outDir)
        updateConfig({
          vite: {
            plugins: [createVitePlugin()],
          },
        })
      },

      'astro:build:done': ({ dir, logger }) => {
        const distDir = fileURLToPath(dir)
        outDirPath = distDir
        const allHtmlFiles = collectPostHtmlFiles(distDir)
        let generated = 0

        for (const htmlFile of allHtmlFiles) {
          const relDir = path
            .relative(distDir, path.dirname(htmlFile))
            .replace(/\\/g, '/')
          const pageHtml = fs.readFileSync(htmlFile, 'utf8')
          const contentHtml = extractPostContentHtml(pageHtml)
          if (contentHtml === null)
            continue

          const isBlog = relDir.startsWith('blog/')
          const scope = isBlog ? 'blog' : 'page'
          const slug = isBlog ? relDir.slice('blog/'.length) : relDir
          if (!slug)
            continue

          const frames = htmlToSseFrames(contentHtml, {
            slug,
            chunkSize,
            codeChunkSize,
            intervalMs,
            maxDurationMs,
          })
          const outFile = path.join(distDir, '__sse', scope, `${slug}.sse`)
          fs.mkdirSync(path.dirname(outFile), { recursive: true })
          fs.writeFileSync(outFile, serializeSseStream(frames), 'utf8')
          generated++
        }

        logger.info(`Generated ${generated} static SSE stream file(s) under __sse/`)
      },
    },
  }
}
