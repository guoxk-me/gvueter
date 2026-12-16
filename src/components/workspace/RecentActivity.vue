<script setup lang="ts">
import { formatDateTime } from '@/utils';
defineProps<{
  entries: readonly { id: string; title: string; createdAt: string; failed?: boolean }[];
  empty: string;
}>();
</script>
<template>
  <ol v-if="entries.length" class="divide-y">
    <li
      v-for="entry in entries"
      :key="entry.id"
      class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 py-2 text-sm"
    >
      <span :class="entry.failed && 'text-destructive'" class="[overflow-wrap:anywhere]">{{
        entry.title
      }}</span>
      <time :datetime="entry.createdAt" class="text-xs tabular-nums text-muted-foreground">{{
        formatDateTime(entry.createdAt, undefined, 'compact')
      }}</time>
    </li>
  </ol>
  <p v-else class="text-sm text-muted-foreground">{{ empty }}</p>
</template>
