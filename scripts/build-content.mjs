// 把项目里的内容整理成：
//   1. docs/notes/<slug>.md                —— 每份 PDF 笔记对应的 VitePress 页面壳（自动生成，勿手改）
//   2. docs/.vitepress/data/content.json   —— 页面展示用的结构化数据
//   3. docs/public/search-index.json       —— 全站搜索用的轻量索引
//
// 这个脚本由 npm run dev / npm run build 自动调用，平时不需要手动运行。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import matter from 'gray-matter'
import MarkdownIt from 'markdown-it'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const DOCS = path.join(ROOT, 'docs')
const NOTES_DIR = path.join(DOCS, 'notes')
const PDF_DIR = path.join(DOCS, 'public', 'files', 'notes')
const COVER_DIR = path.join(DOCS, 'public', 'files', 'covers')
const GENERATED_DIR = path.join(DOCS, '.vitepress', 'data')
const PUBLIC_DIR = path.join(DOCS, 'public')
const NOTES_CATALOG = path.join(ROOT, 'content', 'notes-catalog.md')

const TRACKS = ['档案学核心', '信息与数据', '管理与通识']
const NOTE_COLUMNS = ['文件', '标题', '课程', '方向', '学期', '更新日期']
const LINK_COLUMNS = ['分组', '名称', '用途', '访问条件', '入口', '核对日期']

const markdown = new MarkdownIt({ html: false, linkify: false, typographer: false })
const errors = []

function reportError(file, message) {
  errors.push(`${file}: ${message}`)
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0
}

function requireText(data, key, file) {
  const value = data[key]
  if (!isNonEmptyString(value)) {
    reportError(file, `缺少必填字段「${key}」，或者它的内容为空。`)
    return ''
  }
  return value.trim()
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

function requireDate(data, key, file) {
  const value = data[key]
  // js-yaml 会把不带引号的 2026-12-18 解析成 UTC 零点的 Date 对象。
  // 这里统一还原成 YYYY-MM-DD，写模板时就不需要记 YAML 的日期规则。
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10)
  }
  if (!isValidDate(value)) {
    reportError(file, `字段「${key}」必须是有效日期，格式为 YYYY-MM-DD，例如 2026-12-18。当前值：${JSON.stringify(value)}`)
    return ''
  }
  return value
}

function readBoolean(data, key, file) {
  if (data[key] === undefined) return false
  if (typeof data[key] !== 'boolean') {
    reportError(file, `字段「${key}」只能是 true 或 false（YAML 布尔值，不要加引号）。`)
    return Boolean(data[key])
  }
  return data[key]
}

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      try { return String.fromCodePoint(parseInt(hex, 16)) } catch { return ' ' }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCodePoint(Number(dec)) } catch { return ' ' }
    })
    .replace(/&amp;/g, '&')
}

function renderPlain(markdownSource) {
  const html = markdown.render(markdownSource || '')
  return decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
}

function readMarkdown(file) {
  const raw = fs.readFileSync(file, 'utf8')
  try {
    const parsed = matter(raw)
    return { data: parsed.data || {}, body: parsed.content || '' }
  } catch (error) {
    reportError(file, `字段区或 Markdown 格式有误：${error.message}`)
    return null
  }
}

function listGuideFiles() {
  const dir = path.join(DOCS, 'guides')
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'index.md')
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en'))
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

// 解析简单的 Markdown 表格。表格单元格里不支持竖线 |，需要时用全角标点代替。
function splitTableRow(line) {
  let source = line.trim()
  if (source.startsWith('|')) source = source.slice(1)
  if (source.endsWith('|') && !source.endsWith('\\|')) source = source.slice(0, -1)
  return source
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replace(/\\\|/g, '|').trim())
}

function parseMarkdownTable(relativeFile, expectedColumns, label) {
  const fullPath = path.join(ROOT, relativeFile)
  if (!fs.existsSync(fullPath)) {
    reportError(relativeFile, `找不到${label}文件。`)
    return []
  }
  let content
  try {
    content = matter(fs.readFileSync(fullPath, 'utf8')).content
  } catch (error) {
    reportError(relativeFile, `顶部字段区格式有误：${error.message}`)
    return []
  }
  const tableLines = content.split(/\r?\n/).filter((line) => line.trim().startsWith('|'))
  if (tableLines.length < 3) {
    reportError(relativeFile, '表格至少要包含表头、分隔行和一条数据。')
    return []
  }
  const header = splitTableRow(tableLines[0])
  if (header.join('|') !== expectedColumns.join('|')) {
    reportError(relativeFile, `表头必须保持为：| ${expectedColumns.join(' | ')} |。目前是：${header.join(' | ')}`)
    return []
  }
  const isSeparator = (cells) => cells.every((cell) => /^:?-{3,}:?$/.test(cell))
  const dataLines = tableLines.slice(1).filter((line) => !isSeparator(splitTableRow(line)))
  return dataLines.map((line, index) => {
    const cells = splitTableRow(line)
    if (cells.length !== expectedColumns.length) {
      reportError(
        relativeFile,
        `${label}第 ${index + 1} 行有 ${cells.length} 格，应该是 ${expectedColumns.length} 格；请检查是否漏写或多写了竖线 |。`,
      )
      return null
    }
    return { cells, index }
  }).filter(Boolean)
}

// ───────────────────────────── 个人笔记（PDF） ─────────────────────────────
async function countPdfPages(fullPath, label) {
  try {
    const data = new Uint8Array(fs.readFileSync(fullPath))
    if (Buffer.from(data.subarray(0, 5)).toString('ascii') !== '%PDF-') {
      reportError(label, '这不是有效的 PDF 文件（文件开头不是 %PDF-）。')
      return 0
    }
    const doc = await getDocument({
      data,
      useSystemFonts: true,
      disableFontFace: true,
      verbosity: 0,
    }).promise
    const pages = doc.numPages
    await doc.destroy()
    return pages
  } catch (error) {
    reportError(label, `读取 PDF 失败，请确认文件没有损坏或加密：${error.message}`)
    return 0
  }
}

const notes = []
const noteSearchItems = []
const noteRows = parseMarkdownTable('content/notes-catalog.md', NOTE_COLUMNS, '笔记目录')
const seenNoteFiles = new Set()

for (const row of noteRows) {
  const [file, title, course, track, semester, updated] = row.cells
  const context = `content/notes-catalog.md 第 ${row.index + 1} 条笔记（${title || '未命名'}）`
  const missing = NOTE_COLUMNS.filter((_, column) => !row.cells[column])
  if (missing.length) {
    reportError(context, `有空白单元格，必填列：${NOTE_COLUMNS.join('、')}。`)
    continue
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.pdf$/.test(file)) {
    reportError(context, '「文件」列只写小写英文字母、数字、短横线组成的文件名，并以 .pdf 结尾，例如 dang-an-xue-gai-lun.pdf。')
  }
  if (seenNoteFiles.has(file)) {
    reportError(context, `文件「${file}」在目录里出现了多次。`)
  }
  seenNoteFiles.add(file)
  if (!TRACKS.includes(track)) {
    reportError(context, `「方向」只能是：${TRACKS.join(' / ')}。目前是：${track}`)
  }
  if (!isValidDate(updated)) {
    reportError(context, `「更新日期」必须是 YYYY-MM-DD，例如 2026-12-18。目前是：${updated}`)
  }
  const pdfPath = path.join(PDF_DIR, file)
  if (!fs.existsSync(pdfPath)) {
    reportError(context, `找不到 PDF 文件：docs/public/files/notes/${file}。请把 PDF 上传到这个文件夹，并让文件名与表格第一列完全一致。`)
    continue
  }
  const stat = fs.statSync(pdfPath)
  const pages = await countPdfPages(pdfPath, context)
  const slug = file.replace(/\.pdf$/, '')
  const coverPath = path.join(COVER_DIR, `${slug}.webp`)
  const note = {
    slug,
    file,
    title,
    course,
    track,
    semester,
    updated,
    pages,
    size: stat.size,
    sizeLabel: formatBytes(stat.size),
    pdfUrl: `/files/notes/${file}`,
    coverUrl: fs.existsSync(coverPath) ? `/files/covers/${slug}.webp` : '',
    url: `/notes/${slug}.html`,
    summary: `${track} · ${semester} · PDF 共 ${pages} 页`,
  }
  notes.push(note)
  noteSearchItems.push({
    type: 'note',
    section: '个人笔记',
    title: note.title,
    summary: `《${note.course}》个人笔记 · PDF ${note.pages} 页`,
    url: note.url,
    context: [note.track, note.semester, `PDF · ${note.pages} 页`].join(' · '),
    searchText: [
      note.title,
      note.course,
      note.track,
      note.semester,
      'PDF',
      `${note.pages} 页`,
      note.file,
    ].join(' '),
    content: `《${note.course}》个人笔记，${note.track}方向，${note.semester}，PDF 共 ${note.pages} 页，文件大小 ${note.sizeLabel}，更新于 ${note.updated}。`,
  })
}

// ───────────────────────────── 攻略指南 ─────────────────────────────
const guides = []
const guideSearchItems = []

for (const filename of listGuideFiles()) {
  const fullPath = path.join(DOCS, 'guides', filename)
  const relPath = `docs/guides/${filename}`
  const parsed = readMarkdown(fullPath)
  if (!parsed) continue
  const { data, body } = parsed
  const slug = filename.replace(/\.md$/i, '')
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    reportError(relPath, '文件名请只用小写英文字母、数字和短横线 -，例如 xuan-ke.md。')
  }
  const guide = {
    slug,
    title: requireText(data, 'title', relPath),
    summary: requireText(data, 'summary', relPath),
    category: requireText(data, 'category', relPath),
    audience: requireText(data, 'audience', relPath),
    timing: requireText(data, 'timing', relPath),
    preparation: requireText(data, 'preparation', relPath),
    barriers: requireText(data, 'barriers', relPath),
    pitfalls: requireText(data, 'pitfalls', relPath),
    checked: requireDate(data, 'checked', relPath),
    source: requireText(data, 'source', relPath),
    sourceUrl: '',
    sample: readBoolean(data, 'sample', relPath),
    url: `/guides/${slug}.html`,
  }
  if (data.sourceUrl !== undefined && data.sourceUrl !== null && String(data.sourceUrl).trim() !== '') {
    const candidate = String(data.sourceUrl).trim()
    try {
      const parsedUrl = new URL(candidate)
      if (!/^https?:$/.test(parsedUrl.protocol)) throw new Error('不是 http(s) 地址')
      guide.sourceUrl = candidate
    } catch {
      reportError(relPath, `字段「sourceUrl」需要是完整的 http(s) 网址，或者删掉这一行。当前值：${candidate}`)
    }
  }
  const plain = renderPlain(body)
  guides.push(guide)
  const fixedFields = [
    ['适用对象', guide.audience],
    ['往年大致时间', guide.timing],
    ['提前准备', guide.preparation],
    ['操作门槛', guide.barriers],
    ['常见坑', guide.pitfalls],
    ['信息来源', guide.source],
  ]
  guideSearchItems.push({
    type: 'guide',
    section: '攻略指南',
    title: guide.title,
    summary: guide.summary,
    url: guide.url,
    context: [guide.category, `最后核对 ${guide.checked}`].filter(Boolean).join(' · '),
    searchText: [
      guide.title,
      guide.summary,
      guide.category,
      ...fixedFields.map(([label, value]) => `${label} ${value}`),
      plain,
    ].join(' '),
    content: [guide.summary, ...fixedFields.map(([label, value]) => `${label}：${value}`), plain].join(' '),
  })
}

// ───────────────────────────── 链接索引 ─────────────────────────────
const links = []
const linkSearchItems = []
const linkRows = parseMarkdownTable('docs/links/index.md', LINK_COLUMNS, '链接')

for (const row of linkRows) {
  const [group, name, description, accessRaw, entryRaw, checkedRaw] = row.cells
  const context = `docs/links/index.md 第 ${row.index + 1} 条链接`
  if (!group || !name || !description || !accessRaw || !entryRaw || !checkedRaw) {
    reportError(context, '有空白单元格，六个字段都要填写。')
    continue
  }
  const checkedValue = checkedRaw.replace(/^`|`$/g, '')
  if (!isValidDate(checkedValue)) {
    reportError(context, `核对日期必须是 YYYY-MM-DD，例如 2026-12-18。当前值：${checkedRaw}`)
  }
  const entryClean = entryRaw.replace(/^`|`$/g, '').trim()
  const isUrl = /^https?:\/\//i.test(entryClean)
  let url = ''
  if (isUrl) {
    try {
      const parsedUrl = new URL(entryClean)
      if (!/^https?:$/.test(parsedUrl.protocol)) throw new Error('协议不支持')
      url = parsedUrl.href
    } catch {
      reportError(context, `入口看起来是网址，但不是有效的 http(s) 链接：${entryClean}`)
    }
  }
  const access = accessRaw.split(/\s*(?:·|\/|、|;|；)\s*/).map((value) => value.trim()).filter(Boolean)
  const link = {
    id: `link-${String(row.index + 1).padStart(2, '0')}`,
    group,
    name,
    description,
    access: access.length ? access : [accessRaw],
    accessRaw,
    entry: entryClean,
    url,
    isUrl,
    checked: checkedValue,
  }
  links.push(link)
  linkSearchItems.push({
    type: 'link',
    section: '链接索引',
    title: link.name,
    summary: link.description,
    url: `/links/#${link.id}`,
    context: [link.group, link.access.join(' / '), `核对 ${link.checked}`].join(' · '),
    searchText: [link.name, link.description, link.group, link.accessRaw, link.isUrl ? link.url : link.entry].join(' '),
    content: [link.description, `用途分组：${link.group}`, `访问条件：${link.access.join('、')}`, `核对日期：${link.checked}`].join(' '),
  })
}

// ───────────────────────────── 校验与输出 ─────────────────────────────
if (errors.length) {
  console.error(`\n内容检查发现 ${errors.length} 个问题：\n`)
  errors.forEach((error, index) => console.error(`${index + 1}. ${error}`))
  console.error('\n请按上面的提示修正内容文件，然后重新提交。\n')
  process.exit(1)
}

const dates = [
  ...notes.map((item) => item.updated),
  ...guides.map((item) => item.checked),
  ...links.map((item) => item.checked),
].filter(Boolean).sort()
const lastUpdated = dates.at(-1) || ''
const hasSamples = guides.some((item) => item.sample)

const content = {
  lastUpdated,
  hasSamples,
  notes,
  guides,
  links,
  trackOrder: TRACKS,
  counts: {
    notes: notes.length,
    guides: guides.length,
    links: links.length,
    categories: new Set(guides.map((guide) => guide.category)).size,
    linkGroups: new Set(links.map((link) => link.group)).size,
    notePages: notes.reduce((sum, note) => sum + note.pages, 0),
    noteTracks: new Set(notes.map((note) => note.track)).size,
    noteBytes: notes.reduce((sum, note) => sum + note.size, 0),
  },
}

const searchIndex = {
  lastUpdated,
  items: [...noteSearchItems, ...guideSearchItems, ...linkSearchItems],
}

// 只删除 docs/notes 中由本脚本生成的页面壳（保留手写的 index.md）。
fs.mkdirSync(NOTES_DIR, { recursive: true })
for (const entry of fs.readdirSync(NOTES_DIR, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'index.md') {
    fs.rmSync(path.join(NOTES_DIR, entry.name), { force: true })
  }
}
for (const note of notes) {
  const frontmatter = [
    '---',
    `title: ${JSON.stringify(note.title)}`,
    `description: ${JSON.stringify(`《${note.course}》个人笔记 PDF，共 ${note.pages} 页。`)}`,
    '---',
    '',
  ].join('\n')
  fs.writeFileSync(path.join(NOTES_DIR, `${note.slug}.md`), frontmatter, 'utf8')
}

fs.mkdirSync(GENERATED_DIR, { recursive: true })
fs.mkdirSync(PUBLIC_DIR, { recursive: true })
fs.writeFileSync(path.join(GENERATED_DIR, 'content.json'), JSON.stringify(content, null, 2) + '\n', 'utf8')
fs.writeFileSync(path.join(PUBLIC_DIR, 'search-index.json'), JSON.stringify(searchIndex), 'utf8')

console.log(`内容检查通过：${notes.length} 份 PDF 笔记（${content.counts.notePages} 页） · ${guides.length} 篇攻略 · ${links.length} 条链接`)
console.log(`网站最近更新：${lastUpdated || '暂无日期'}${hasSamples ? '（攻略仍含示例内容）' : ''}`)
