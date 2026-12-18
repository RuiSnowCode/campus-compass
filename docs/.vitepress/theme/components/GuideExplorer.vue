<script setup>
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import content from '../../data/content.json'
import { formatDate, padNumber, splitIntoGroups } from '../utils.js'
import SmartTitle from './SmartTitle.vue'
import UiIcon from './UiIcon.vue'

const guides = content.guides
const activeCategory = ref('全部')
const categoryGroups = computed(() => splitIntoGroups(guides, 'category'))
const filteredGuides = computed(() => {
  if (activeCategory.value === '全部') return guides
  return guides.filter((guide) => guide.category === activeCategory.value)
})
</script>

<template>
  <div class="page-section guides-page">
    <header class="shell page-heading">
      <p class="eyebrow"><span class="eyebrow__num">02</span> CAMPUS FIELD NOTES</p>
      <h1 class="page-heading__title">攻略指南</h1>
      <p class="page-heading__lead">
        把校园里那些“早知道就好了”的事，写成能照着做的卡片。<br />
        适用对象、往年时间、准备事项、操作门槛和常见坑，一次写清。
      </p>
      <span class="page-heading__script" aria-hidden="true">Field Notes</span>
    </header>

    <section class="shell guide-library" aria-labelledby="guides-filter-title">
      <div class="library__toolbar">
        <div class="filter-group" role="group" aria-labelledby="guides-filter-title">
          <span id="guides-filter-title" class="filter-group__label">按分类</span>
          <div class="filter-chips">
            <button
              type="button"
              class="filter-chip"
              :class="{ 'is-active': activeCategory === '全部' }"
              :aria-pressed="activeCategory === '全部'"
              @click="activeCategory = '全部'"
            >
              全部 <span>{{ guides.length }}</span>
            </button>
            <button
              v-for="group in categoryGroups"
              :key="group.name"
              type="button"
              class="filter-chip"
              :class="{ 'is-active': activeCategory === group.name }"
              :aria-pressed="activeCategory === group.name"
              @click="activeCategory = group.name"
            >
              {{ group.name }} <span>{{ group.items.length }}</span>
            </button>
          </div>
        </div>
        <p class="library__meta">
          <span>共 {{ filteredGuides.length }} 篇</span>
          <span aria-hidden="true">/</span>
          <span>时间仅供参考</span>
        </p>
      </div>

      <p class="guide-disclaimer">
        <strong>先看这一句</strong>
        攻略里的日期都是往年大致参考，不是官方截止时间。办事前请查阅本校当年最新通知，并留意每篇的“最后核对”日期。
      </p>

      <div v-if="filteredGuides.length" class="guide-grid" aria-live="polite">
        <article v-for="(guide, index) in filteredGuides" :key="guide.slug" class="guide-card">
          <header class="guide-card__header">
            <div class="guide-card__tags">
              <span class="pill pill--category">{{ guide.category }}</span>
              <span v-if="guide.sample" class="pill pill--sample">示例模板</span>
              <span class="guide-card__num">GUIDE / {{ padNumber(index + 1) }}</span>
            </div>
            <h2>
              <a :href="withBase(guide.url)"><SmartTitle :text="guide.title" /></a>
            </h2>
            <p class="guide-card__summary">{{ guide.summary }}</p>
          </header>

          <dl class="guide-facts">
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

          <footer class="guide-card__foot">
            <div class="guide-check">
              <UiIcon name="check" :size="15" />
              <span>最后核对</span>
              <time :datetime="guide.checked">{{ formatDate(guide.checked) }}</time>
            </div>
            <a class="guide-card__more" :href="withBase(guide.url)">
              查看完整步骤
              <UiIcon name="arrow-right" :size="16" />
            </a>
          </footer>
          <p class="guide-card__source">
            <span>信息来源</span>
            {{ guide.source }}
          </p>
        </article>
      </div>
      <p v-else class="empty-state">
        这个分类下暂时还没有攻略。可以切换到其他分类，或在 <code>docs/guides/</code> 里按模板添加一篇。
      </p>
    </section>
  </div>
</template>
