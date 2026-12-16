<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router';
defineProps<{
  entries: readonly { id: string; title: string; to: RouteLocationRaw }[];
  empty: string;
}>();
</script>
<template>
  <ul v-if="entries.length" class="divide-y">
    <li v-for="entry in entries" :key="entry.id">
      <RouterLink
        class="block py-2 text-sm [overflow-wrap:anywhere] hover:underline"
        :to="entry.to"
        >{{ entry.title }}</RouterLink
      >
    </li>
  </ul>
  <p v-else class="text-sm text-muted-foreground">{{ empty }}</p>
</template>
