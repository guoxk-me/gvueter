<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue';
import { Check, Pencil, X, LoaderCircle } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useInlineDrafts } from './use-inline-drafts';
import { useAppI18n } from '@/locales';
const props = defineProps<{
  draftKey?: string;
  label: string;
  text: string;
  save: (next: string, original: string) => Promise<void>;
  maxLength?: number;
  disabled?: boolean;
}>();
const { t } = useAppI18n();
const drafts = useInlineDrafts(props.draftKey !== undefined);
const key = computed(() => props.draftKey ?? '');
const draft = computed(() => drafts.get(key.value));
const host = useTemplateRef<HTMLElement>('host');
async function toggle(open: boolean) {
  if (draft.value?.pending) return;
  if (open)
    drafts.set(key.value, { original: props.text, text: props.text, error: '', pending: false });
  else drafts.delete(key.value);
  await nextTick();
  host.value?.querySelector<HTMLElement>(open ? 'input' : 'button')?.focus({ preventScroll: true });
}
// AI modified: a late save belongs to its original cell, even if a different page is now visible.
async function commit() {
  const cell = draft.value;
  if (!cell || cell.pending || props.disabled) return;
  if (!cell.text.trim()) {
    cell.error = t('table.advanced.required');
    return;
  }
  if (cell.text.trim() === cell.original) return toggle(false);
  if (props.text !== cell.original) {
    cell.error = t('form.conflict');
    return;
  }
  const savedKey = key.value;
  cell.pending = true;
  cell.error = '';
  try {
    await props.save(cell.text.trim(), cell.original);
  } catch (cause) {
    cell.error = cause instanceof Error ? cause.message : t('form.saveFailed');
    return;
  } finally {
    cell.pending = false;
  }
  if (drafts.get(savedKey) !== cell) return;
  if (key.value === savedKey) await toggle(false);
  else drafts.delete(savedKey);
}
</script>
<template>
  <div ref="host" data-slot="inline-editor" @click.stop @dblclick.stop>
    <div v-if="draft" class="flex items-center gap-1" :aria-busy="draft.pending">
      <Input
        :model-value="draft.text"
        @update:model-value="draft && (draft.text = String($event))"
        :maxlength="maxLength"
        :disabled="draft.pending || disabled"
        :aria-label="label"
        class="h-8 min-w-0"
        @keydown.enter.prevent="!$event.isComposing && commit()"
        @keydown.esc.stop.prevent="toggle(false)"
      />
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        class="shrink-0"
        :disabled="draft.pending || disabled"
        :aria-label="t('common.save')"
        @click="commit"
        ><LoaderCircle v-if="draft.pending" class="animate-spin" /><Check v-else
      /></Button>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        class="shrink-0"
        :disabled="draft.pending"
        :aria-label="t('common.cancel')"
        @click="toggle(false)"
        ><X
      /></Button>
    </div>
    <div v-else class="flex items-center gap-1">
      <span class="min-w-0 truncate" :title="text">{{ text }}</span>
      <Button
        v-if="!disabled"
        type="button"
        size="icon-sm"
        variant="ghost"
        class="shrink-0"
        :aria-label="t('common.edit') + ' ' + label"
        @click="toggle(true)"
        ><Pencil
      /></Button>
    </div>
    <p v-if="draft?.error" role="alert" class="text-xs text-destructive wrap-anywhere">
      {{ draft.error }}
    </p>
  </div>
</template>
