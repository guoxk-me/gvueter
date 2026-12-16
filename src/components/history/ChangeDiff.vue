<script setup lang="ts">
import { computed } from 'vue';
import { useAppI18n } from '@/locales';
import TextDiff from './TextDiff.vue';
import { changedFields, type Revision } from './changes';
const props = defineProps<{
  before: Revision['fields'];
  after: Revision['fields'];
  partial?: boolean;
  labels?: Record<string, string>;
}>();
const { t } = useAppI18n();
function display(fields: Revision['fields'], key: string) {
  if (!Object.hasOwn(fields, key)) return t('pages.history.absent');
  const field = fields[key];
  return typeof field === 'string' && field.length
    ? field
    : (JSON.stringify(field, null, 2) ?? '—');
}
const changes = computed(() =>
  changedFields(props.before, props.after, props.partial).map((key) => {
    const before = display(props.before, key),
      after = display(props.after, key);
    // AI modified: distinguish strings such as "0" from numbers with the same printed form.
    if (before === after)
      return {
        key,
        before: JSON.stringify(props.before[key]) ?? before,
        after: JSON.stringify(props.after[key]) ?? after,
        multiline: false,
      };
    return {
      key,
      before,
      after,
      multiline: before !== after && (before.includes('\n') || after.includes('\n')),
    };
  }),
);
</script>
<template>
  <p v-if="!changes.length" class="text-sm text-muted-foreground">
    {{ t('pages.history.unchanged') }}
  </p>
  <dl v-else class="divide-y rounded-lg border bg-background text-sm">
    <div
      v-for="change in changes"
      :key="change.key"
      class="grid min-w-0 gap-2 p-3 sm:grid-cols-[minmax(6rem,1fr)_4fr]"
    >
      <dt class="font-medium [overflow-wrap:anywhere]">{{ labels?.[change.key] ?? change.key }}</dt>
      <dd class="min-w-0">
        <TextDiff v-if="change.multiline" :before="change.before" :after="change.after" />
        <div v-else class="grid gap-2 whitespace-pre-wrap [overflow-wrap:anywhere] sm:grid-cols-2">
          <div>
            <span class="block text-xs text-muted-foreground">{{ t('pages.history.before') }}</span
            ><del>{{ change.before }}</del>
          </div>
          <div>
            <span class="block text-xs text-muted-foreground">{{ t('pages.history.after') }}</span
            ><ins class="text-primary no-underline">{{ change.after }}</ins>
          </div>
        </div>
      </dd>
    </div>
  </dl>
</template>
