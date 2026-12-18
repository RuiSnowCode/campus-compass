<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { withBase } from 'vitepress'
import { closeSearch, isSearchOpen } from '../searchState.js'
import UiIcon from './UiIcon.vue'

const query = ref('')
const indexItems = ref([])
const loadState = ref('idle')
const activeIndex = ref(0)
const inputEl = ref(null)
const dialogEl = ref(null)
let lastFocused = null
let previousHtmlOverflow = ''
let previousBodyOverflow = ''

const sectionOrder = [
  { type: 'note', label: '个人笔记', en: 'NOTEBOOK' },
  { type: 'guide', label: '攻略指南', en: 'FIELD NOTES' },
  { type: 'link', label: '链接索引', en: 'DIRECTORY' },
]

const tokens = computed(() =>
  query.value
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean),
)

const suggestions = computed(() => {
  if (!indexItems.value.length) return []
  return sectionOrder
    .map((section) => indexItems.value.find((item) => item.type === section.type)?.title)
    .filter(Boolean)
})

function countOccurrences(text, token) {
  let count = 0
  let from = 0
  while (token && count < 4) {
    const found = text.indexOf(token, from)
    if (found < 0) break
    count += 1
    from = found + token.length
  }
  return count
}

function scoreItem(item, words) {
  let score = 0
  for (const word of words) {
    if (!item._search.includes(word)) return -1
    if (item._title === word) score += 60
    else if (item._title.includes(word)) score += 32
    if (item._summary.includes(word)) score += 9
    if (item._context.includes(word)) score += 4
    score += Math.min(3, countOccurrences(item._search, word)) * 2
  }
  if (words.length > 1 && item._search.includes(words.join(' '))) score += 14
  return score
}

const results = computed(() => {
  if (loadState.value !== 'ready' || !tokens.value.length) return []
  const matches = []
  for (const item of indexItems.value) {
    const score = scoreItem(item, tokens.value)
    if (score >= 0) matches.push({ item, score })
  }
  return matches
    .sort((a, b) => b.score - a.score || a.item._order - b.item._order)
    .map((match) => match.item)
})

const groups = computed(() => {
  let runningIndex = 0
  return sectionOrder
    .map((section) => {
      const items = results.value
        .filter((item) => item.type === section.type)
        .map((item) => ({ ...item, resultIndex: runningIndex++ }))
      return { ...section, items }
    })
    .filter((group) => group.items.length)
})

const flatResults = computed(() => groups.value.flatMap((group) => group.items))

watch(tokens, () => {
  activeIndex.value = 0
})

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function highlight(text) {
  const source = String(text || '')
  const words = [...new Set(tokens.value)].filter(Boolean).sort((a, b) => b.length - a.length)
  if (!words.length || !source) return [{ text: source, mark: false }]
  const matcher = new RegExp(`(${words.map(escapeRegExp).join('|')})`, 'gi')
  const segments = []
  let cursor = 0
  let match
  while ((match = matcher.exec(source)) !== null) {
    if (match.index > cursor) segments.push({ text: source.slice(cursor, match.index), mark: false })
    if (match[0]) segments.push({ text: match[0], mark: true })
    cursor = match.index + match[0].length
    if (match[0].length === 0) matcher.lastIndex += 1
  }
  if (cursor < source.length) segments.push({ text: source.slice(cursor), mark: false })
  return segments.length ? segments : [{ text: source, mark: false }]
}

function snippetFor(item) {
  const source = item.content || item.summary || ''
  if (!tokens.value.length) return source
  const lower = source.toLowerCase()
  let first = -1
  let foundToken = ''
  for (const word of tokens.value) {
    const at = lower.indexOf(word)
    if (at >= 0 && (first < 0 || at < first)) {
      first = at
      foundToken = word
    }
  }
  if (first < 0) {
    // 有的词只出现在标题、课程名或链接地址中，这时用摘要作为补充说明。
    return item.summary || source.slice(0, 96) + (source.length > 96 ? '…' : '')
  }
  const start = Math.max(0, first - 32)
  const end = Math.min(source.length, first + foundToken.length + 78)
  return `${start > 0 ? '…' : ''}${source.slice(start, end).trim()}${end < source.length ? '…' : ''}`
}

async function loadIndex(force = false) {
  if (loadState.value === 'loading') return
  if (loadState.value === 'ready' && !force) return
  loadState.value = 'loading'
  try {
    const response = await fetch(withBase('/search-index.json'), { cache: 'no-store' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = await response.json()
    indexItems.value = (data.items || []).map((item, order) => ({
      ...item,
      _order: order,
      _search: String(item.searchText || '').toLowerCase(),
      _title: String(item.title || '').toLowerCase(),
      _summary: String(item.summary || '').toLowerCase(),
      _context: String(item.context || '').toLowerCase(),
    }))
    loadState.value = 'ready'
  } catch (error) {
    console.error('[学径] 搜索索引加载失败：', error)
    loadState.value = 'error'
  }
}

function scrollActiveIntoView() {
  nextTick(() => {
    const node = document.getElementById(`search-result-${activeIndex.value}`)
    if (node) node.scrollIntoView({ block: 'nearest' })
  })
}

function moveActive(step) {
  const total = flatResults.value.length
  if (!total) return
  activeIndex.value = (activeIndex.value + step + total) % total
  scrollActiveIntoView()
}

function openActive() {
  const target = flatResults.value[activeIndex.value]
  if (!target) return
  window.location.href = withBase(target.url)
  closeSearch()
}

function applySuggestion(term) {
  query.value = term
  nextTick(() => inputEl.value?.focus())
}

function resetQuery() {
  query.value = ''
  nextTick(() => inputEl.value?.focus())
}

function onDialogKeydown(event) {
  if (event.isComposing) return
  if (event.key === 'Escape') {
    event.preventDefault()
    closeSearch()
    return
  }
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    moveActive(1)
    return
  }
  if (event.key === 'ArrowUp') {
    event.preventDefault()
    moveActive(-1)
    return
  }
  if (event.key === 'Enter') {
    const target = event.target
    if (target instanceof Element && target.closest('a, button')) return
    event.preventDefault()
    openActive()
    return
  }
  if (event.key === 'Tab' && dialogEl.value) {
    const focusable = Array.from(
      dialogEl.value.querySelectorAll('a[href], button:not([disabled]), input:not([disabled])'),
    ).filter((node) => node.offsetParent !== null)
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }
}

function isTypingTarget(target) {
  if (!(target instanceof Element)) return false
  if (target.closest('input, textarea, select, [contenteditable="true"]')) return true
  return false
}

function onGlobalShortcut(event) {
  if (isSearchOpen.value) {
    // 点“清空关键词”等按钮后原按钮会被移除，焦点可能落到 body；
    // 因此在 window 上也监听 Esc，保证任何时候都能关闭搜索层。
    if (event.key === 'Escape') {
      event.preventDefault()
      closeSearch()
    }
    return
  }
  if (event.isComposing) return
  if (isTypingTarget(event.target)) return
  const slash = event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey
  const ctrlK = (event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k'
  if (slash || ctrlK) {
    event.preventDefault()
    isSearchOpen.value = true
  }
}

watch(isSearchOpen, async (opened) => {
  if (typeof document === 'undefined') return
  if (opened) {
    lastFocused = document.activeElement
    previousHtmlOverflow = document.documentElement.style.overflow
    previousBodyOverflow = document.body.style.overflow
    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    document.body.classList.add('search-is-open')
    query.value = ''
    activeIndex.value = 0
    loadIndex()
    await nextTick()
    inputEl.value?.focus()
  } else {
    document.documentElement.style.overflow = previousHtmlOverflow
    document.body.style.overflow = previousBodyOverflow
    document.body.classList.remove('search-is-open')
    const previous = lastFocused
    lastFocused = null
    if (previous && typeof previous.focus === 'function' && document.contains(previous)) {
      nextTick(() => previous.focus())
    }
    query.value = ''
    activeIndex.value = 0
  }
})

onMounted(() => window.addEventListener('keydown', onGlobalShortcut))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalShortcut)
  if (typeof document !== 'undefined' && isSearchOpen.value) {
    document.documentElement.style.overflow = previousHtmlOverflow
    document.body.style.overflow = previousBodyOverflow
    document.body.classList.remove('search-is-open')
  }
})
</script>

<template>
  <div v-if="isSearchOpen" class="search-layer" @mousedown.self="closeSearch">
    <section
      ref="dialogEl"
      class="search-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="global-search-title"
      @keydown="onDialogKeydown"
    >
      <h2 id="global-search-title" class="sr-only">全站搜索</h2>
      <div class="search-dialog__bar">
        <UiIcon name="search" :size="21" />
        <input
          ref="inputEl"
          v-model="query"
          class="search-dialog__input"
          type="search"
          placeholder="搜索笔记、攻略与链接…"
          aria-label="搜索笔记标题与正文、攻略内容和链接名称"
          aria-controls="search-results"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          enterkeyhint="go"
        />
        <button type="button" class="search-dialog__close" aria-label="关闭搜索" @click="closeSearch">
          <span class="search-dialog__esc">Esc</span>
          <UiIcon name="close" :size="18" />
        </button>
      </div>

      <div id="search-results" class="search-results">
        <p v-if="loadState === 'idle' || loadState === 'loading'" class="search-state" role="status">
          <span class="loading-dot" aria-hidden="true"></span>
          正在准备搜索索引…
        </p>

        <div v-else-if="loadState === 'error'" class="search-state search-state--error" role="alert">
          <p>搜索索引没有加载成功，请检查网络后再试。</p>
          <button type="button" class="search-retry" @click="loadIndex(true)">重新加载</button>
        </div>

        <template v-else-if="!tokens.length">
          <div class="search-suggest">
            <p class="search-suggest__title">输入关键词，同时搜索三个板块。</p>
            <p class="search-suggest__desc">笔记的标题、课程、方向与页数，攻略的固定字段和步骤，链接的名称与用途都会参与匹配。</p>
            <div v-if="suggestions.length" class="search-suggest__try">
              <span>可以试试</span>
              <button v-for="term in suggestions" :key="term" type="button" @click="applySuggestion(term)">
                {{ term }}
              </button>
            </div>
          </div>
        </template>

        <template v-else-if="flatResults.length">
          <p class="search-results__count" aria-live="polite">
            找到 <strong>{{ flatResults.length }}</strong> 条相关内容
          </p>
          <section
            v-for="group in groups"
            :key="group.type"
            class="search-group"
            :aria-labelledby="'search-group-' + group.type"
          >
            <header class="search-group__head">
              <h3 :id="'search-group-' + group.type">{{ group.label }}</h3>
              <span>{{ group.en }}</span>
              <small>{{ group.items.length }}</small>
            </header>
            <a
              v-for="item in group.items"
              :id="`search-result-${item.resultIndex}`"
              :key="item.type + item.url + item.title"
              class="search-result"
              :class="{ 'is-active': activeIndex === item.resultIndex }"
              :href="withBase(item.url)"
              @click="closeSearch"
              @mouseenter="activeIndex = item.resultIndex"
            >
              <span class="search-result__context">{{ item.context }}</span>
              <h4>
                <template v-for="(segment, index) in highlight(item.title)" :key="index">
                  <mark v-if="segment.mark">{{ segment.text }}</mark>
                  <template v-else>{{ segment.text }}</template>
                </template>
              </h4>
              <p>
                <template v-for="(segment, index) in highlight(snippetFor(item))" :key="index">
                  <mark v-if="segment.mark">{{ segment.text }}</mark>
                  <template v-else>{{ segment.text }}</template>
                </template>
              </p>
              <UiIcon class="search-result__arrow" name="arrow-right" :size="16" />
            </a>
          </section>
        </template>

        <div v-else class="search-empty">
          <p class="search-empty__title">没有找到「{{ query.trim() }}」</p>
          <p>试试更短的关键词，或换一个说法。比如只搜“选课”“核心”或“教务”。</p>
          <button type="button" class="search-retry" @click="resetQuery">清空关键词</button>
        </div>
      </div>

      <footer class="search-dialog__footer">
        <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
        <span><kbd>Enter</kbd> 打开</span>
        <span><kbd>Esc</kbd> 关闭</span>
        <span class="search-dialog__scope">全站搜索 · 纯前端运行</span>
      </footer>
    </section>
  </div>
</template>
