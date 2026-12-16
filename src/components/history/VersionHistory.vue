<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { useAppI18n } from '@/locales';
import ChangeDiff from './ChangeDiff.vue';
import type { Revision } from './changes';
// AI modified: compare the active revision to a selectable earlier snapshot, newest first.
const props = defineProps<{
  versions: readonly Revision[];
  partial?: boolean;
  hint?: string;
  labels?: Record<string, string>;
}>();
const { t } = useAppI18n();
const selected = shallowRef('');
watch(
  () => props.versions[0]?.id,
  () => {
    selected.value = '';
  },
);
const previous = computed(() => props.versions.slice(1));
const baseline = computed(
  () => previous.value.find((row) => row.id === selected.value) ?? previous.value[0],
);
</script>
<template>
  <section
    v-if="versions[0] && (!partial || baseline)"
    class="flex min-w-0 flex-col gap-3 whitespace-normal"
    :aria-label="t('pages.history.title')"
  >
    <h3 class="text-sm font-semibold">{{ t('pages.history.title') }} · {{ versions[0].label }}</h3>
    <template v-if="baseline">
      <p class="text-xs text-muted-foreground">
        {{ hint ?? t(partial ? 'pages.history.partial' : 'pages.history.compare') }}
      </p>
      <div class="flex max-h-32 flex-wrap gap-2 overflow-y-auto p-1">
        <Button
          v-for="row in previous"
          :key="row.id"
          type="button"
          size="sm"
          :variant="row.id === baseline.id ? 'secondary' : 'outline'"
          class="h-auto min-h-9 max-w-full whitespace-normal break-all"
          :aria-pressed="row.id === baseline.id"
          @click="selected = row.id"
          >{{ row.label }}</Button
        >
      </div>
      <ChangeDiff
        :before="baseline.fields"
        :after="versions[0].fields"
        :labels="labels"
        :partial="partial"
      />
    </template>
    <p v-else class="text-xs text-muted-foreground">{{ t('pages.history.first') }}</p>
  </section>
</template>
