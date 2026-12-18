<script setup>
import { withBase } from 'vitepress'
import content from '../../data/content.json'

const year = (content.lastUpdated || '').slice(0, 4)
const navItems = [
  { label: '个人笔记', href: '/notes/' },
  { label: '攻略指南', href: '/guides/' },
  { label: '链接索引', href: '/links/' },
]
</script>

<template>
  <footer class="site-footer">
    <div class="shell footer-top">
      <a class="footer-brand" :href="withBase('/')" aria-label="学径 · 回到首页">
        <span class="footer-brand__mark" aria-hidden="true">径</span>
        <span>
          <strong>学径</strong>
          <small>学习与校园导航</small>
        </span>
      </a>
      <nav class="footer-nav" aria-label="页脚导航">
        <a v-for="item in navItems" :key="item.href" :href="withBase(item.href)">{{ item.label }}</a>
      </nav>
    </div>

    <div class="shell footer-main">
      <div class="footer-note">
        <p class="eyebrow eyebrow--light">A NOTE BEFORE YOU GO</p>
        <p class="footer-motto">知所从来，<em>方明所往。</em></p>
        <p class="footer-disclaimer">本站仅收录个人原创笔记与公开信息索引，具体政策与截止时间以官方最新通知为准。</p>
      </div>
      <dl class="footer-meta">
        <div>
          <dt>网站最近更新</dt>
          <dd><time :datetime="content.lastUpdated">{{ content.lastUpdated }}</time></dd>
        </div>
        <div>
          <dt>站点形态</dt>
          <dd>纯静态 · 无需登录</dd>
        </div>
      </dl>
    </div>

    <div class="shell footer-bottom">
      <span>© {{ year }} 学径</span>
      <span>学习笔记 · 校园导航 · GitHub Pages</span>
    </div>
  </footer>
</template>
