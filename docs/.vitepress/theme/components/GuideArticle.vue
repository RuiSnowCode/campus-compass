<script setup>
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import content from '../../data/content.json'
import { formatDate } from '../utils.js'
import SmartTitle from './SmartTitle.vue'
import UiIcon from './UiIcon.vue'

const { page } = useData()
const slug = computed(() => String(page.value.relativePath || '').split('/').pop().replace(/\.md$/i, ''))
const guide = computed(() => content.guides.find((entry) => entry.slug === slug.value))
</script>

<template>
  <div v-if="guide" class="article-page guide-article">
    <div class="shell article-topline">
      <a class="back-link" :href="withBase('/guides/')">
        <UiIcon name="arrow-left" :size="16" />
        全部攻略
      </a>
      <span class="article-topline__crumb">{{ guide.category }}</span>
    </div>

    <article class="shell guide-article__shell">
      <header class="guide-hero">
        <div class="article-header__kicker">
          <span class="pill pill--category">{{ guide.category }}</span>
          <span v-if="guide.sample" class="pill pill--sample">示例模板</span>
        </div>
        <h1><SmartTitle :text="guide.title" /></h1>
        <p class="article-deck">{{ guide.summary }}</p>
      </header>

      <section class="guide-detail" aria-label="攻略关键信息">
        <p class="guide-detail__label">先看关键信息 <span>AT A GLANCE</span></p>
        <dl class="guide-facts guide-facts--detail">
          <div>
            <dt>适用对象</dt>
            <dd>{{ guide.audience }}</dd>
          </div>
          <div>
            <dt>往年大致时间</dt>
            <dd>{{ guide.timing }}</dd>
          </div>
          <div>
            <dt>提前准备</dt>
            <dd>{{ guide.preparation }}</dd>
          </div>
          <div class="guide-facts__alert">
            <dt>操作门槛</dt>
            <dd>{{ guide.barriers }}</dd>
          </div>
          <div class="guide-facts__alert">
            <dt>常见坑</dt>
            <dd>{{ guide.pitfalls }}</dd>
          </div>
        </dl>
        <div class="guide-detail__meta">
          <p class="guide-check">
            <UiIcon name="check" :size="15" />
            <span>最后核对</span>
            <time :datetime="guide.checked">{{ formatDate(guide.checked) }}</time>
          </p>
          <p class="guide-source">
            <span>信息来源</span>
            {{ guide.source }}
            <a
              v-if="guide.sourceUrl"
              :href="guide.sourceUrl"
              target="_blank"
              rel="noopener noreferrer"
            >官方原文 <UiIcon name="arrow-up-right" :size="13" /></a>
          </p>
        </div>
      </section>

      <div class="article-body guide-article__body prose">
        <slot />
      </div>

      <footer class="article-footer">
        <a class="back-link" :href="withBase('/guides/')">
          <UiIcon name="arrow-left" :size="16" />
          返回全部攻略
        </a>
        <span>具体政策与截止时间以官方最新通知为准</span>
      </footer>
    </article>
  </div>
</template>
