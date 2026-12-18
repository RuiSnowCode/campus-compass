import { ref } from 'vue'

// 顶部搜索按钮和搜索弹层共用同一个开关。
export const isSearchOpen = ref(false)

export function openSearch() {
  isSearchOpen.value = true
}

export function closeSearch() {
  isSearchOpen.value = false
}
