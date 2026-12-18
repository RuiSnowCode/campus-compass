<script setup>
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import content from '../../data/content.json'
import { formatDate, padNumber } from '../utils.js'
import SmartTitle from './SmartTitle.vue'
import UiIcon from './UiIcon.vue'

const activeTrack = ref('全部')
const notes = content.notes.map((note, index) => ({ ...note, number: index + 1 }))

const tracks = computed(() => [
  { name: '全部', count: notes.length },
  ...content.trackOrder
    .map((name) => ({ name, count: notes.filter((note) => note.track === name).length }))
    .filter((track) => track.count > 0),
])

const filteredNotes = computed(() =>
  activeTrack.value === '全部' ? notes : notes.filter((note) => note.track === activeTrack.value),
)

const filteredPages = computed(() => filteredNotes.value.reduce((sum, note) => sum + note.pages, 0))
const latestUpdated = computed(() =>
  filteredNotes.value.map((note) => note.updated).sort().at(-1) || '',
)
</script>

<template>
  <div class="page-section notes-page">
    <header class="shell page-heading">
      <p class="eyebrow"><span class="eyebrow__num">01</span> THE NOTEBOOK</p>
      <h1 class="page-heading__title">个人笔记</h1>
      <p class="page-heading__lead">
        按课程整理的 {{ content.counts.notes }} 份个人笔记，原文保持 PDF 原样。<br />
        按学习方向筛选，点开即可在线阅读；每一份都可以在新标签页打开或下载留存。
      </p>
      <span class="page-heading__script" aria-hidden="true">Notebook</span>
    </header>

    <section class="shell library" aria-labelledby="notes-filter-title">
      <div class="library__toolbar">
        <div class="filter-group" role="group" aria-labelledby="notes-filter-title">
          <span id="notes-filter-title" class="filter-group__label">按方向</span>
          <div class="filter-chips">
            <button
              v-for="track in tracks"
              :key="track.name"
              type="button"
              class="filter-chip"
              :class="{ 'is-active': activeTrack === track.name }"
              :aria-pressed="activeTrack === track.name"
              @click="activeTrack = track.name"
            >
              {{ track.name }} <span>{{ track.count }}</span>
            </button>
          </div>
        </div>
        <p class="library__meta">
          <span>共 {{ filteredNotes.length }} 份</span>
          <span aria-hidden="true">/</span>
          <span>{{ filteredPages }} 页</span>
          <span aria-hidden="true">/</span>
          <span>最近更新 {{ formatDate(latestUpdated) }}</span>
        </p>
      </div>

      <div v-if="filteredNotes.length" class="pdf-grid" aria-live="polite">
        <a
          v-for="note in filteredNotes"
          :key="note.slug"
          class="pdf-card"
          :href="withBase(note.url)"
        >
          <div class="pdf-card__cover">
            <img
              v-if="note.coverUrl"
              :src="withBase(note.coverUrl)"
              :alt="`《${note.title}》个人笔记第一页预览`"
              width="720"
              height="1019"
              loading="lazy"
              decoding="async"
            />
            <div v-else class="pdf-card__cover-fallback" aria-hidden="true">
              <span>PDF</span>
              <strong>{{ note.title.slice(0, 2) }}</strong>
            </div>
          </div>
          <div class="pdf-card__body">
            <div class="pdf-card__top">
              <span
                class="pill pill--track"
                :class="{
                  'is-core': note.track === '档案学核心',
                  'is-data': note.track === '信息与数据',
                  'is-general': note.track === '管理与通识',
                }"
              >{{ note.track }}</span>
              <span class="pdf-card__num">N° {{ padNumber(note.number) }}</span>
            </div>
            <h2><SmartTitle :text="note.title" /></h2>
            <p class="pdf-card__info">PDF · {{ note.pages }} 页 · {{ note.sizeLabel }}</p>
            <div class="pdf-card__foot">
              <span>更新 {{ formatDate(note.updated) }}</span>
              <span class="pdf-card__cta">打开阅读 <UiIcon name="arrow-right" :size="16" /></span>
            </div>
          </div>
        </a>
      </div>
      <p v-else class="empty-state">
        这个方向下暂时还没有笔记。可以切换到其他方向，或在 <code>content/notes-catalog.md</code> 里添加新的 PDF 条目。
      </p>
    </section>
  </div>
</template>
