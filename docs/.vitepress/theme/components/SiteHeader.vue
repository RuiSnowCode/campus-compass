<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData, useRoute, withBase } from 'vitepress'
import { openSearch } from '../searchState.js'
import UiIcon from './UiIcon.vue'

const route = useRoute()
const { site } = useData()
const menuOpen = ref(false)

const navItems = [
  { key: 'notes', label: '个人笔记', href: '/notes/', caption: '按课程阅读的知识底稿' },
  { key: 'guides', label: '攻略指南', href: '/guides/', caption: '把校园事务的坑先说明白' },
  { key: 'links', label: '链接索引', href: '/links/', caption: '常用公开入口的一张地图' },
]

// VitePress 的 route.path 在不同环境里可能带 base，这里统一成站内相对路径。
const relativePath = computed(() => {
  let value = route.path || '/'
  const base = site.value.base || '/'
  if (base !== '/' && value.startsWith(base)) value = '/' + value.slice(base.length)
  return value.replace(/index\.html$/, '') || '/'
})

const activeKey = computed(() => {
  const path = relativePath.value
  if (path.startsWith('/notes')) return 'notes'
  if (path.startsWith('/guides')) return 'guides'
  if (path.startsWith('/links')) return 'links'
  return 'home'
})

function triggerSearch() {
  menuOpen.value = false
  openSearch()
}

function handleKeydown(event) {
  if (event.key === 'Escape' && menuOpen.value) menuOpen.value = false
}

watch(
  () => route.path,
  () => {
    menuOpen.value = false
  },
)

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <header class="site-header" :class="{ 'menu-is-open': menuOpen }">
    <div class="shell site-header__inner">
      <a class="brand" :href="withBase('/')" aria-label="学径 · 回到首页">
        <span class="brand__mark" aria-hidden="true">径</span>
        <span class="brand__text">
          <strong>学径</strong>
          <small>学习与校园导航</small>
        </span>
      </a>

      <nav class="primary-nav" aria-label="主导航">
        <a
          v-for="item in navItems"
          :key="item.key"
          :href="withBase(item.href)"
          class="primary-nav__link"
          :class="{ 'is-active': activeKey === item.key }"
          :aria-current="activeKey === item.key ? 'page' : undefined"
        >
          {{ item.label }}
        </a>
      </nav>

      <div class="header-actions">
        <button type="button" class="search-trigger" aria-label="搜索站内内容" @click="triggerSearch">
          <UiIcon name="search" :size="17" />
          <span class="search-trigger__label">搜索笔记、攻略、链接</span>
          <kbd class="search-trigger__key" aria-hidden="true">/</kbd>
        </button>
        <button
          type="button"
          class="menu-toggle"
          :aria-expanded="menuOpen"
          aria-controls="mobile-navigation"
          :aria-label="menuOpen ? '关闭导航菜单' : '打开导航菜单'"
          @click="menuOpen = !menuOpen"
        >
          <UiIcon :name="menuOpen ? 'close' : 'menu'" :size="22" />
        </button>
      </div>
    </div>

    <nav v-if="menuOpen" id="mobile-navigation" class="mobile-nav" aria-label="移动端导航">
      <div class="shell mobile-nav__inner">
        <a
          v-for="(item, index) in navItems"
          :key="item.key"
          :href="withBase(item.href)"
          class="mobile-nav__link"
          :class="{ 'is-active': activeKey === item.key }"
          :aria-current="activeKey === item.key ? 'page' : undefined"
        >
          <span class="mobile-nav__num">{{ String(index + 1).padStart(2, '0') }}</span>
          <span class="mobile-nav__copy">
            <strong>{{ item.label }}</strong>
            <small>{{ item.caption }}</small>
          </span>
          <UiIcon name="arrow-right" :size="18" />
        </a>
      </div>
    </nav>
  </header>
</template>
