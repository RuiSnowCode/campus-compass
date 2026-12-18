<script setup>
import { computed } from 'vue'
import { useData } from 'vitepress'
import SiteHeader from './components/SiteHeader.vue'
import SiteFooter from './components/SiteFooter.vue'
import HomePage from './components/HomePage.vue'
import NotesLibrary from './components/NotesLibrary.vue'
import NoteArticle from './components/NoteArticle.vue'
import GuideExplorer from './components/GuideExplorer.vue'
import GuideArticle from './components/GuideArticle.vue'
import LinkDirectory from './components/LinkDirectory.vue'
import GlobalSearch from './components/GlobalSearch.vue'

const { page, frontmatter } = useData()

const kind = computed(() => {
  const configured = frontmatter.value?.layout
  if (['home', 'notes-index', 'guides-index', 'links-index'].includes(configured)) {
    return configured
  }
  const relativePath = String(page.value.relativePath || '').replaceAll('\\', '/')
  if (/^notes\/[^/]+\.md$/.test(relativePath) && relativePath !== 'notes/index.md') return 'note'
  if (/^guides\/[^/]+\.md$/.test(relativePath) && relativePath !== 'guides/index.md') return 'guide'
  return 'page'
})
</script>

<template>
  <div id="top" class="site-frame">
    <a class="skip-link" href="#main-content">跳到主要内容</a>
    <SiteHeader />
    <main id="main-content" class="site-main" tabindex="-1">
      <HomePage v-if="kind === 'home'" />
      <NotesLibrary v-else-if="kind === 'notes-index'" />
      <NoteArticle v-else-if="kind === 'note'">
        <Content />
      </NoteArticle>
      <GuideExplorer v-else-if="kind === 'guides-index'" />
      <GuideArticle v-else-if="kind === 'guide'">
        <Content />
      </GuideArticle>
      <LinkDirectory v-else-if="kind === 'links-index'" />
      <div v-else class="shell fallback-page">
        <article class="prose">
          <Content />
        </article>
      </div>
    </main>
    <SiteFooter />
    <GlobalSearch />
  </div>
</template>
