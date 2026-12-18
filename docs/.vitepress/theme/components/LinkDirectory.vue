<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import content from '../../data/content.json'
import { copyToClipboard, formatDate, padNumber, splitIntoGroups } from '../utils.js'
import SmartTitle from './SmartTitle.vue'
import UiIcon from './UiIcon.vue'

const numberedLinks = content.links.map((link, index) => ({ ...link, number: index + 1 }))
const groups = computed(() => splitIntoGroups(numberedLinks, 'group'))
const latestChecked = computed(() =>
  [...content.links].map((link) => link.checked).sort().at(-1) || '',
)

const copyState = ref({ id: '', status: '' })
let resetTimer = null

async function copyName(link) {
  const ok = await copyToClipboard(link.entry)
  copyState.value = { id: link.id, status: ok ? 'copied' : 'error' }
  if (resetTimer) clearTimeout(resetTimer)
  resetTimer = setTimeout(() => {
    copyState.value = { id: '', status: '' }
  }, 2600)
}

onBeforeUnmount(() => {
  if (resetTimer) clearTimeout(resetTimer)
})
</script>

<template>
  <div class="page-section links-page">
    <header class="shell page-heading">
      <p class="eyebrow"><span class="eyebrow__num">03</span> THE DIRECTORY</p>
      <h1 class="page-heading__title">链接索引</h1>
      <p class="page-heading__lead">
        按用途分组的常用公开入口地图。只做索引和跳转，不托管大文件。<br />
        网址在新标签页打开；公众号等非网址入口，点一下就能复制名称。
      </p>
      <span class="page-heading__script" aria-hidden="true">Directory</span>
    </header>

    <div class="shell link-library">
      <div class="library__toolbar link-library__summary">
        <p class="library__meta">
          <span>{{ content.counts.linkGroups }} 个用途分组</span>
          <span aria-hidden="true">/</span>
          <span>{{ content.counts.links }} 条入口</span>
        </p>
        <p class="library__meta">
          <span>最近核对 {{ formatDate(latestChecked) }}</span>
        </p>
      </div>

      <section
        v-for="group in groups"
        :key="group.name"
        class="link-group"
        :aria-labelledby="'group-' + group.name"
      >
        <header class="link-group__head">
          <h2 :id="'group-' + group.name">{{ group.name }}</h2>
          <span class="link-group__rule" aria-hidden="true"></span>
          <span class="link-group__count">{{ group.items.length }} 条入口</span>
        </header>

        <div class="link-grid">
          <article v-for="link in group.items" :id="link.id" :key="link.id" class="link-card">
            <div class="link-card__top">
              <span class="link-card__num">ENTRY / {{ padNumber(link.number) }}</span>
              <div class="link-card__tags">
                <span v-for="access in link.access" :key="access" class="pill pill--access">{{ access }}</span>
              </div>
            </div>

            <h3 v-if="link.isUrl">
              <a :href="link.url" target="_blank" rel="noopener noreferrer">
                <SmartTitle :text="link.name" />
                <UiIcon name="arrow-up-right" :size="17" />
              </a>
            </h3>
            <h3 v-else><SmartTitle :text="link.name" /></h3>

            <p class="link-card__desc">{{ link.description }}</p>

            <div class="link-card__foot">
              <span class="link-card__checked">
                <UiIcon name="check" :size="14" />
                核对于 <time :datetime="link.checked">{{ formatDate(link.checked) }}</time>
              </span>
              <a
                v-if="link.isUrl"
                class="link-action"
                :href="link.url"
                target="_blank"
                rel="noopener noreferrer"
                :aria-label="`在新标签页打开 ${link.name}`"
              >
                打开网站
                <UiIcon name="arrow-up-right" :size="15" />
              </a>
              <button
                v-else
                type="button"
                class="link-action link-action--copy"
                :class="{ 'is-copied': copyState.id === link.id && copyState.status === 'copied' }"
                :aria-label="`复制公众号名称：${link.entry}`"
                @click="copyName(link)"
              >
                <UiIcon :name="copyState.id === link.id && copyState.status === 'copied' ? 'check' : 'copy'" :size="15" />
                {{
                  copyState.id === link.id
                    ? copyState.status === 'copied'
                      ? '已复制名称'
                      : '复制失败，请重试'
                    : '一键复制名称'
                }}
              </button>
            </div>

            <p
              v-if="!link.isUrl && copyState.id === link.id"
              class="copy-feedback"
              :class="'is-' + copyState.status"
              role="status"
              aria-live="polite"
            >
              {{
                copyState.status === 'copied'
                  ? `已复制「${link.entry}」，可以打开微信搜索公众号。`
                  : '复制没有成功，请长按或手动选择名称复制。'
              }}
            </p>
          </article>
        </div>
      </section>

      <p class="link-library__note">
        <span>最后提醒</span>
        这里只负责指路。官网、学习平台与公众号的具体功能、访问条件和账号名称可能调整，请以官方页面显示为准。
      </p>
    </div>
  </div>
</template>
