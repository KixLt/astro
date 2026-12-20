import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { argv, cwd, exit } from 'node:process'

const root = cwd()
const dryRun = argv.includes('--dry-run')
const BLOG_CONTENT_DIR = 'src/content/blog'

function runGit(args: string[]) {
  return execFileSync('git', ['-c', 'core.quotepath=false', ...args], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim()
}

function getTitle(filePath: string) {
  const lines = readFileSync(filePath, 'utf8').split(/\r?\n/)

  if (lines[0]?.trim() !== '---')
    return null

  const endIndex = lines.indexOf('---', 1)
  if (endIndex === -1)
    return null

  const titleLine = lines
    .slice(1, endIndex)
    .find(line => /^title\s*:/.test(line))

  if (!titleLine)
    return null

  return titleLine
    .replace(/^title\s*:\s*/, '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
}

function getNewPostFiles() {
  const output = runGit([
    'status',
    '--porcelain',
    '-uall',
    '--',
    BLOG_CONTENT_DIR,
  ])

  return output
    .split(/\r?\n/)
    .filter(Boolean)
    .filter(line => line.startsWith('?? '))
    .map(line => line.slice(3).trim())
    .filter(file => /\.mdx?$/i.test(file))
}

const files = getNewPostFiles()

if (files.length === 0) {
  console.log(`ℹ️ ${BLOG_CONTENT_DIR} 下没有发现新增的 Markdown / MDX 文章`)
  exit(0)
}

console.log(`📝 发现 ${files.length} 篇新增文章:\n`)

for (const file of files)
  console.log(`  ${file}`)

for (const file of files) {
  const absolutePath = join(root, file)
  const title = getTitle(absolutePath)

  if (!title) {
    console.error(`\n❌ 无法从 ${file} 的 frontmatter 中解析 title`)
    exit(1)
  }

  const commitMessage = `docs: ${title}`

  console.log(`\n📦 ${commitMessage}${dryRun ? ' (dry-run)' : ''}`)
  if (dryRun)
    continue

  execFileSync('git', ['add', '--', file], {
    cwd: root,
    stdio: 'inherit',
  })

  execFileSync('git', ['commit', '-m', commitMessage, '--', file], {
    cwd: root,
    stdio: 'inherit',
  })
}

if (!dryRun) {
  console.log('\n🚀 所有新增文章已提交，开始推送...\n')

  execFileSync('git', ['push'], {
    cwd: root,
    stdio: 'inherit',
  })

  console.log('\n✅ 所有新增文章已推送到 GitHub')
}
