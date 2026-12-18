// 浏览器端验收：用无头 Chrome 启动构建产物，检查页面、PDF 阅读、交互与响应式。
// 运行：npm test（会先构建，再检查内容，再跑本脚本）
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'tests', 'output')
const PREVIEW = path.join(ROOT, 'preview')
fs.mkdirSync(OUT, { recursive: true })
fs.mkdirSync(PREVIEW, { recursive: true })

const siteContent = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', '.vitepress', 'data', 'content.json'), 'utf8'))
const PORT = Number(process.env.TEST_PORT || 4317)
const BASE = `http://127.0.0.1:${PORT}`
const DIST_INDEX = path.join(ROOT, 'docs', '.vitepress', 'dist', 'index.html')
assert.ok(fs.existsSync(DIST_INDEX), '找不到构建产物，请先运行 npm run build')

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
].filter(Boolean)
const executablePath = chromeCandidates.find((candidate) => fs.existsSync(candidate))
assert.ok(executablePath, '没有找到可用于测试的 Chrome / Edge，请设置 CHROME_PATH')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
const squish = (value) => String(value || '').replace(/\s+/g, '')
let passed = 0
const problems = []

function check(name, condition, detail = '') {
  if (!condition) throw new Error(`FAIL  ${name}${detail ? ' — ' + detail : ''}`)
  passed += 1
  console.log(`  ✓ ${name}`)
}

function watchPage(page, label) {
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`${label}: console.error: ${message.text()}`)
  })
  page.on('pageerror', (error) => problems.push(`${label}: pageerror: ${error.message}`))
  page.on('requestfailed', (request) => {
    if (!request.url().startsWith(BASE)) return
    // 离开 PDF 阅读页或关闭内嵌框架时，浏览器会取消尚未完成的资源请求；
    // 这是正常导航行为，不是页面错误。
    const reason = request.failure()?.errorText || ''
    if (/ERR_ABORTED/i.test(reason)) return
    problems.push(`${label}: request failed: ${request.url()} (${reason})`)
  })
}

async function go(page, url, label) {
  const response = await page.goto(BASE + url, { waitUntil: 'networkidle' })
  check(`${label} 返回 HTTP 200`, response.status() === 200, String(response.status()))
  await page.waitForTimeout(80)
}

// 整页截图前先回到页首并滚动一遍，让 loading="lazy" 的真实封面临时进入视口完成加载。
async function snapshotFullPage(target, file) {
  await target.evaluate(async () => {
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    const step = Math.max(260, Math.floor(window.innerHeight * 0.75))
    for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await pause(65)
    }
    window.scrollTo(0, 0)
    await pause(120)
    await Promise.all([...document.images].map((image) => {
      if (image.complete) return Promise.resolve()
      return new Promise((resolve) => {
        image.addEventListener('load', resolve, { once: true })
        image.addEventListener('error', resolve, { once: true })
        setTimeout(resolve, 2500)
      })
    }))
    window.scrollTo(0, 0)
    await pause(120)
  })
  await target.waitForTimeout(100)
  await target.screenshot({ path: file, fullPage: true })
}

async function startPreview() {
  try {
    const existing = await fetch(BASE, { signal: AbortSignal.timeout(800) })
    if (existing.ok) return null
  } catch {
    // 没有现成的服务，正常启动。
  }
  const cli = path.join(ROOT, 'node_modules', 'vitepress', 'bin', 'vitepress.js')
  const child = spawn(
    process.execPath,
    [cli, 'preview', 'docs', '--host', '127.0.0.1', '--port', String(PORT)],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true },
  )
  let logs = ''
  child.stdout.on('data', (chunk) => { logs += chunk })
  child.stderr.on('data', (chunk) => { logs += chunk })
  for (let attempt = 0; attempt < 80; attempt += 1) {
    await sleep(250)
    if (child.exitCode !== null) break
    try {
      const response = await fetch(BASE, { signal: AbortSignal.timeout(600) })
      if (response.ok) return child
    } catch {
      // 继续等待。
    }
  }
  try { child.kill() } catch { /* ignore */ }
  throw new Error(`测试预览服务没有启动成功：\n${logs.slice(-1500)}`)
}

const server = await startPreview()
let browser

try {
  browser = await chromium.launch({ executablePath, headless: true })
  const origin = new URL(BASE).origin

  // ───────────────────────────── 桌面端主流程 ─────────────────────────────
  console.log('\n▸ 首页与页脚')
  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  })
  await desktop.grantPermissions(['clipboard-read', 'clipboard-write'], { origin })
  const page = await desktop.newPage()
  watchPage(page, 'desktop-home')
  await go(page, '/', '首页')
  check('页面标题含「学径」', (await page.title()).includes('学径'))
  check('首页只有一个主标题', (await page.locator('h1').count()) === 1)
  check('首页主标题可见', await page.locator('.home-hero h1').isVisible())
  check('首页展示三个板块入口', (await page.locator('.entry-card').count()) === 3)
  check('首页展示四条最近整理', (await page.locator('.recent-row').count()) === 4)
  const homeText = norm(await page.locator('body').innerText())
  check('首页个人笔记入口显示真实数量与页数', homeText.includes('18 份笔记 · 564 页'))
  check('首页有示例内容提示且仅指向攻略与链接', homeText.includes('攻略与链接中的示例条目仅用于演示版式') && homeText.includes('不构成真实政策'))
  const footerText = norm(await page.locator('.site-footer').innerText())
  check(
    '页脚含规定的免责声明原文',
    footerText.includes('本站仅收录个人原创笔记与公开信息索引，具体政策与截止时间以官方最新通知为准。'),
  )
  check('页脚显示网站最近更新日期', footerText.includes('网站最近更新 2026-12-18'))
  check('桌面端主导航可见', await page.locator('.primary-nav').isVisible())
  check('桌面端不显示手机菜单按钮', !(await page.locator('.menu-toggle').isVisible()))
  check('首页没有错误标记当前导航项', (await page.locator('.primary-nav [aria-current="page"]').count()) === 0)
  await snapshotFullPage(page, path.join(PREVIEW, 'desktop-home.png'))

  console.log('\n▸ 个人笔记列表：18 份真实 PDF、方向筛选与封面')
  watchPage(page, 'desktop-notes')
  await go(page, '/notes/', '笔记列表')
  check('个人笔记导航高亮', (await page.locator('.primary-nav [aria-current="page"]').innerText()) === '个人笔记')
  check('列表展示全部 18 份笔记', (await page.locator('.pdf-card').count()) === 18)
  const displayedTitles = (await page.locator('.pdf-card h2').allInnerTexts()).map(squish)
  check('18 个标题与 PDF 目录完全一致', JSON.stringify(displayedTitles) === JSON.stringify(siteContent.notes.map((note) => squish(note.title))))
  check('所有已加载的笔记卡片都带有真实封面或封面占位', await page.locator('.pdf-card .pdf-card__cover').count() === 18)
  const filterLabels = (await page.locator('.filter-chip').allInnerTexts()).map(norm)
  check(
    '四个方向筛选数量正确：全部18 / 核心9 / 数据3 / 通识6',
    filterLabels.length === 4 && filterLabels[0].startsWith('全部 18') && filterLabels[1].startsWith('档案学核心 9') && filterLabels[2].startsWith('信息与数据 3') && filterLabels[3].startsWith('管理与通识 6'),
    JSON.stringify(filterLabels),
  )
  check('列表页显示总计 564 页与最近更新', norm(await page.locator('.library__meta').innerText()).includes('共 18 份 / 564 页 / 最近更新 2026.07.25'))
  // 滚动一遍让真实封面图都加载出来，再检查 18 张都成功解码。
  await page.evaluate(async () => {
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    for (let y = 0; y <= document.documentElement.scrollHeight; y += 500) {
      window.scrollTo(0, y)
      await pause(70)
    }
    window.scrollTo(0, 0)
  })
  await page.waitForFunction(() => [...document.querySelectorAll('.pdf-card__cover img')].every((image) => image.complete && image.naturalWidth > 0), null, { timeout: 15000 })
  check('18 张 PDF 第一页真实封面全部加载成功', (await page.locator('.pdf-card__cover img').count()) === 18)
  check('第一张卡片指向真实 PDF 笔记阅读页', (await page.locator('.pdf-card').first().getAttribute('href')) === '/notes/dang-an-xue-gai-lun.html')
  check('卡片展示 PDF 页数与文件大小', norm(await page.locator('.pdf-card').first().innerText()).includes('PDF · 16 页 · 969 KB'))
  check('卡片展示最后更新日期', norm(await page.locator('.pdf-card').first().innerText()).includes('更新 2026.03.17'))
  await page.locator('.filter-chip', { hasText: '信息与数据' }).click()
  await page.waitForFunction(() => document.querySelectorAll('.pdf-card').length === 3)
  const infoTitles = (await page.locator('.pdf-card h2').allInnerTexts()).map(squish)
  check('「信息与数据」筛选剩下正确 3 份笔记', JSON.stringify(infoTitles) === JSON.stringify(['信息管理概论', '数据库原理及应用', '数据科学导论']))
  check('筛选结果全部属于所选方向', (await page.locator('.pdf-card .pill--track').allInnerTexts()).every((text) => text.trim() === '信息与数据'))
  check('被选中的筛选按钮有 aria-pressed', (await page.locator('.filter-chip', { hasText: '信息与数据' }).getAttribute('aria-pressed')) === 'true')
  check('筛选后页数合计更新为 74 页', norm(await page.locator('.library__meta').innerText()).includes('共 3 份 / 74 页'))
  await page.locator('.filter-chip', { hasText: '管理与通识' }).click()
  await page.waitForFunction(() => document.querySelectorAll('.pdf-card').length === 6)
  check('「管理与通识」筛选剩下 6 份笔记', (await page.locator('.pdf-card').count()) === 6)
  await page.locator('.filter-chip', { hasText: '档案学核心' }).click()
  await page.waitForFunction(() => document.querySelectorAll('.pdf-card').length === 9)
  check('「档案学核心」筛选剩下 9 份笔记、353 页', (await page.locator('.pdf-card').count()) === 9 && norm(await page.locator('.library__meta').innerText()).includes('共 9 份 / 353 页'))
  await page.locator('.filter-chip', { hasText: '全部' }).click()
  await page.waitForFunction(() => document.querySelectorAll('.pdf-card').length === 18)
  await page.waitForFunction(() => [...document.querySelectorAll('.pdf-card__cover img')].every((image) => image.complete && image.naturalWidth > 0), null, { timeout: 15000 })
  await snapshotFullPage(page, path.join(PREVIEW, 'desktop-notes.png'))
  await Promise.all([
    page.waitForURL('**/notes/dang-an-xue-gai-lun.html'),
    page.locator('.pdf-card').first().click(),
  ])

  console.log('\n▸ 个人笔记阅读页：固定信息、真实 PDF 与桌面阅读器')
  watchPage(page, 'desktop-note')
  await page.waitForLoadState('networkidle')
  check('笔记大标题正确', squish(await page.locator('.pdf-note__header h1').innerText()) === '档案学概论')
  check('标题上方显示 PDF 原文标记与方向', norm(await page.locator('.pdf-note__header .article-header__kicker').innerText()) === '个人笔记 · PDF 原文 档案学核心')
  check('导语显示真实页数', norm(await page.locator('.pdf-note__header .article-deck').innerText()).includes('共 16 页'))
  const meta = await page.locator('.meta-bar > div').evaluateAll((nodes) =>
    nodes.map((node) => [
      node.querySelector('dt').innerText.replace(/\s+/g, ' ').trim(),
      node.querySelector('dd').innerText.replace(/\s+/g, ' ').trim(),
    ]),
  )
  check('顶部固定信息含所属课程', meta[0][0] === '所属课程' && meta[0][1] === '档案学概论')
  check('顶部固定信息含真实整理学期', meta[1][0] === '整理学期' && meta[1][1] === '2025 秋')
  check('顶部固定信息含最后更新时间', meta[2][0] === '最后更新' && meta[2][1] === '2026.03.17')
  const actionSpec = norm(await page.locator('.pdf-actions__spec').innerText())
  check('工具区展示 PDF、页数和文件大小', actionSpec.includes('PDF') && actionSpec.includes('16 页') && actionSpec.includes('969 KB'))

  const openPdfLink = page.locator('.pdf-actions__buttons .pdf-button--primary')
  check('「在新标签页打开」指向真实 PDF 原文件', (await openPdfLink.getAttribute('href')) === '/files/notes/dang-an-xue-gai-lun.pdf')
  check('「在新标签页打开」使用 target=_blank 与安全 rel', (await openPdfLink.getAttribute('target')) === '_blank' && (await openPdfLink.getAttribute('rel')) === 'noopener noreferrer')
  const downloadLink = page.locator('.pdf-actions__buttons a[download]')
  check('「下载 PDF」指向同一个原文件并设置中文下载名', (await downloadLink.getAttribute('href')) === '/files/notes/dang-an-xue-gai-lun.pdf' && (await downloadLink.getAttribute('download')) === '档案学概论 - 个人笔记.pdf')

  check('桌面端显示内嵌 PDF 阅读器，不再显示旧 Markdown 样式', (await page.locator('.pdf-reader__frame iframe').count()) === 1 && (await page.locator('.pdf-reader__mobile').count()) === 0)
  check('旧 Markdown 笔记的目录/复制按钮等界面已移除', (await page.locator('.note-toc, .mobile-toc, .action-button, .article-body').count()) === 0)
  const iframeInfo = await page.locator('.pdf-reader__frame iframe').evaluate((node) => ({
    src: node.getAttribute('src'),
    title: node.getAttribute('title'),
    width: Math.round(node.getBoundingClientRect().width),
    height: Math.round(node.getBoundingClientRect().height),
  }))
  check('内嵌如果地址指向正确的 PDF 并带浏览器原生命令', iframeInfo.src === '/files/notes/dang-an-xue-gai-lun.pdf#view=FitH&navpanes=0&toolbar=1')
  check('内嵌 PDF 有无障碍标题且尺寸足够阅读', iframeInfo.title.includes('《档案学概论》个人笔记 PDF 在线阅读') && iframeInfo.width >= 800 && iframeInfo.height >= 600, JSON.stringify(iframeInfo))
  const pdfResponse = await fetch(BASE + '/files/notes/dang-an-xue-gai-lun.pdf')
  const pdfBytes = Buffer.from(await pdfResponse.arrayBuffer())
  check('服务器返回真实 PDF 文件（HTTP 200、application/pdf、字节数一致）', pdfResponse.status === 200 && (pdfResponse.headers.get('content-type') || '').includes('application/pdf') && pdfBytes.length === 991792 && pdfBytes.subarray(0, 5).toString('ascii') === '%PDF-')
  const pdfPopupPromise = desktop.waitForEvent('page')
  await openPdfLink.click()
  const pdfPopup = await pdfPopupPromise
  await pdfPopup.waitForLoadState('domcontentloaded').catch(() => {})
  check('点击「在新标签页打开」确实在新标签页加载 PDF', pdfPopup.url() === BASE + '/files/notes/dang-an-xue-gai-lun.pdf' || pdfPopup.url().startsWith(BASE + '/files/notes/dang-an-xue-gai-lun.pdf#'))
  await pdfPopup.close()

  const downloadPromise = page.waitForEvent('download')
  await downloadLink.click()
  const download = await downloadPromise
  check('点击「下载 PDF」触发下载并使用中文文件名', download.suggestedFilename() === '档案学概论 - 个人笔记.pdf', download.suggestedFilename())
  await download.cancel().catch(() => {})

  // 抽查一份长标题、4 页、学期为“大二春季”的笔记，确认元数据不是写死的。
  await go(page, '/notes/mao-gai.html', '毛概笔记阅读页')
  check('长标题笔记标题完整显示', squish(await page.locator('.pdf-note__header h1').innerText()) === '毛泽东思想和中国特色社会主义理论体系概论')
  check('不同笔记的学期、页数各自正确', norm(await page.locator('.meta-bar').innerText()).includes('大二春季') && norm(await page.locator('.pdf-actions__spec').innerText()).includes('4 页'))
  await go(page, '/notes/dang-an-xue-gai-lun.html', '桌面端返回档案学概论')
  // 内嵌 PDF 是浏览器原生插件渲染的。在全新页面里直接打开并等其完成首屏绘制后截图；
  // 在经历过新标签/下载的旧页面上截图，无头 Chrome 可能把插件内容丢掉。
  const previewPage = await desktop.newPage()
  await previewPage.goto(BASE + '/notes/dang-an-xue-gai-lun.html', { waitUntil: 'networkidle' })
  await previewPage.waitForTimeout(800)
  await previewPage.screenshot({ path: path.join(PREVIEW, 'desktop-note.png'), fullPage: true })
  await previewPage.close()

  console.log('\n▸ 攻略列表：固定结构、提示与分类筛选')
  watchPage(page, 'desktop-guides')
  await go(page, '/guides/', '攻略列表')
  check('攻略指南导航高亮', (await page.locator('.primary-nav [aria-current="page"]').innerText()) === '攻略指南')
  check('列表展示 2 篇示例攻略', (await page.locator('.guide-card').count()) === 2)
  const guideLabels = (await page.locator('.guide-card').first().locator('.guide-facts dt').allInnerTexts()).map(norm)
  check('攻略卡片按固定五项字段展示', JSON.stringify(guideLabels) === JSON.stringify(['适用对象', '往年大致时间', '提前准备', '操作门槛', '常见坑']))
  const guidesText = norm(await page.locator('.guide-library').innerText())
  check('攻略页提醒时间是往年参考', guidesText.includes('往年大致参考，不是官方截止时间'))
  check('每篇攻略展示最后核对日期', (await page.locator('.guide-card .guide-check').count()) === 2 && (await page.locator('.guide-card .guide-check time').first().innerText()) === '2026.12.18')
  check('示例攻略带有示例模板标记', (await page.locator('.guide-card .pill--sample').count()) === 2)
  const categoryButtons = (await page.locator('.filter-chip').allInnerTexts()).map(norm)
  check('有全部、项目申报、选课三个分类筛选', categoryButtons.length === 3 && categoryButtons.some((v) => v.startsWith('选课')) && categoryButtons.some((v) => v.startsWith('项目申报')))
  await page.locator('.filter-chip', { hasText: '选课' }).click()
  await page.waitForFunction(() => document.querySelectorAll('.guide-card').length === 1)
  check('选课分类只剩对应攻略', squish(await page.locator('.guide-card h2').innerText()) === '选课：开始前先做这三件事')
  await page.locator('.filter-chip', { hasText: '项目申报' }).click()
  await page.waitForFunction(() => document.querySelectorAll('.guide-card').length === 1)
  check('项目申报分类只剩对应攻略', (await page.locator('.guide-card h2').innerText()).includes('大创项目'))
  await page.locator('.filter-chip', { hasText: '全部' }).click()
  await page.waitForFunction(() => document.querySelectorAll('.guide-card').length === 2)
  await snapshotFullPage(page, path.join(PREVIEW, 'desktop-guides.png'))
  await page.locator('.guide-card').filter({ hasText: '选课：开始前先做这三件事' }).locator('.guide-card__more').click()
  await page.waitForURL('**/guides/xuan-ke.html')
  await page.waitForLoadState('networkidle')
  check('攻略详情大标题正确', squish(await page.locator('.guide-hero h1').innerText()) === '选课：开始前先做这三件事')
  const detailLabels = (await page.locator('.guide-facts--detail dt').allInnerTexts()).map(norm)
  check('详情页按同样固定字段展示', JSON.stringify(detailLabels) === JSON.stringify(['适用对象', '往年大致时间', '提前准备', '操作门槛', '常见坑']))
  const detailText = norm(await page.locator('.guide-detail').innerText())
  check('详情页显示最后核对日期', detailText.includes('最后核对 2026.12.18'))
  check('详情页显示信息来源与示例说明', detailText.includes('示例模板') && detailText.includes('信息来源'))
  check('攻略正文 Markdown 标题正常渲染', (await page.locator('.guide-article__body h2').count()) === 4)
  check('攻略正文包含引用和表格', (await page.locator('.guide-article__body blockquote').count()) >= 1 && (await page.locator('.guide-article__body table').count()) >= 1)
  await snapshotFullPage(page, path.join(PREVIEW, 'desktop-guide.png'))

  console.log('\n▸ 链接索引：分组、新标签打开、复制名称')
  watchPage(page, 'desktop-links')
  await desktop.route('https://www.icourse163.org/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<title>mock</title>ok' }),
  )
  await go(page, '/links/', '链接索引')
  check('链接索引导航高亮', (await page.locator('.primary-nav [aria-current="page"]').innerText()) === '链接索引')
  const groupTitles = (await page.locator('.link-group__head h2').allInnerTexts()).map(norm)
  check('链接按用途分为两组', JSON.stringify(groupTitles) === JSON.stringify(['学习平台', '校园信息']))
  check('列表展示 2 条入口', (await page.locator('.link-card').count()) === 2)
  const firstCard = page.locator('.link-card').first()
  check('网址卡片展示名称、用途、访问条件和核对日期', norm(await firstCard.innerText()).includes('中国大学MOOC') && norm(await firstCard.innerText()).includes('公开直达') && norm(await firstCard.innerText()).includes('核对于 2026.12.18'))
  const urlAnchor = firstCard.locator('h3 a')
  check('网址链接在新标签页打开且 rel 安全', (await urlAnchor.getAttribute('target')) === '_blank' && (await urlAnchor.getAttribute('rel')) === 'noopener noreferrer')
  const popupPromise = desktop.waitForEvent('page')
  await firstCard.locator('.link-action').click()
  const popup = await popupPromise
  await popup.waitForLoadState('load')
  check('点击网址按钮确实打开新标签页', popup.url().startsWith('https://www.icourse163.org/'))
  await popup.close()
  const secondCard = page.locator('.link-card').nth(1)
  check('非网址入口显示可复制的公众号卡片', (await secondCard.locator('h3 a').count()) === 0 && (await secondCard.locator('.link-action--copy').count()) === 1)
  await secondCard.locator('.link-action--copy').click()
  await page.waitForFunction(() => document.querySelector('.link-action--copy')?.innerText.includes('已复制名称'))
  const copiedName = await page.evaluate(() => navigator.clipboard.readText())
  check('一键复制写入剪贴板的是入口名称', copiedName === '学校教务处公众号（示例，请替换）')
  check('复制成功有文字反馈', (await secondCard.locator('.copy-feedback').innerText()).includes('可以打开微信搜索公众号'))
  await snapshotFullPage(page, path.join(PREVIEW, 'desktop-links.png'))
  await page.waitForTimeout(2800)
  check('复制按钮会恢复到可再次复制状态', norm(await secondCard.locator('.link-action--copy').innerText()) === '一键复制名称')
  await desktop.unroute('https://www.icourse163.org/**')

  console.log('\n▸ 全局搜索（桌面与手机，同一套功能）')
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  })
  await mobile.grantPermissions(['clipboard-read', 'clipboard-write'], { origin })
  for (const [label, context] of [['desktop', desktop], ['mobile', mobile]]) {
    const searchPage = await context.newPage()
    watchPage(searchPage, `${label}-search`)
    await go(searchPage, '/', `${label} 搜索起点`)
    check(`${label}：顶部搜索按钮可见`, await searchPage.locator('.search-trigger').isVisible())
    await searchPage.locator('.search-trigger').click()
    const input = searchPage.locator('.search-dialog__input')
    await input.waitFor({ state: 'visible' })
    await searchPage.waitForSelector('.search-suggest__try button')
    check(`${label}：搜索层打开后输入框自动聚焦`, await input.evaluate((el) => document.activeElement === el))
    check(`${label}：空搜索时显示可用建议词`, (await searchPage.locator('.search-suggest__try button').count()) === 3)
    if (label === 'desktop') await searchPage.screenshot({ path: path.join(OUT, 'final-desktop-search-empty.png') })
    else await searchPage.screenshot({ path: path.join(PREVIEW, 'mobile-search.png') })
    check(`${label}：搜索时锁定背景滚动`, await searchPage.evaluate(() => getComputedStyle(document.documentElement).overflow === 'hidden'))

    await input.fill('档案学核心')
    await searchPage.waitForFunction(() => document.querySelectorAll('.search-result').length === 9)
    check(`${label}：按方向关键词一次命中 9 份 PDF 笔记`, (await searchPage.locator('.search-result').count()) === 9)
    check(`${label}：结果按个人笔记分组`, (await searchPage.locator('.search-group__head h3').allInnerTexts()).join('|') === '个人笔记')
    check(`${label}：结果中高亮关键词`, (await searchPage.locator('.search-result mark').count()) > 0)
    if (label === 'desktop') await searchPage.screenshot({ path: path.join(OUT, 'final-desktop-search-results.png') })

    await input.fill('档案学概论')
    await searchPage.waitForFunction(() => {
      const titles = [...document.querySelectorAll('.search-result h4')].map((node) => node.innerText.replace(/\s+/g, ''))
      return titles.length === 1 && titles[0] === '档案学概论'
    })
    const noteHitText = norm(await searchPage.locator('.search-result').innerText())
    check(`${label}：可搜到 PDF 笔记标题并显示页数摘要`, noteHitText.includes('档案学概论') && noteHitText.includes('16 页') && noteHitText.includes('2025 秋'))

    await input.fill('培养方案')
    await searchPage.waitForFunction(() => {
      const titles = [...document.querySelectorAll('.search-result h4')].map((node) => node.innerText.replace(/\s+/g, ''))
      return titles.length === 1 && titles[0] === '选课：开始前先做这三件事'
    })
    check(`${label}：可搜到攻略正文中的准备事项`, (await searchPage.locator('.search-group__head h3').innerText()) === '攻略指南')

    await input.fill('中国大学MOOC')
    await searchPage.waitForFunction(() => {
      const titles = [...document.querySelectorAll('.search-result h4')].map((node) => node.innerText.replace(/\s+/g, ''))
      return titles.length === 1 && titles[0] === '中国大学MOOC'
    })
    check(`${label}：可按链接名称搜到入口`, (await searchPage.locator('.search-group__head h3').innerText()) === '链接索引')

    await input.fill('教材采购xyz不存在')
    await searchPage.waitForSelector('.search-empty')
    check(`${label}：无结果时有清楚的空状态`, (await searchPage.locator('.search-empty').innerText()).includes('没有找到'))
    await searchPage.locator('.search-empty .search-retry').click()
    await searchPage.waitForSelector('.search-suggest__try button')
    check(`${label}：清空关键词后回到建议状态`, (await input.inputValue()) === '')

    await searchPage.keyboard.press('Escape')
    await searchPage.waitForSelector('.search-layer', { state: 'detached' })
    check(`${label}：Esc 关闭搜索`, (await searchPage.locator('.search-layer').count()) === 0)
    check(`${label}：关闭后焦点回到搜索按钮`, await searchPage.evaluate(() => document.activeElement === document.querySelector('.search-trigger')))
    check(`${label}：关闭后恢复背景滚动`, await searchPage.evaluate(() => getComputedStyle(document.documentElement).overflow !== 'hidden'))

    await searchPage.keyboard.press('/')
    await searchPage.waitForSelector('.search-dialog__input')
    check(`${label}：按 / 可快捷打开搜索`, await searchPage.locator('.search-dialog__input').isVisible())
    await searchPage.keyboard.press('Escape')
    await searchPage.waitForSelector('.search-layer', { state: 'detached' })
    await searchPage.keyboard.press('Control+k')
    await searchPage.waitForSelector('.search-dialog__input')
    check(`${label}：按 Ctrl+K 也可打开搜索`, await searchPage.locator('.search-dialog__input').isVisible())
    await searchPage.locator('.search-dialog__input').fill('中国大学MOOC')
    await searchPage.waitForFunction(() => {
      const titles = [...document.querySelectorAll('.search-result h4')].map((node) => node.innerText.replace(/\s+/g, ''))
      return titles.length === 1 && titles[0] === '中国大学MOOC'
    })
    await searchPage.locator('.search-dialog__input').press('Enter')
    await searchPage.waitForURL('**/links/#link-01')
    check(`${label}：按 Enter 打开第一条结果并跳到链接锚点`, searchPage.url().endsWith('/links/#link-01'))
    await searchPage.waitForLoadState('networkidle')
    check(`${label}：定位的链接卡片存在`, (await searchPage.locator('#link-01').count()) === 1)

    await go(searchPage, '/', `${label} 搜索结果点击`)
    await searchPage.locator('.search-trigger').click()
    await searchPage.locator('.search-dialog__input').fill('培养方案')
    await searchPage.waitForFunction(() => {
      const titles = [...document.querySelectorAll('.search-result h4')].map((node) => node.innerText.replace(/\s+/g, ''))
      return titles.length === 1 && titles[0] === '选课：开始前先做这三件事'
    })
    await Promise.all([
      searchPage.waitForURL('**/guides/xuan-ke.html'),
      searchPage.locator('.search-result').click(),
    ])
    await searchPage.waitForLoadState('networkidle')
    check(`${label}：点击搜索结果进入对应攻略页面`, squish(await searchPage.locator('.guide-hero h1').innerText()) === '选课：开始前先做这三件事')
    await searchPage.close()
  }

  // ───────────────────────────── 手机端主流程 ─────────────────────────────
  console.log('\n▸ 手机端：导航、PDF 阅读降级、复制')
  const mobilePage = await mobile.newPage()
  watchPage(mobilePage, 'mobile-home')
  await go(mobilePage, '/', '手机首页')
  check('手机端隐藏桌面导航', !(await mobilePage.locator('.primary-nav').isVisible()))
  check('手机端显示菜单按钮', await mobilePage.locator('.menu-toggle').isVisible())
  await mobilePage.locator('.menu-toggle').click()
  check('点击菜单按钮展开三项导航', await mobilePage.locator('#mobile-navigation').isVisible() && (await mobilePage.locator('.mobile-nav__link').count()) === 3)
  check('展开时 aria-expanded 为 true', (await mobilePage.locator('.menu-toggle').getAttribute('aria-expanded')) === 'true')
  await mobilePage.keyboard.press('Escape')
  check('Esc 关闭手机菜单', (await mobilePage.locator('#mobile-navigation').count()) === 0)
  await mobilePage.locator('.menu-toggle').click()
  await Promise.all([
    mobilePage.waitForURL('**/notes/'),
    mobilePage.locator('.mobile-nav__link', { hasText: '个人笔记' }).click(),
  ])
  await mobilePage.waitForLoadState('networkidle')
  check('手机菜单可以跳转到笔记列表', mobilePage.url().endsWith('/notes/'))
  check('到达新页面后菜单自动收起', (await mobilePage.locator('#mobile-navigation').count()) === 0)
  await mobilePage.evaluate(async () => {
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    for (let y = 0; y <= document.documentElement.scrollHeight; y += 500) {
      window.scrollTo(0, y)
      await pause(65)
    }
    window.scrollTo(0, 0)
  })
  await mobilePage.waitForFunction(() => [...document.querySelectorAll('.pdf-card__cover img')].every((image) => image.complete && image.naturalWidth > 0), null, { timeout: 15000 })
  check('手机端 18 份 PDF 卡片与封面全部加载', (await mobilePage.locator('.pdf-card').count()) === 18 && (await mobilePage.locator('.pdf-card__cover img').count()) === 18)
  await snapshotFullPage(mobilePage, path.join(PREVIEW, 'mobile-notes.png'))

  await go(mobilePage, '/notes/dang-an-xue-gai-lun.html', '手机笔记阅读页')
  check('手机端笔记标题、固定信息完整', squish(await mobilePage.locator('.pdf-note__header h1').innerText()) === '档案学概论' && norm(await mobilePage.locator('.meta-bar').innerText()).includes('2025 秋'))
  check('手机端不自动内嵌 PDF，改用移动阅读卡片', (await mobilePage.locator('.pdf-reader__frame').count()) === 0 && (await mobilePage.locator('.pdf-reader__mobile').isVisible()))
  check('手机端显示真实封面第一页预览', await mobilePage.locator('.pdf-reader__cover img').isVisible() && (await mobilePage.locator('.pdf-reader__cover img').evaluate((image) => image.complete && image.naturalWidth > 0)))
  check('手机端阅读卡片说明微信内的打开方式', norm(await mobilePage.locator('.pdf-reader__mobile').innerText()).includes('如果微信内不能直接预览') && norm(await mobilePage.locator('.pdf-reader__mobile').innerText()).includes('在手机上阅读全文'))
  check('窄屏页首不再重复显示一组操作按钮', !(await mobilePage.locator('.pdf-actions__buttons').isVisible()))
  const mobileOpen = mobilePage.locator('.pdf-reader__mobile-actions .pdf-button--primary')
  const mobileDownload = mobilePage.locator('.pdf-reader__mobile-actions a[download]')
  check('手机端「打开 PDF 阅读」指向真实原文件并新标签打开', (await mobileOpen.getAttribute('href')) === '/files/notes/dang-an-xue-gai-lun.pdf' && (await mobileOpen.getAttribute('target')) === '_blank' && (await mobileOpen.getAttribute('rel')) === 'noopener noreferrer')
  check('手机端「下载到本机」设置正确的中文文件名', (await mobileDownload.getAttribute('href')) === '/files/notes/dang-an-xue-gai-lun.pdf' && (await mobileDownload.getAttribute('download')) === '档案学概论 - 个人笔记.pdf')
  const mobilePdfPopupPromise = mobile.waitForEvent('page')
  await mobileOpen.click()
  const mobilePdfPopup = await mobilePdfPopupPromise
  await mobilePdfPopup.waitForLoadState('domcontentloaded').catch(() => {})
  check('手机端点击打开会新开标签页请求 PDF', mobilePdfPopup.url().startsWith(BASE + '/files/notes/dang-an-xue-gai-lun.pdf'))
  await mobilePdfPopup.close()
  await snapshotFullPage(mobilePage, path.join(PREVIEW, 'mobile-note.png'))

  console.log('\n▸ 18 份 PDF 笔记详情页逐份核对（手机宽度）')
  let checkedNotes = 0
  for (const note of siteContent.notes) {
    const response = await mobilePage.goto(BASE + note.url, { waitUntil: 'networkidle' })
    assert.equal(response.status(), 200, `${note.slug} 应返回 200`)
    assert.equal(squish(await mobilePage.locator('.pdf-note__header h1').innerText()), squish(note.title), `${note.slug} 标题不符`)
    const facts = norm(await mobilePage.locator('.meta-bar').innerText())
    assert.ok(facts.includes(note.semester) && facts.includes(note.updated.replaceAll('-', '.')), `${note.slug} 学期或更新日期不符`)
    assert.equal(await mobilePage.locator('.pdf-reader__mobile-actions .pdf-button--primary').getAttribute('href'), withBaseForTest(note.pdfUrl), `${note.slug} 的 PDF 链接不符`)
    assert.equal(await mobilePage.locator('.pdf-reader__cover img').getAttribute('src'), withBaseForTest(note.coverUrl), `${note.slug} 的封面地址不符`)
    assert.ok((await mobilePage.locator('.pdf-reader__mobile-actions a[download]').getAttribute('download')).endsWith('.pdf'))
    checkedNotes += 1
  }
  check('18 份 PDF 详情页逐份可访问，标题、学期、更新日期、PDF 与封面地址全部对应', checkedNotes === 18)

  await go(mobilePage, '/links/', '手机链接页')
  await mobilePage.locator('.link-action--copy').click()
  await mobilePage.waitForFunction(() => document.querySelector('.link-action--copy')?.innerText.includes('已复制名称'))
  check('手机端一键复制公众号名称可用', (await mobilePage.evaluate(() => navigator.clipboard.readText())) === '学校教务处公众号（示例，请替换）')
  await snapshotFullPage(mobilePage, path.join(PREVIEW, 'mobile-links.png'))

  await go(mobilePage, '/', '手机端首页截图')
  await snapshotFullPage(mobilePage, path.join(PREVIEW, 'mobile-home.png'))
  await go(mobilePage, '/guides/', '手机端攻略页截图')
  await snapshotFullPage(mobilePage, path.join(PREVIEW, 'mobile-guides.png'))
  await mobilePage.close()

  // ───────────────────────────── 多宽度横向溢出扫描 ─────────────────────────────
  console.log('\n▸ 响应式扫描：320 / 360 / 375 / 390 / 768 / 1024 / 1440 px')
  const routes = ['/', '/notes/', '/guides/', '/links/', '/notes/dang-an-xue-gai-lun.html', '/notes/mao-gai.html', '/guides/xuan-ke.html', '/guides/xiang-mu-shen-bao.html']
  let scanned = 0
  for (const width of [320, 360, 375, 390, 768, 1024, 1440]) {
    const scanContext = await browser.newContext({
      viewport: { width, height: width <= 390 ? 800 : 1000 },
      reducedMotion: 'reduce',
      isMobile: width <= 390,
      hasTouch: width <= 390,
    })
    const scanPage = await scanContext.newPage()
    watchPage(scanPage, `responsive-${width}`)
    for (const route of routes) {
      const response = await scanPage.goto(BASE + route, { waitUntil: 'networkidle' })
      if (response.status() !== 200) problems.push(`${width}px ${route}: HTTP ${response.status()}`)
      const metrics = await scanPage.evaluate(() => {
        const viewport = innerWidth
        const offenders = []
        for (const element of document.querySelectorAll('header *, main *, footer *')) {
          if (element.closest('.table-wrap, pre, .sr-only, .skip-link, .search-layer, .header-anchor')) continue
          if (element.tagName === 'IFRAME') continue
          const style = getComputedStyle(element)
          if (style.display === 'none' || style.visibility === 'hidden') continue
          const rect = element.getBoundingClientRect()
          if (!rect.width && !rect.height) continue
          if (rect.right > viewport + 1 || rect.left < -1) {
            const className = typeof element.className === 'string' ? element.className : element.getAttribute('class') || ''
            offenders.push({
              tag: element.tagName.toLowerCase(),
              cls: className.split(/\s+/).slice(0, 3).join('.'),
              left: Math.round(rect.left),
              right: Math.round(rect.right),
              text: (element.textContent || '').trim().slice(0, 24),
            })
          }
        }
        return {
          viewport,
          scrollWidth: document.documentElement.scrollWidth,
          bodyScrollWidth: document.body.scrollWidth,
          h1Count: document.querySelectorAll('h1').length,
          offenders: offenders.slice(0, 5),
        }
      })
      scanned += 1
      if (metrics.scrollWidth > width || metrics.bodyScrollWidth > width) {
        problems.push(`${width}px ${route}: 页面横向溢出 scrollWidth=${metrics.scrollWidth}/${width}`)
      }
      if (metrics.offenders.length) {
        problems.push(`${width}px ${route}: 子元素越界 ${JSON.stringify(metrics.offenders)}`)
      }
      if (metrics.h1Count !== 1) problems.push(`${width}px ${route}: h1 数量 ${metrics.h1Count}，应为 1`)
    }
    check(`宽度 ${width}px：8 个页面均无横向溢出或子元素越界`, !problems.some((entry) => entry.startsWith(`${width}px `)))
    await scanContext.close()
  }
  check(`完成 ${scanned} 次响应式页面扫描`, scanned === routes.length * 7)
  check('全程没有控制台错误、未捕获异常或本地请求失败', problems.length === 0, problems.slice(0, 6).join(' | '))
} finally {
  if (browser) await browser.close()
  if (server) {
    server.kill()
    await sleep(300)
  }
}

function withBaseForTest(urlPath) {
  // 本地测试构建的 base 是 /。
  return urlPath.startsWith('/') ? urlPath : `/${urlPath}`
}

console.log(`\n浏览器验收通过：${passed} 项检查。截图在 preview/ 与 tests/output/。`)
