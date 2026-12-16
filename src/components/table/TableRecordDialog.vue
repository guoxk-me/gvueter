<script setup lang="ts" generic="T extends object, S extends object, C">
import { computed, onScopeDispose, shallowRef, watch } from 'vue';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useTabModal } from '@/composables/use-tab-lifecycle';
import { useQueryRuntime } from '@/query/runtime';
import { copySnapshot } from '@/composables/state-snapshot';
import { useAppI18n } from '@/locales';
import type { TableRequest, TableQuery } from './types';
const props = defineProps<{
  request: TableRequest<S, C>;
  rows: readonly T[];
  total: number;
  rowId: (row: T) => string | number;
  query: (request: TableRequest<S, C>) => TableQuery<T>;
}>();
const { t } = useAppI18n();
const runtime = useQueryRuntime();
let opener: HTMLElement | null = null;
function returnFocus(event: Event) {
  if (opener?.isConnected) {
    event.preventDefault();
    opener.focus({ preventScroll: true });
  }
}
const open = shallowRef(false);
useTabModal(open);
const page = shallowRef(1);
const index = shallowRef(0);
const records = shallowRef<readonly T[]>([]);
const position = computed(() => (page.value - 1) * props.request.pageSize + index.value + 1);
const current = computed(() => records.value[index.value]);
const pending = shallowRef<AbortController>();
const failed = shallowRef<-1 | 1>();
function cancel() {
  pending.value?.abort();
  pending.value = undefined;
  failed.value = undefined;
}
onScopeDispose(cancel);
watch(
  open,
  (visible) => {
    if (!visible) cancel();
  },
  { flush: 'sync' },
);
function show(row: T) {
  const start = props.rows.findIndex((entry) => props.rowId(entry) === props.rowId(row));
  if (start < 0) return;
  cancel();
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  page.value = props.request.page;
  records.value = copySnapshot(props.rows);
  index.value = start;
  open.value = true;
}
// AI modified: read a neighboring page independently so closing details leaves the list and drafts untouched.
async function move(direction: -1 | 1) {
  if (
    !open.value ||
    pending.value ||
    position.value + direction < 1 ||
    position.value + direction > props.total
  )
    return;
  failed.value = undefined;
  const next = index.value + direction;
  if (records.value[next]) {
    index.value = next;
    return;
  }
  const target = page.value + direction;
  const controller = new AbortController();
  pending.value = controller;
  try {
    const query = props.query({ ...copySnapshot(props.request), page: target });
    if (query.enabled === false) throw new Error();
    const response = await query.queryFn({
      queryKey: query.queryKey,
      client: runtime.client,
      signal: controller.signal,
      meta: undefined,
    });
    if (controller.signal.aborted) return;
    const ids = new Set(response.records.map(props.rowId));
    if (
      response.total !== props.total ||
      response.records.length !==
        Math.min(props.request.pageSize, props.total - (target - 1) * props.request.pageSize) ||
      ids.size !== response.records.length ||
      records.value.some((row) => ids.has(props.rowId(row)))
    )
      throw new Error();
    records.value = copySnapshot(response.records);
    index.value = direction === 1 ? 0 : records.value.length - 1;
    page.value = target;
  } catch {
    if (!controller.signal.aborted) failed.value = direction;
  } finally {
    if (pending.value === controller) pending.value = undefined;
  }
}
defineExpose({ show });
</script>
<template>
  <Dialog v-model:open="open">
    <DialogContent @close-auto-focus="returnFocus">
      <DialogTitle>{{ t('table.advanced.details') }}</DialogTitle>
      <DialogDescription aria-live="polite">{{ position }} / {{ total }}</DialogDescription>
      <div :aria-busy="!!pending"><slot v-if="current" :row="current" /></div>
      <div v-if="failed" role="alert">
        {{ t('table.advanced.readFailed') }}
        <Button type="button" variant="outline" @click="move(failed)">{{
          t('common.retry')
        }}</Button>
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          :disabled="!!pending || position <= 1"
          @click="move(-1)"
          >{{ t('table.advanced.previous') }}</Button
        >
        <Button
          type="button"
          variant="outline"
          :disabled="!!pending || position >= total"
          @click="move(1)"
          >{{ t('table.advanced.next') }}</Button
        >
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
