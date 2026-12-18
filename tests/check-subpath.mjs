// 验证 GitHub Pages 项目路径（/仓库名/）下的部署：资源、导航、搜索索引都必须带 base。
// 用法：npm run test:subpath（脚本结束时会恢复成根路径的普通构建）
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'docs', '.vitepress', 'dist')
const VITEPRESS_CLI = path.join(ROOT, 'node_modules', 'vitepress', 'bin', 'vitepress.js')
const BASE_PATH = '/campus-compass/'
const ORIGIN = 'http://127.0.0.1:4318'

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
].filter(Boolean)
const executablePath = chromeCandidates.find((candidate) => fs.existsSync(candidate))
assert.ok(executablePath, '没有找到可用于测试的 Chrome / Edge')

function build(basePath) {
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-content.mjs')], {
    cwd: ROOT,
    stdio: 'inherit',
  })
  execFileSync(process.execPath, [VITEPRESS_CLI, 'build', 'docs'], {
    cwd: ROOT,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, BASE_PATH: basePath },
  })
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

function startStaticServer() {
  const server = http.createServer((request, response) => {
    let pathname
    try {
      pathname = decodeURIComponent(new URL(request.url, ORIGIN).pathname)
    } catch {
      response.writeHead(400).end('Bad Request')
      return
    }
    // 模拟 GitHub Pages 项目站点：只有 /campus-compass/ 下才有内容。
    if (!pathname.startsWith(BASE_PATH)) {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('not under project base')
      return
    }
    let relative = pathname.slice(BASE_PATH.length)
    if (!relative || pathname.endsWith('/')) relative += 'index.html'
    const file = path.join(DIST, relative)
    if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('not found')
      return
    }
    response.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' })
    fs.createReadStream(file).pipe(response)
  })
  return new Promise((resolve) => server.listen(4318, '127.0.0.1', () => resolve(server)))
}

let server
let browser
let failed = null
try {
  build(BASE_PATH)
  server = await startStaticServer()
  browser = await chromium.launch({ executablePath, headless: true })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: ORIGIN })
  const page = await context.newPage()
  const problems = []
  const indexRequests = []
  page.on('console', (message) => { if (message.type() === 'error') problems.push(message.text()) })
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('requestfailed', (request) => problems.push(`request failed ${request.url()}`))
  page.on('response', (response) => {
    if (response.url().includes('search-index.json')) indexRequests.push({ url: response.url(), status: response.status() })
  })

  const rootUrl = ORIGIN + BASE_PATH
  let response = await page.goto(rootUrl, { waitUntil: 'networkidle' })
  assert.equal(response.status(), 200)
  assert.ok((await page.title()).includes('学径'))
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(243, 239, 229)', '样式应以带 base 的路径加载')
  assert.equal(await page.locator('.entry-card').first().getAttribute('href'), `${BASE_PATH}notes/`)
  assert.equal(await page.locator('.brand').getAttribute('href'), BASE_PATH)
  assert.equal(await page.locator('.primary-nav__link').first().getAttribute('href'), `${BASE_PATH}notes/`)
  assert.equal(await page.locator('.footer-nav a').first().getAttribute('href'), `${BASE_PATH}notes/`)
  console.log('  ✓ /campus-compass/ 首页、样式、导航链接都带 base')

  await Promise.all([page.waitForURL(`${ORIGIN}${BASE_PATH}notes/`), page.locator('.entry-card').first().click()])
  await page.waitForLoadState('networkidle')
  assert.equal(await page.locator('.pdf-card').count(), 18)
  assert.ok(await page.locator('.pdf-card').first().isVisible())
  assert.equal(await page.locator('.pdf-card').first().getAttribute('href'), `${BASE_PATH}notes/dang-an-xue-gai-lun.html`)
  await Promise.all([page.waitForURL('**/notes/dang-an-xue-gai-lun.html'), page.locator('.pdf-card').first().click()])
  await page.waitForLoadState('networkidle')
  assert.equal((await page.locator('.pdf-note__header h1').innerText()).replace(/\s+/g, ''), '档案学概论')
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(243, 239, 229)')
  await page.evaluate(() => document.fonts.ready)
  assert.ok(await page.evaluate(() => document.fonts.check('600 24px "Noto Serif SC"', '档案学概论')), '中文标题子集字体应随子路径正常加载')
  assert.ok(await page.evaluate(() => document.fonts.check('500 24px "Cormorant Garamond"', 'Notebook')), '拉丁展示字体应随子路径正常加载')
  assert.ok(await page.locator('.pdf-reader__mobile').isVisible())
  assert.equal(await page.locator('.pdf-reader__frame').count(), 0)
  assert.equal(await page.locator('.pdf-reader__cover img').getAttribute('src'), `${BASE_PATH}files/covers/dang-an-xue-gai-lun.webp`)
  const mobilePdfHref = await page.locator('.pdf-reader__mobile-actions .pdf-button--primary').getAttribute('href')
  assert.equal(mobilePdfHref, `${BASE_PATH}files/notes/dang-an-xue-gai-lun.pdf`)
  const basePdf = await fetch(ORIGIN + mobilePdfHref)
  assert.equal(basePdf.status, 200)
  assert.ok((basePdf.headers.get('content-type') || '').includes('application/pdf'))
  assert.equal(Buffer.from(await basePdf.arrayBuffer()).subarray(0, 5).toString('ascii'), '%PDF-')
  console.log('  ✓ 子路径下 18 份 PDF 列表、详情、封面与移动端 PDF 阅读入口都带 base 且原文件可访问')

  await page.goto(rootUrl + 'links/', { waitUntil: 'networkidle' })
  assert.equal(page.url(), `${ORIGIN}${BASE_PATH}links/`)
  const urlLink = page.locator('.link-card h3 a').first()
  assert.equal(await urlLink.getAttribute('href'), 'https://www.icourse163.org/')
  await page.locator('.link-action--copy').click()
  await page.waitForFunction(() => document.querySelector('.link-action--copy')?.innerText.includes('已复制名称'))
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '学校教务处公众号（示例，请替换）')
  console.log('  ✓ 子路径下链接页与复制名称正常')

  await page.goto(rootUrl, { waitUntil: 'networkidle' })
  await page.locator('.search-trigger').click()
  await page.locator('.search-dialog__input').fill('中国大学MOOC')
  await page.waitForFunction(() => document.querySelectorAll('.search-result').length === 1)
  assert.equal(indexRequests.length, 1)
  assert.equal(indexRequests[0].url, `${ORIGIN}${BASE_PATH}search-index.json`)
  assert.equal(indexRequests[0].status, 200)
  const resultHref = await page.locator('.search-result').first().getAttribute('href')
  assert.equal(resultHref, `${BASE_PATH}links/#link-01`)
  await Promise.all([page.waitForURL('**/campus-compass/links/#link-01'), page.locator('.search-result').click()])
  await page.waitForLoadState('networkidle')
  assert.equal(await page.locator('#link-01').count(), 1)
  assert.equal(problems.length, 0, problems.join(' | '))
  console.log('  ✓ 子路径下全局搜索能从带 base 的地址加载索引并正确打开结果')
  console.log('\nGitHub Pages 子路径验收通过（/campus-compass/）。')
} catch (error) {
  failed = error
  console.error(error)
} finally {
  if (browser) await browser.close()
  if (server) await new Promise((resolve) => server.close(resolve))
  // 恢复成根路径构建，方便继续本地 preview / 截图。
  try { build('/') } catch (error) { console.error('恢复根路径构建失败：', error) }
}

if (failed) process.exit(1)
