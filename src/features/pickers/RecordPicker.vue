<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useQueries, useQuery, type QueryFunctionContext } from '@tanstack/vue-query';
import { ApiError } from '@/http';
import { useQueryRuntime } from '@/query/runtime';
import { useAppI18n } from '@/locales';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useTabModal } from '@/composables/use-tab-lifecycle';
import type { PickerProps, PickerModel, PickerSource, PickerOption } from './types';

const props = defineProps<PickerProps & { source: PickerSource }>();
const emit = defineEmits<{ 'update:modelValue': [model: PickerModel]; closed: [] }>();
const open = shallowRef(false);
useTabModal(open);
const { t } = useAppI18n();
const runtime = useQueryRuntime();
const context = computed(() => runtime.identity.value?.context ?? '');
const selected = computed(() =>
  Array.isArray(props.modelValue) ? props.modelValue : props.modelValue ? [props.modelValue] : [],
);
const pending = shallowRef<string[]>([]);
const page = shallowRef(1);
const keyword = shallowRef('');
const search = shallowRef('');
const pageSize = 10;
const key = computed(() => [
  ...(props.source.queryRoot?.(context.value) ?? [context.value]),
  'record-picker',
  props.source.key,
]);
// AI modified: isolate each label so one unavailable record cannot hide the rest of a selection.
const labels = useQueries({
  queries: computed(() =>
    [...new Set(selected.value)].map((id) => ({
      queryKey: [...key.value, 'labels', id],
      enabled: !!context.value,
      async queryFn({ signal }: QueryFunctionContext) {
        try {
          return (await props.source.resolve(id, signal)) ?? ('missing' as const);
        } catch (error) {
          if (error instanceof ApiError && error.status === 403) return 'restricted' as const;
          if (error instanceof ApiError && error.status === 404) return 'missing' as const;
          throw error;
        }
      },
    })),
  ),
});
const labelText = computed(() =>
  labels.value
    .map((label) => {
      if (label.isError) return t('pages.system.resources.labelFailed');
      if (label.data === 'restricted') return t('pages.system.resources.hidden');
      if (label.data === 'missing') return t('pages.system.resources.missing');
      return label.data?.label ?? t('common.loading');
    })
    .join(', '),
);
// AI modified: a retry without cached data returns to pending. Keep its button mounted and disabled.
const failedLabels = computed(() =>
  labels.value.filter((label) => label.isError || (label.isPending && label.errorUpdateCount > 0)),
);
const checkingLabels = computed(() => failedLabels.value.some((label) => label.isFetching));
function retryLabels() {
  if (!context.value || checkingLabels.value) return;
  for (const label of failedLabels.value) void label.refetch({ cancelRefetch: false });
}
const results = useQuery({
  queryKey: computed(() => [...key.value, 'options', search.value, page.value]),
  enabled: computed(() => open.value && !!context.value),
  queryFn: ({ signal }) =>
    props.source.load({ keyword: search.value, page: page.value, pageSize }, signal),
});
watch(keyword, (term, _, cleanup) => {
  const timer = setTimeout(() => {
    page.value = 1;
    search.value = term.trim();
  }, 220);
  cleanup(() => clearTimeout(timer));
});
// AI modified: stage IDs across pages and discard the draft on cancel or account change.
watch(open, (visible) => {
  if (visible) {
    pending.value = [...selected.value];
    page.value = 1;
    keyword.value = '';
    search.value = '';
  } else emit('closed');
});
watch(
  [context, () => props.source.key],
  () => {
    open.value = false;
    pending.value = [];
  },
  { flush: 'sync' },
);
// AI modified: selected entries may become disabled on a different page and must remain removable.
const blocked = computed(() => {
  const ids = new Set(props.disabledIds);
  for (const { data: option } of labels.value)
    if (typeof option === 'object' && option.disabled) ids.add(option.id);
  for (const option of results.data.value?.records ?? []) if (option.disabled) ids.add(option.id);
  return ids;
});
const blockedSelection = computed(() => pending.value.filter((id) => blocked.value.has(id)));
function removeBlocked() {
  pending.value = pending.value.filter((id) => !blocked.value.has(id));
}
function choose(row: PickerOption) {
  if (!pending.value.includes(row.id) && (row.disabled || blocked.value.has(row.id))) return;
  if (pending.value.includes(row.id)) pending.value = pending.value.filter((id) => id !== row.id);
  else pending.value = props.multiple ? [...pending.value, row.id] : [row.id];
}
function accept() {
  if (props.disabled || blockedSelection.value.length) return;
  emit('update:modelValue', props.multiple ? pending.value : (pending.value[0] ?? null));
  open.value = false;
}
function uploaded(row: PickerOption) {
  if (!open.value) return;
  page.value = 1;
  search.value = '';
  keyword.value = '';
  if (!pending.value.includes(row.id)) choose(row);
  if (!props.source.queryRoot) void runtime.client.invalidateQueries({ queryKey: key.value });
}
</script>
<template>
  <Dialog v-model:open="open">
    <DialogTrigger as-child
      ><Button type="button" variant="outline" :disabled="disabled" class="max-w-full"
        ><span class="truncate"
          >{{ label || t('pages.system.resources.choose')
          }}<template v-if="selected.length"> · {{ labelText }}</template></span
        ></Button
      ></DialogTrigger
    >
    <div
      v-if="failedLabels.length"
      role="alert"
      class="flex flex-wrap items-center gap-2 text-xs text-destructive"
    >
      {{ checkingLabels ? t('common.loading') : t('pages.system.resources.labelFailed') }}
      <Button
        type="button"
        size="sm"
        variant="outline"
        :disabled="checkingLabels || !context"
        @click="retryLabels"
      >
        {{ t('common.retry') }}
      </Button>
    </div>
    <DialogContent class="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
      <DialogHeader
        ><DialogTitle>{{ label || t('pages.system.resources.choose') }}</DialogTitle
        ><DialogDescription>{{
          t('pages.system.resources.selected', { count: pending.length })
        }}</DialogDescription></DialogHeader
      >
      <Button
        v-if="blockedSelection.length"
        type="button"
        variant="outline"
        :disabled="disabled"
        @click="removeBlocked"
      >
        {{ t('pages.system.resources.removeBlocked', { count: blockedSelection.length }) }}
      </Button>
      <Input
        :model-value="keyword"
        @update:model-value="keyword = String($event)"
        :placeholder="t('pages.system.resources.search')"
        :aria-label="t('pages.system.resources.search')"
      />
      <slot name="upload" :uploaded="uploaded" />
      <div class="h-[min(41vh,350px)] overflow-y-auto">
        <div v-if="results.isError.value" role="alert">
          {{ t('pages.system.resources.issue') }}
          <Button type="button" :disabled="results.isFetching.value" @click="results.refetch()">{{
            t('common.retry')
          }}</Button>
        </div>
        <p v-else-if="results.isPending.value" role="status">{{ t('common.loading') }}</p>
        <p v-else-if="!results.data.value?.records.length">
          {{ t('pages.system.resources.empty') }}
        </p>
        <div
          v-for="row in results.data.value?.records"
          :key="row.id"
          class="flex items-center gap-2"
        >
          <slot name="thumbnail" :row="row" />
          <Button
            type="button"
            class="min-h-11 flex-1 min-w-0 justify-start aria-pressed:bg-accent aria-pressed:text-primary"
            variant="ghost"
            :aria-pressed="pending.includes(row.id)"
            :disabled="disabled || (blocked.has(row.id) && !pending.includes(row.id))"
            @click="choose(row)"
            ><span class="truncate">{{ row.label }}</span
            ><span v-if="pending.includes(row.id)" class="ml-auto" aria-hidden="true"
              >✓</span
            ></Button
          >
        </div>
      </div>
      <div class="flex items-center justify-between">
        <Button type="button" variant="outline" :disabled="page <= 1" @click="page--">{{
          t('pages.system.resources.prev')
        }}</Button>
        <span
          >{{ page }} /
          {{ Math.max(1, Math.ceil((results.data.value?.total ?? 0) / pageSize)) }}</span
        >
        <Button
          type="button"
          variant="outline"
          :disabled="page * pageSize >= (results.data.value?.total ?? 0)"
          @click="page++"
          >{{ t('pages.system.resources.next') }}</Button
        >
      </div>
      <DialogFooter
        ><Button type="button" variant="outline" @click="open = false">{{
          t('common.cancel')
        }}</Button
        ><Button type="button" :disabled="disabled || !!blockedSelection.length" @click="accept">{{
          t('pages.system.resources.apply')
        }}</Button></DialogFooter
      >
    </DialogContent></Dialog
  >
</template>
