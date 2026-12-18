<script setup>
import { computed } from 'vue'

// 中文标题在冒号后换行更自然，例如：
// “档案学基础：档案、文件与全宗” → “档案学基础：” + “档案、文件与全宗”。
// 没有冒号的标题就是一个整体，仍按正常规则换行；过长的分段也不会撑破容器。
const props = defineProps({
  text: { type: String, default: '' },
})

const phrases = computed(() => String(props.text || '').split(/(?<=：)/).filter(Boolean))
</script>

<template><span v-for="(phrase, index) in phrases" :key="index" class="title-phrase">{{ phrase }}</span></template>
