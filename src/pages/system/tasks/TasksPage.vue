<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useQuery } from '@tanstack/vue-query';
import { toast } from 'vue-sonner';
import { PageContainer } from '@/components/layout';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAppI18n } from '@/locales';
import { useQueryRuntime } from '@/query/runtime';
import { useTabActive } from '@/composables/use-tab-lifecycle';
import { formatDateTime } from '@/utils';
import {
  listTasks,
  taskKeys,
  exportInventory,
  cancelTask,
  retryTask,
  downloadTask,
  type BackgroundTask,
} from '@/api/tasks';

const { t } = useAppI18n();
const runtime = useQueryRuntime();
const active = useTabActive();
const context = computed(() => runtime.identity.value?.context ?? '');
const busy = shallowRef('');
const working = (task: BackgroundTask) => task.status === 'running' || task.status === 'queued';
// AI modified: only poll an active tab while this account has unfinished work.
const tasks = useQuery({
  queryKey: computed(() => taskKeys.list(context.value)),
  queryFn: ({ signal }) => listTasks(signal),
  enabled: computed(() => !!context.value && active.value),
  refetchInterval: (query) => (active.value && query.state.data?.some(working) ? 1500 : false),
});
const hasActive = computed(() => tasks.data.value?.some(working));
async function run(action: 'export' | 'cancel' | 'retry' | 'download', id = '') {
  if (busy.value) return;
  const owner = context.value;
  busy.value = action + id;
  try {
    if (action === 'download') {
      const blob = await downloadTask(id);
      if (context.value !== owner) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'resources-' + id + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } else if (action === 'export') await exportInventory();
    else if (action === 'cancel') await cancelTask(id);
    else await retryTask(id);
  } catch (error) {
    if (context.value === owner)
      toast.error(error instanceof Error ? error.message : t('pages.system.resources.issue'));
  } finally {
    busy.value = '';
    if (context.value === owner) await tasks.refetch();
  }
}
</script>
<template>
  <PageContainer layout="content" class="gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <h1 class="mr-auto text-xl font-semibold">{{ t('nav.pages.tasks') }}</h1>
      <Button variant="outline" :disabled="tasks.isFetching.value" @click="tasks.refetch()">{{
        t('pages.home.refresh')
      }}</Button>
      <Button :disabled="!!busy || hasActive || !tasks.data.value" @click="run('export')">{{
        t('pages.system.resources.export')
      }}</Button>
    </div>
    <p class="text-sm text-muted-foreground">{{ t('pages.system.resources.taskHint') }}</p>
    <div v-if="tasks.isError.value" role="alert">
      {{ t('pages.system.resources.issue') }}
      <Button :disabled="tasks.isFetching.value" @click="tasks.refetch()">{{
        t('common.retry')
      }}</Button>
    </div>
    <p v-else-if="tasks.isPending.value" role="status">{{ t('common.loading') }}</p>
    <p v-else-if="!tasks.data.value?.length">{{ t('pages.system.resources.empty') }}</p>
    <div v-else class="divide-y rounded-xl border bg-card">
      <article
        v-for="task in tasks.data.value"
        :key="task.id"
        class="grid gap-3 p-4 md:grid-cols-[2fr_1fr_1fr_auto] md:items-center"
      >
        <div>
          <h2 class="font-medium">{{ t('pages.system.resources.task') }}</h2>
          <p class="text-xs text-muted-foreground">
            {{ formatDateTime(task.createdAt) }} · {{ task.id.slice(0, 8) }}
          </p>
        </div>
        <Badge :variant="task.status === 'failed' ? 'destructive' : 'secondary'">{{
          t(`pages.system.resources.${task.status}`)
        }}</Badge>
        <div class="flex items-center gap-2 text-sm tabular-nums">
          <!-- AI modified: associate each progress reading with the visible task identifier. -->
          <Progress
            :aria-label="t('pages.system.resources.progress') + ' · ' + task.id.slice(0, 8)"
            :model-value="task.progress"
            class="h-1.5 w-24"
          />
          {{ task.progress }}%
        </div>
        <Button
          v-if="working(task)"
          size="sm"
          variant="outline"
          :disabled="!!busy"
          @click="run('cancel', task.id)"
          >{{ t('common.cancel') }}</Button
        >
        <Button
          v-else-if="task.status === 'failed'"
          size="sm"
          variant="outline"
          :disabled="!!busy || hasActive"
          @click="run('retry', task.id)"
          >{{ t('common.retry') }}</Button
        >
        <Button
          v-else-if="task.status === 'completed'"
          size="sm"
          variant="outline"
          :disabled="!!busy"
          @click="run('download', task.id)"
          >{{ t('pages.system.files.actions.download') }}</Button
        >
      </article>
    </div>
  </PageContainer>
</template>
