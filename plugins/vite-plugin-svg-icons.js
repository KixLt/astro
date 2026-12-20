import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const VIRTUAL_MODULE_ID = 'virtual:svg-icons'
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`

const IGNORED_ROOT_ATTRS = new Set([
  'xmlns',
  'xmlns:xlink',
  'version',
  'width',
  'height',
  'class',
  'id',
])

/**
 * 解析标签属性字符串为键值对象
 * @param {string} attrString
 * @param {Set<string> | null} [ignoreSet]
 */
function parseAttrs(attrString, ignoreSet = null) {
  /** @type {Record<string, string>} */
  const attrs = {}
  const attrRe = /([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+)))?/g
  for (const match of attrString.matchAll(attrRe)) {
    const key = match[1]
    if (ignoreSet?.has(key))
      continue
    attrs[key] = match[2] ?? match[3] ?? match[4] ?? ''
  }
  return attrs
}

/**
 * 将 SVG 内部标签解析为轻量节点树，供 Vue VNode 零水合误差渲染
 * @param {string} innerSvg
 */
function parseSvgNodes(innerSvg) {
  const root = { children: /** @type {any[]} */ ([]) }
  const stack = [root]
  const tagRe = /<([a-z][\w:-]*)((?:\s+[\w:-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>\x60]+))?)*)\s*(\/?)>|<\/([a-z][\w:-]*)\s*>/gi

  for (const match of innerSvg.matchAll(tagRe)) {
    const [, openTag, rawAttrs = '', selfClosing, closeTag] = match
    if (closeTag) {
      if (stack.length > 1)
        stack.pop()
      continue
    }

    /** @type {{ tag: string, attrs: Record<string, string>, children?: any[] }} */
    const node = {
      tag: openTag,
      attrs: parseAttrs(rawAttrs),
    }

    const parent = stack[stack.length - 1]
    parent.children ??= []
    parent.children.push(node)

    if (selfClosing !== '/') {
      node.children = []
      stack.push(node)
    }
  }

  /** @param {any[]} nodes */
  function pruneEmpty(nodes) {
    for (const item of nodes) {
      if (item.children) {
        if (item.children.length === 0)
          delete item.children
        else
          pruneEmpty(item.children)
      }
    }
    return nodes
  }

  return pruneEmpty(root.children)
}

/**
 * 解析单个 SVG 文件内容
 * @param {string} rawContent
 */
function parseSvgFile(rawContent) {
  const cleaned = rawContent
    .replace(/^\uFEFF/, '')
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim()

  const svgMatch = cleaned.match(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/i)
  if (!svgMatch)
    return null

  const [, rawRootAttrs, rawBody] = svgMatch
  const attrs = parseAttrs(rawRootAttrs, IGNORED_ROOT_ATTRS)
  if (!attrs.viewBox)
    attrs.viewBox = '0 0 24 24'

  const body = rawBody
    .trim()
    .replace(/>\s+</g, '><')

  return {
    attrs,
    body,
    nodes: parseSvgNodes(body),
  }
}

/**
 * 递归扫描图标目录下的所有 .svg 文件
 * @param {string} baseDir
 * @param {string} [currentDir]
 */
function collectSvgFiles(baseDir, currentDir = baseDir) {
  /** @type {string[]} */
  const files = []
  if (!fs.existsSync(currentDir))
    return files

  const entries = fs.readdirSync(currentDir, { withFileTypes: true })
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name)
    if (entry.isDirectory()) {
      files.push(...collectSvgFiles(baseDir, fullPath))
    }
    else if (entry.isFile() && /\.svg$/i.test(entry.name)) {
      files.push(fullPath)
    }
  }
  return files.sort((a, b) => a.localeCompare(b))
}

/**
 * 本地 SVG 图标加载 Vite 插件（零第三方依赖）
 * 扫描指定目录生成 virtual:svg-icons 虚拟模块，同时服务 Astro SSR 与 Vue 岛屿组件
 * @param {{ iconDir?: string }} [options]
 */
export default function svgIconsPlugin(options = {}) {
  const iconDir = options.iconDir ?? 'src/assets/svg'
  let rootDir = process.cwd()

  return {
    name: 'astro-blog:svg-icons',
    configResolved(config) {
      rootDir = config.root
    },
    resolveId(id) {
      if (id === VIRTUAL_MODULE_ID)
        return RESOLVED_VIRTUAL_MODULE_ID
      return null
    },
    load(id) {
      if (id !== RESOLVED_VIRTUAL_MODULE_ID)
        return null

      const absIconDir = path.resolve(rootDir, iconDir)
      const files = collectSvgFiles(absIconDir)
      /** @type {Record<string, { attrs: Record<string, string>, body: string, nodes: any[] }>} */
      const icons = {}

      for (const filePath of files) {
        this.addWatchFile(filePath)
        const relName = path
          .relative(absIconDir, filePath)
          .replace(/\\/g, '/')
          .replace(/\.svg$/i, '')

        const parsed = parseSvgFile(fs.readFileSync(filePath, 'utf8'))
        if (parsed)
          icons[relName] = parsed
      }

      return `export const icons = ${JSON.stringify(icons)};\nexport default icons;\n`
    },
    configureServer(server) {
      const absIconDir = path.resolve(rootDir, iconDir)
      server.watcher.add(absIconDir)

      /** @param {string} filePath */
      const handleSvgChange = (filePath) => {
        const normalized = path.resolve(filePath)
        if (!normalized.startsWith(absIconDir) || !/\.svg$/i.test(normalized))
          return

        const graphs = new Set()
        if (server.moduleGraph)
          graphs.add(server.moduleGraph)
        if (server.environments) {
          for (const env of Object.values(server.environments)) {
            if (env?.moduleGraph)
              graphs.add(env.moduleGraph)
          }
        }

        for (const graph of graphs) {
          const mod = graph.getModuleById(RESOLVED_VIRTUAL_MODULE_ID)
          if (mod)
            graph.invalidateModule(mod)
        }

        server.ws.send({ type: 'full-reload' })
      }

      server.watcher.on('add', handleSvgChange)
      server.watcher.on('change', handleSvgChange)
      server.watcher.on('unlink', handleSvgChange)
    },
  }
}
