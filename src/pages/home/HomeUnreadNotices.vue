<script setup lang="ts">
import { computed } from 'vue';
import TodoList from '@/components/workspace/TodoList.vue';
import { useQuery } from '@tanstack/vue-query';
import { listMyNotifications, notificationQueryKeys } from '@/api/notifications';
import { useQueryRuntime } from '@/query/runtime';
import { useTabActive } from '@/composables/use-tab-lifecycle';
import { useAppI18n } from '@/locales';
import WorkspaceCard from '@/components/workspace/WorkspaceCard.vue';
const { t } = useAppI18n();
const runtime = useQueryRuntime();
const active = useTabActive();
// AI modified: use the same unread list as the bell so SSE invalidation refreshes both surfaces.
const unread = useQuery({
  queryKey: computed(() =>
    notificationQueryKeys.popover(runtime.identity.value?.context, 'unread'),
  ),
  queryFn: ({ signal }) => listMyNotifications({ status: 'unread', page: 1, pageSize: 6 }, signal),
  enabled: computed(() => !!runtime.identity.value && active.value),
});

const entries = computed(() =>
  (unread.data.value?.records ?? []).map(({ id, title }) => ({
    id,
    title,
    to: { name: 'notifications', query: { notice: id } },
  })),
);
</script>
<template>
  <WorkspaceCard
    :title="t('shell.unreadWork')"
    :pending="unread.isPending.value"
    :failed="unread.isError.value"
    :busy="unread.isFetching.value"
    @retry="unread.refetch()"
  >
    <TodoList :entries="entries" :empty="t('shell.noUnread')" />
  </WorkspaceCard>
</template>
