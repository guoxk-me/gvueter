<script setup lang="ts">
import MarkdownIt from 'markdown-it';
import { computed } from 'vue';
import { isSafeInternalPath } from '@/utils';
const props = defineProps<{ text: string }>();
// AI modified: disable remote media and raw model HTML; allow only explicit web and app paths.
const markdown = new MarkdownIt({ html: false, breaks: true }).disable('image');
markdown.validateLink = (href) => /^https?:\/\//i.test(href) || isSafeInternalPath(href);
const content = computed(() => markdown.render(props.text));
</script>
<template><div class="ai-markdown text-sm leading-6 break-words" v-html="content" /></template>
<style scoped>
.ai-markdown :deep(ul),
.ai-markdown :deep(ol) {
  list-style: revert;
  padding-inline-start: 1.3rem;
}
.ai-markdown :deep(a) {
  text-decoration: underline;
  color: var(--primary);
}
.ai-markdown :deep(pre),
.ai-markdown :deep(table) {
  display: block;
  overflow: auto;
  background: var(--muted);
  padding: 0.5rem;
  border-radius: var(--radius);
}
.ai-markdown :deep(td),
.ai-markdown :deep(th) {
  padding: 0.25rem 0.5rem;
}
.ai-markdown :deep(p + p) {
  margin-top: 0.5rem;
}
</style>
