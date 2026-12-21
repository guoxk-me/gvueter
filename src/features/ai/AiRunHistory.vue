<script setup lang="ts">
import { computed, ref } from 'vue';
import { useQuery } from '@tanstack/vue-query';
import { useQueryRuntime } from '@/query/runtime';
import { aiQueryKeys, searchRuns, type AiRun } from '@/api/ai';
import { useWebMcpRuntime } from '@/composables/webmcp/use-webmcp-tool';
import { useAppI18n } from '@/locales';
import { Search, RotateCcw } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@/components/ui/select';
defineEmits<{ repeat: [run: AiRun]; open: [id: string] }>();
const { t, locale } = useAppI18n();
const runtime = useQueryRuntime(),
  registry = useWebMcpRuntime();
const search = ref(''),
  q = ref(''),
  tool = ref('all'),
  days = ref('all'),
  page = ref(1);
const tools = computed(() => registry?.value?.available('execute') ?? []);
const filters = computed(() => ({
  q: q.value || undefined,
  toolName: tool.value === 'all' ? undefined : tool.value,
  days: days.value === 'all' ? undefined : Number(days.value),
  page: page.value,
  pageSize: 10,
}));
const {
  data: history,
  isPending,
  isError,
  isFetching,
  refetch,
} = useQuery({
  queryKey: computed(() => [
    ...aiQueryKeys.history(runtime.identity.value?.context ?? ''),
    filters.value,
  ]),
  queryFn: ({ signal }) => searchRuns(filters.value, signal),
});
function submit() {
  page.value = 1;
  q.value = search.value.trim();
}
</script>
<template>
  <div class="flex h-full min-h-0 flex-col gap-3">
    <div class="flex gap-2">
      <Input
        :model-value="search"
        @update:model-value="search = String($event)"
        :placeholder="t('shell.ai.search')"
        maxlength="200"
        @keydown.enter="submit"
      /><Button variant="secondary" :aria-label="t('shell.ai.filter')" @click="submit"
        ><Search
      /></Button>
    </div>
    <div class="grid grid-cols-2 gap-2">
      <Select
        :model-value="tool"
        @update:model-value="
          tool = String($event);
          page = 1;
        "
        ><SelectTrigger class="h-10 w-full min-w-0" :aria-label="t('shell.ai.tool')"
          ><SelectValue class="truncate"
        /></SelectTrigger>
        <SelectContent
          ><SelectItem value="all">{{ t('shell.ai.all') }}</SelectItem
          ><SelectItem
            v-for="entry in tools"
            :key="entry.name"
            :value="entry.name"
            class="min-h-10"
            >{{
              entry.name === 'announcements_publish'
                ? t('shell.ai.publish')
                : entry.name === 'departments_transfer_members'
                  ? t('shell.ai.transfer')
                  : entry.name
            }}</SelectItem
          ></SelectContent
        ></Select
      >
      <Select
        :model-value="days"
        @update:model-value="
          days = String($event);
          page = 1;
        "
        ><SelectTrigger class="h-10 w-full" :aria-label="t('shell.ai.time')"
          ><SelectValue
        /></SelectTrigger>
        <SelectContent
          ><SelectItem value="all">{{ t('shell.ai.anyTime') }}</SelectItem
          ><SelectItem v-for="n in [7, 30, 90]" :key="n" class="min-h-10" :value="String(n)">{{
            t('shell.ai.days', { days: n })
          }}</SelectItem></SelectContent
        ></Select
      >
    </div>
    <Skeleton v-if="isPending" class="h-28" />
    <div v-else-if="isError" role="alert">
      {{ t('shell.ai.loadError')
      }}<Button :disabled="isFetching" @click="refetch()">{{ t('shell.ai.retry') }}</Button>
    </div>
    <p v-else-if="!history?.total" class="py-10 text-center text-muted-foreground">
      {{ t('shell.ai.noHistory') }}
    </p>
    <div v-else class="min-h-0 flex-1 overflow-y-auto">
      <article
        v-for="run in history.records"
        :key="run.id"
        class="space-y-2 border-b py-3 [overflow-wrap:anywhere]"
      >
        <div class="flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <time>{{ new Date(run.startedAt).toLocaleString(locale) }}</time>
          <!-- AI modified: only conversation details contain the completed step count. -->
          <Badge variant="secondary">{{ t('shell.ai.' + run.status) }}</Badge>
        </div>
        <h3 class="font-medium">{{ run.title || run.goal }}</h3>
        <p class="text-sm text-muted-foreground">{{ run.summary || run.goal }}</p>
        <div class="flex flex-wrap gap-1">
          <Badge v-for="tag in run.tags" :key="tag" variant="outline">{{ tag }}</Badge>
        </div>
        <div class="flex flex-wrap justify-end gap-1">
          <Button size="sm" variant="ghost" @click="$emit('open', run.conversationId)">{{
            t('shell.ai.open')
          }}</Button>
          <Button size="sm" variant="outline" @click="$emit('repeat', run)"
            ><RotateCcw />{{ t('shell.ai.again') }}</Button
          >
        </div>
      </article>
    </div>
    <div v-if="history && history.total > 10" class="flex justify-between">
      <Button variant="outline" :disabled="page <= 1" @click="page--">{{
        t('shell.ai.previous')
      }}</Button
      ><Button variant="outline" :disabled="page * 10 >= history.total" @click="page++">{{
        t('shell.ai.next')
      }}</Button>
    </div>
  </div>
</template>
