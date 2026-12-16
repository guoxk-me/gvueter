<script setup lang="ts">
import { computed } from 'vue';
import { lineChanges } from './changes';
const props = defineProps<{ before: string; after: string }>();
const lines = computed(() => lineChanges(props.before, props.after));
</script>
<template>
  <div
    class="max-h-60 overflow-auto whitespace-pre-wrap break-words font-mono text-xs [overflow-wrap:anywhere]"
  >
    <div
      v-for="(line, index) in lines ?? [
        { mark: '-', text: before },
        { mark: '+', text: after },
      ]"
      :key="index"
      class="flex gap-2 px-2 py-0.5"
      :class="{ 'bg-destructive/10': line.mark === '-', 'bg-primary/10': line.mark === '+' }"
    >
      <span class="select-none">{{ line.mark }}</span
      ><span>{{ line.text }}</span>
    </div>
  </div>
</template>
