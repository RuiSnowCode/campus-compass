<script setup>
import { computed } from 'vue'
import { withBase } from 'vitepress'
import content from '../../data/content.json'
import { formatDate } from '../utils.js'
import SmartTitle from './SmartTitle.vue'
import UiIcon from './UiIcon.vue'

const { counts, lastUpdated } = content

const recent = computed(() => {
  const items = [
    ...content.notes.map((note) => ({
      type: 'note',
      typeLabel: '个人笔记',
      title: note.title,
      summary: note.summary,
      tag: note.course,
      date: note.updated,
      href: note.url,
    })),
    ...content.guides.map((guide) => ({
      type: 'guide',
      typeLabel: '攻略指南',
      title: guide.title,
      summary: guide.summary,
      tag: guide.category,
      date: guide.checked,
      href: guide.url,
    })),
  ]
  return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4)
})

const entries = computed(() => [
  {
    key: 'notes',
    num: '01',
    icon: 'book',
    label: '个人笔记',
    en: 'THE NOTEBOOK',
    description: '按课程归档的个人笔记 PDF。原文保持原样，可以在线翻阅，也可以下载留存。',
    meta: `${counts.notes} 份笔记 · ${counts.notePages} 页`,
    href: '/notes/',
  },
  {
    key: 'guides',
    num: '02',
    icon: 'compass',
    label: '攻略指南',
    en: 'CAMPUS FIELD NOTES',
    description: '选课、项目申报等校园事务的实操卡片。把适用对象、时间参考和常见坑一次写清楚。',
    meta: `${counts.guides} 篇指南 · ${counts.categories} 个分类`,
    href: '/guides/',
  },
  {
    key: 'links',
    num: '03',
    icon: 'link',
    label: '链接索引',
    en: 'THE DIRECTORY',
    description: '常用公开入口的地图。网址直接打开新标签页，公众号名称可以一键复制。',
    meta: `${counts.links} 条入口 · ${counts.linkGroups} 个分组`,
    href: '/links/',
  },
])
</script>

<template>
  <div class="home-page">
    <section class="home-hero">
      <div class="shell home-hero__grid">
        <div class="home-hero__copy">
          <p class="eyebrow"><span class="eyebrow__line" aria-hidden="true"></span>ARCHIVAL STUDIES · STUDY &amp; CAMPUS</p>
          <h1>把学过的东西，<br /><em>放在找得到的地方。</em></h1>
          <p class="home-hero__lead">
            写给档案学专业的学弟学妹：原创课程笔记、校园事务攻略与常用公开入口，收在这一条小径上。
          </p>
          <div class="home-hero__actions">
            <a class="button button--ink" :href="withBase('/notes/')">
              开始读笔记
              <UiIcon name="arrow-right" :size="17" />
            </a>
            <a class="text-link" :href="withBase('/guides/')">
              查校园攻略
              <UiIcon name="arrow-right" :size="16" />
            </a>
          </div>
        </div>

        <aside class="index-board" aria-label="站内速览">
          <div class="index-board__head">
            <span>站内速览</span>
            <span>INDEX / {{ (lastUpdated || '').slice(0, 4) }}</span>
          </div>
          <a class="index-board__row" :href="withBase('/notes/')">
            <span class="index-board__num">01</span>
            <span class="index-board__name">个人笔记<small>NOTEBOOK</small></span>
            <span class="index-board__count">{{ counts.notes }}<small>份</small></span>
            <UiIcon name="arrow-right" :size="17" />
          </a>
          <a class="index-board__row" :href="withBase('/guides/')">
            <span class="index-board__num">02</span>
            <span class="index-board__name">攻略指南<small>FIELD NOTES</small></span>
            <span class="index-board__count">{{ counts.guides }}<small>篇</small></span>
            <UiIcon name="arrow-right" :size="17" />
          </a>
          <a class="index-board__row" :href="withBase('/links/')">
            <span class="index-board__num">03</span>
            <span class="index-board__name">链接索引<small>DIRECTORY</small></span>
            <span class="index-board__count">{{ counts.links }}<small>条</small></span>
            <UiIcon name="arrow-right" :size="17" />
          </a>
          <div class="index-board__foot">
            <span>最近整理</span>
            <time :datetime="lastUpdated">{{ formatDate(lastUpdated) }}</time>
          </div>
        </aside>
      </div>
    </section>

    <section class="shell home-sections" aria-labelledby="home-sections-title">
      <header class="section-heading">
        <p class="eyebrow">THREE WAYS IN</p>
        <h2 id="home-sections-title">三个入口，各管一件事。</h2>
        <p>不知道该从哪儿开始？按你此刻要解决的问题选。</p>
      </header>
      <div class="entry-grid">
        <a v-for="entry in entries" :key="entry.href" class="entry-card" :class="'entry-card--' + entry.key" :href="withBase(entry.href)">
          <div class="entry-card__top">
            <span class="entry-card__icon"><UiIcon :name="entry.icon" :size="22" /></span>
            <span class="entry-card__num">{{ entry.num }}</span>
          </div>
          <p class="entry-card__en">{{ entry.en }}</p>
          <h3>{{ entry.label }}</h3>
          <p class="entry-card__desc">{{ entry.description }}</p>
          <div class="entry-card__foot">
            <span>{{ entry.meta }}</span>
            <span class="entry-card__go">进入 <UiIcon name="arrow-right" :size="15" /></span>
          </div>
        </a>
      </div>
    </section>

    <section class="shell home-recent" aria-labelledby="home-recent-title">
      <header class="section-heading section-heading--split">
        <div>
          <p class="eyebrow">RECENTLY FILED</p>
          <h2 id="home-recent-title">最近整理</h2>
        </div>
        <a class="text-link" :href="withBase('/notes/')">全部笔记 <UiIcon name="arrow-right" :size="16" /></a>
      </header>
      <div class="recent-list">
        <a v-for="item in recent" :key="item.href" class="recent-row" :href="withBase(item.href)">
          <div class="recent-row__meta">
            <span class="recent-row__type">{{ item.typeLabel }}</span>
            <time :datetime="item.date">{{ formatDate(item.date) }}</time>
          </div>
          <div class="recent-row__main">
            <h3><SmartTitle :text="item.title" /></h3>
            <p>{{ item.summary }}</p>
          </div>
          <div class="recent-row__side">
            <span class="tag">{{ item.tag }}</span>
            <UiIcon name="arrow-up-right" :size="18" />
          </div>
        </a>
      </div>
    </section>

    <div v-if="content.hasSamples" class="shell">
      <p class="sample-strip">
        <span class="sample-strip__label">示例内容</span>
        <span class="sample-strip__copy">攻略与链接中的示例条目仅用于演示版式，不构成真实政策、截止时间或官方入口。确认后请替换为你自己的真实内容；示例攻略请同时移除 <code>sample: true</code> 标记。</span>
      </p>
    </div>
  </div>
</template>
