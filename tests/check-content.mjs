// 内容层检查：不启动浏览器，核对 PDF 笔记目录、生成数据与搜索索引是否一致。
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const readJson = (relative) => JSON.parse(fs.readFileSync(path.join(ROOT, relative), 'utf8'))
const content = readJson('docs/.vitepress/data/content.json')
const search = readJson('docs/public/search-index.json')
const manifest = readJson('content/notes-import-manifest.json')
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const sha256 = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex')

// ── 总体数量：18 份个人笔记 PDF + 仍为示例的攻略、链接 ──
assert.equal(content.notes.length, 18, '应从指定文件夹导入 18 份个人笔记 PDF')
assert.equal(content.guides.length, 2, '攻略仍为 2 篇示例')
assert.equal(content.links.length, 2, '链接仍为 2 条示例')
assert.deepEqual(content.counts, {
  notes: 18,
  guides: 2,
  links: 2,
  categories: 2,
  linkGroups: 2,
  notePages: 564,
  noteTracks: 3,
  noteBytes: 54436460,
})
assert.equal(content.lastUpdated, '2026-12-18', '站点最近更新应取全部内容日期中的最新一天')
assert.equal(content.hasSamples, true, '攻略仍含示例内容，首页应保留示例提示')
assert.deepEqual(content.trackOrder, ['档案学核心', '信息与数据', '管理与通识'])

// 三条学习脉络的数量与页数应与既有整理结果一致。
const trackStats = Object.fromEntries(
  content.trackOrder.map((track) => {
    const list = content.notes.filter((note) => note.track === track)
    return [track, { count: list.length, pages: list.reduce((sum, note) => sum + note.pages, 0) }]
  }),
)
assert.deepEqual(trackStats, {
  档案学核心: { count: 9, pages: 353 },
  信息与数据: { count: 3, pages: 74 },
  管理与通识: { count: 6, pages: 137 },
})

// ── 18 个 slug 应恰好覆盖指定来源里的 18 份“个人笔记”PDF ──
const expectedSlugs = [
  'dang-an-xue-gai-lun',
  'dang-an-guan-li-xue',
  'dang-an-wen-xian-bian-zuan-xue',
  'zhuan-men-dang-an-guan-li',
  'ke-ji-dang-an-guan-li-xue',
  'dang-an-xin-xi-hua-jian-she',
  'zhong-wai-dang-an-shi-ye-shi',
  'bao-mi-ji-shu-li-lun-yu-shi-jian',
  'gong-gong-wen-hua-fu-wu',
  'xin-xi-guan-li-gai-lun',
  'shu-ju-ku-yuan-li-ji-ying-yong',
  'shu-ju-ke-xue-dao-lun',
  'guan-li-xue-yuan-li',
  'gong-wen-xie-zuo-yu-guan-li',
  'da-xue-sheng-chuang-xin-chuang-ye-jiao-yu',
  'da-xue-sheng-xin-li-jian-kang-jiao-yu',
  'jun-shi-li-lun',
  'mao-gai',
]
assert.deepEqual(content.notes.map((note) => note.slug).sort(), [...expectedSlugs].sort())
assert.equal(new Set(content.notes.map((note) => note.slug)).size, 18, 'slug 不应重复')
assert.equal(new Set(content.notes.map((note) => note.file)).size, 18, 'PDF 文件不应重复引用')
assert.equal(manifest.files.length, 18, '来源指纹清单应有 18 条记录')

// ── 逐步核对每份 PDF：原件存在、字节数、SHA-256、页数、封面、元数据、页面壳 ──
for (const note of content.notes) {
  for (const field of [
    'slug', 'file', 'title', 'course', 'track', 'semester', 'updated',
    'sizeLabel', 'pdfUrl', 'url', 'summary',
  ]) {
    assert.ok(typeof note[field] === 'string' && note[field].trim().length > 0, `${note.slug} 缺字段 ${field}`)
  }
  assert.match(note.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  assert.equal(note.file, `${note.slug}.pdf`)
  assert.equal(note.url, `/notes/${note.slug}.html`)
  assert.equal(note.pdfUrl, `/files/notes/${note.file}`)
  assert.match(note.updated, ISO_DATE)
  assert.ok(content.trackOrder.includes(note.track))
  assert.ok(Number.isInteger(note.pages) && note.pages > 0)
  assert.ok(note.size > 0)
  assert.equal(note.sample, undefined, '真实 PDF 笔记不应带示例标记')

  const pdfPath = path.join(ROOT, 'docs', 'public', 'files', 'notes', note.file)
  assert.ok(fs.existsSync(pdfPath), `缺少 PDF 原件：${note.pdfUrl}`)
  const pdfBuffer = fs.readFileSync(pdfPath)
  assert.equal(pdfBuffer.subarray(0, 5).toString('ascii'), '%PDF-', `${note.file} 应为有效 PDF`)
  assert.equal(pdfBuffer.length, note.size, `${note.slug} 记录的大小应与实际文件一致`)
  const manifestEntry = manifest.files.find((entry) => entry.slug === note.slug)
  assert.ok(manifestEntry, `清单缺少 ${note.slug}`)
  assert.equal(manifestEntry.pages, note.pages)
  assert.equal(manifestEntry.size, note.size)
  assert.equal(sha256(pdfBuffer), manifestEntry.sha256, `${note.slug} 的 PDF 应与导入时的来源文件逐字节一致`)
  assert.ok(manifestEntry.sourceRelativePath.replaceAll('/', '\\').includes('档案学全资源2.0_主包'))

  assert.ok(note.coverUrl, `${note.slug} 应有真实第一页封面`)
  assert.equal(note.coverUrl, `/files/covers/${note.slug}.webp`)
  const coverPath = path.join(ROOT, 'docs', 'public', note.coverUrl)
  assert.ok(fs.existsSync(coverPath), `缺少封面 ${note.coverUrl}`)
  const coverBuffer = fs.readFileSync(coverPath)
  assert.equal(coverBuffer.subarray(0, 4).toString('ascii'), 'RIFF')
  assert.equal(sha256(coverBuffer), manifestEntry.coverSha256)

  const generatedPage = path.join(ROOT, 'docs', 'notes', `${note.slug}.md`)
  assert.ok(fs.existsSync(generatedPage), `缺少自动生成的笔记页面壳 ${note.slug}.md`)
  const pageText = fs.readFileSync(generatedPage, 'utf8')
  assert.ok(pageText.includes(`title: ${JSON.stringify(note.title)}`))
  assert.ok(pageText.includes(`description: ${JSON.stringify(`《${note.course}》个人笔记 PDF，共 ${note.pages} 页。`)}`))
}

// 目标文件夹里只应有这 18 个 PDF；旧的 Markdown 示例笔记必须已清除。
const pdfFilesOnDisk = fs.readdirSync(path.join(ROOT, 'docs', 'public', 'files', 'notes')).filter((name) => name.endsWith('.pdf')).sort()
assert.deepEqual(pdfFilesOnDisk, content.notes.map((note) => note.file).sort())
const noteMarkdown = fs.readdirSync(path.join(ROOT, 'docs', 'notes')).filter((name) => name.endsWith('.md')).sort()
assert.deepEqual(noteMarkdown, ['index.md', ...content.notes.map((note) => `${note.slug}.md`)].sort())
assert.ok(!noteMarkdown.includes('dang-an-xue-jichu.md'), '旧的 Markdown 示例笔记不应继续存在')
assert.ok(!noteMarkdown.includes('wen-shu-zheng-li-qing-dan.md'), '旧的 Markdown 示例笔记不应继续存在')

// 原始来源目录如仍在本机，则再与源 PDF 原件做一次逐字节核对。
const sourceDir = 'C:/Dr.X/Yunnan University'
if (fs.existsSync(sourceDir)) {
  for (const note of content.notes) {
    const entry = manifest.files.find((item) => item.slug === note.slug)
    const sourceFile = path.join(sourceDir, entry.sourceRelativePath.replaceAll('\\', '/'))
    assert.ok(fs.existsSync(sourceFile), `来源文件不存在：${sourceFile}`)
    assert.equal(sha256(fs.readFileSync(sourceFile)), entry.sha256, `${note.slug} 复制件应与来源文件一致`)
  }
  console.log('  ✓ 18 份 PDF 与指定来源目录中的原件 SHA-256 完全一致')
} else {
  console.log('  · 本机未找到原始来源目录，已跳过与源路径的二次比对（仍已核对导入指纹清单）')
}

// ── 攻略与链接（仍为示例） ──
for (const guide of content.guides) {
  for (const field of [
    'slug', 'title', 'summary', 'category', 'audience', 'timing', 'preparation',
    'barriers', 'pitfalls', 'checked', 'source', 'url',
  ]) {
    assert.ok(typeof guide[field] === 'string' && guide[field].trim().length > 0, `攻略缺字段 ${field}`)
  }
  assert.match(guide.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  assert.match(guide.checked, ISO_DATE)
  assert.equal(guide.url, `/guides/${guide.slug}.html`)
  assert.equal(guide.sample, true)
  assert.equal(guide.sourceUrl, '')
  assert.match(guide.source, /示例模板/)
}
assert.equal(new Set(content.guides.map((guide) => guide.category)).size, 2)

assert.ok(content.links.some((link) => link.isUrl))
assert.ok(content.links.some((link) => !link.isUrl))
for (const link of content.links) {
  for (const field of ['id', 'group', 'name', 'description', 'entry', 'checked', 'accessRaw']) {
    assert.ok(typeof link[field] === 'string' && link[field].trim().length > 0, `链接缺字段 ${field}`)
  }
  assert.match(link.checked, ISO_DATE)
  assert.ok(Array.isArray(link.access) && link.access.length > 0)
  if (link.isUrl) {
    assert.match(link.url, /^https:\/\//)
    assert.equal(link.entry, link.url)
  } else {
    assert.equal(link.url, '')
    assert.equal(link.entry, link.name)
  }
}
assert.equal(content.links.find((link) => link.isUrl).name, '中国大学MOOC')
assert.ok(content.links.find((link) => !link.isUrl).name.includes('示例'))

// ── 统一搜索索引：18 笔记 + 2 攻略 + 2 链接 ──
assert.equal(search.items.length, 22, '搜索索引应包含 18+2+2 条内容')
assert.equal(search.items.filter((item) => item.type === 'note').length, 18)
assert.equal(search.items.filter((item) => item.type === 'guide').length, 2)
assert.equal(search.items.filter((item) => item.type === 'link').length, 2)
for (const item of search.items) {
  assert.ok(item.title && item.summary && item.url && item.searchText && item.content, '搜索条目字段完整')
  assert.ok(item.searchText.includes(item.title), '搜索文本应包含标题')
}
const find = (type, keyword) => search.items.find((item) => item.type === type && item.searchText.includes(keyword))
assert.ok(find('note', '档案学概论'), '应能搜到笔记标题')
assert.ok(find('note', '档案学核心'), '应能按学习方向搜到笔记')
assert.ok(find('note', '2025 秋'), '应能按学期搜到笔记')
assert.equal(search.items.filter((item) => item.type === 'note' && item.searchText.includes('档案学核心')).length, 9)
const noteSearchResult = search.items.find((item) => item.title === '专门档案管理')
assert.equal(noteSearchResult.url, '/notes/zhuan-men-dang-an-guan-li.html')
assert.ok(noteSearchResult.content.includes('74 页'))
assert.ok(find('guide', '培养方案'), '应能搜到攻略中的提前准备事项')
assert.ok(find('guide', '统一身份认证'), '应能搜到攻略中的操作门槛')
assert.ok(find('link', '中国大学MOOC'), '应能搜到链接名称')
assert.ok(find('link', '微信搜索'), '应能搜到链接访问条件')
assert.ok(!search.items.some((item) => /```|<[a-z][^>]*>/i.test(item.searchText)), '搜索文本不应保留 Markdown 围栏或 HTML 标签')

console.log('内容层检查通过：18 份 PDF 笔记（564 页）、2 篇示例攻略、2 条示例链接，搜索索引 22 条。')
