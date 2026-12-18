import { defineConfig } from 'vitepress'

// GitHub Actions 会把 BASE_PATH 设为 “/<仓库名>/”；
// 本地开发或绑定自定义域名时默认使用根路径 “/”。
const envBase = process.env.BASE_PATH || '/'
const base = `/${envBase.replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/')

export default defineConfig({
  base,
  lang: 'zh-CN',
  title: '学径',
  titleTemplate: ':title · 学径',
  description: '学径：面向档案学专业同学的个人学习与校园信息导航。',
  appearance: false,
  lastUpdated: false,
  cleanUrls: false,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}favicon.svg` }],
    ['meta', { name: 'theme-color', content: '#f4f1e8' }],
    ['meta', { name: 'format-detection', content: 'telephone=no' }],
  ],
  markdown: {
    theme: 'github-light',
    // 让 VitePress 把二级、三级标题提取到 page.headers，供阅读页目录使用。
    headers: { level: [2, 3] },
    config(md) {
      // 所有 Markdown 表格自动套一层可横向滚动容器：
      // 窄屏时只有表格自身横滑，页面本身不会出现横向溢出。
      const rules = md.renderer.rules
      rules.table_open = (tokens, idx, options, _env, self) => {
        return '<div class="table-wrap">\n' + self.renderToken(tokens, idx, options)
      }
      rules.table_close = (tokens, idx, options, _env, self) => {
        return self.renderToken(tokens, idx, options) + '</div>\n'
      }
    },
  },
  vite: {
    server: {
      fs: {
        allow: ['..'],
      },
    },
  },
})
