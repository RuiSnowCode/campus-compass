<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useData, withBase } from 'vitepress'
import content from '../../data/content.json'
import { formatDate } from '../utils.js'
import SmartTitle from './SmartTitle.vue'
import UiIcon from './UiIcon.vue'

const { page } = useData()
const canEmbed = ref(false)

const slug = computed(() => String(page.value.relativePath || '').split('/').pop().replace(/\.md$/i, ''))
const note = computed(() => content.notes.find((entry) => entry.slug === slug.value))

const pdfUrl = computed(() => (note.value ? withBase(note.value.pdfUrl) : ''))
const iframeSrc = computed(() =>
  note.value ? `${withBase(note.value.pdfUrl)}#view=FitH&navpanes=0&toolbar=1` : '',
)
const downloadName = computed(() => `${note.value?.title || '个人笔记'} - 个人笔记.pdf`)

let mediaQuery = null
function updateEmbedMode() {
  canEmbed.value = Boolean(mediaQuery?.matches)
}

onMounted(() => {
  // 窄屏 / 微信内置浏览器对内嵌 PDF 支持不稳定：显示封面 + 打开/下载按钮；
  // 桌面和平板宽屏则用浏览器原生的 PDF 阅读器内嵌显示。
  mediaQuery = window.matchMedia('(min-width: 820px)')
  updateEmbedMode()
  mediaQuery.addEventListener?.('change', updateEmbedMode)
})

onBeforeUnmount(() => {
  mediaQuery?.removeEventListener?.('change', updateEmbedMode)
})
</script>

<template>
  <div v-if="note" class="article-page pdf-note-page">
    <div class="shell article-topline">
      <a class="back-link" :href="withBase('/notes/')">
        <UiIcon name="arrow-left" :size="16" />
        全部笔记
      </a>
      <span class="article-topline__crumb">{{ note.track }} / {{ note.course }}</span>
    </div>

    <article class="shell pdf-note">
      <header class="pdf-note__header article-header">
        <div class="article-header__kicker">
          <span class="kicker">个人笔记 · PDF 原文</span>
          <span
            class="pill pill--track"
            :class="{
              'is-core': note.track === '档案学核心',
              'is-data': note.track === '信息与数据',
              'is-general': note.track === '管理与通识',
            }"
          >{{ note.track }}</span>
        </div>
        <h1><SmartTitle :text="note.title" /></h1>
        <p class="article-deck">保留整理时的原始 PDF 排版，共 {{ note.pages }} 页。可在线阅读，也可以下载到本机。</p>
        <dl class="meta-bar">
          <div>
            <dt>所属课程</dt>
            <dd>{{ note.course }}</dd>
          </div>
          <div>
            <dt>整理学期</dt>
            <dd>{{ note.semester }}</dd>
          </div>
          <div>
            <dt>最后更新</dt>
            <dd><time :datetime="note.updated">{{ formatDate(note.updated) }}</time></dd>
          </div>
        </dl>
        <div class="pdf-actions">
          <div class="pdf-actions__spec">
            <span class="pdf-badge">PDF</span>
            <span>{{ note.pages }} 页</span>
            <span aria-hidden="true">·</span>
            <span>{{ note.sizeLabel }}</span>
          </div>
          <div class="pdf-actions__buttons">
            <a
              class="pdf-button pdf-button--primary"
              :href="pdfUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              <UiIcon name="arrow-up-right" :size="16" />
              在新标签页打开
            </a>
            <a class="pdf-button" :href="pdfUrl" :download="downloadName">
              下载 PDF
            </a>
          </div>
        </div>
      </header>

      <section class="pdf-reader" aria-labelledby="pdf-reader-title">
        <div class="pdf-reader__head">
          <h2 id="pdf-reader-title">在线阅读 <span>PDF VIEWER</span></h2>
          <p v-if="canEmbed">如果下方没有显示，请点「在新标签页打开」。</p>
        </div>

        <div v-if="canEmbed" class="pdf-reader__frame">
          <iframe :src="iframeSrc" :title="`《${note.title}》个人笔记 PDF 在线阅读`" />
        </div>

        <div v-else class="pdf-reader__mobile">
          <div class="pdf-reader__cover">
            <img
              v-if="note.coverUrl"
              :src="withBase(note.coverUrl)"
              :alt="`《${note.title}》个人笔记第一页预览`"
              width="720"
              height="1019"
            />
            <div v-else class="pdf-card__cover-fallback" aria-hidden="true">
              <span>PDF</span>
              <strong>{{ note.title.slice(0, 2) }}</strong>
            </div>
          </div>
          <div class="pdf-reader__mobile-copy">
            <p class="pdf-reader__mobile-label">第一页预览</p>
            <h3>在手机上阅读全文</h3>
            <p>如果微信内不能直接预览，可以点「打开 PDF 阅读」在新页面查看，或下载后用手机 PDF 阅读器打开。</p>
            <div class="pdf-reader__mobile-actions">
              <a
                class="pdf-button pdf-button--primary"
                :href="pdfUrl"
                target="_blank"
                rel="noopener noreferrer"
              >
                打开 PDF 阅读
                <UiIcon name="arrow-up-right" :size="16" />
              </a>
              <a class="pdf-button" :href="pdfUrl" :download="downloadName">
                下载到本机
              </a>
            </div>
          </div>
        </div>
      </section>

      <footer class="article-footer">
        <a class="back-link" :href="withBase('/notes/')">
          <UiIcon name="arrow-left" :size="16" />
          返回全部笔记
        </a>
        <span>最后更新 {{ formatDate(note.updated) }}</span>
      </footer>
    </article>
  </div>
</template>
