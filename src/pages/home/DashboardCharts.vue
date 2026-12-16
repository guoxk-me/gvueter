<script setup lang="ts">
import TrendCard from '@/components/workspace/TrendCard.vue';
import { ref, computed } from 'vue';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { useQueryRuntime } from '@/query/runtime';

import { dashboardQueryKeys, getDashboardOverview } from '@/api/dashboard';
import { useAppI18n } from '@/locales';

const { t } = useAppI18n();
const runtime = useQueryRuntime();
const days = ref(7);
const { data, isError, isPending, isFetching, isPlaceholderData, refetch } = useQuery({
  queryKey: computed(() => [
    ...dashboardQueryKeys.overview(runtime.identity.value?.context),
    days.value,
  ]),
  enabled: computed(() => !!runtime.identity.value),
  // AI modified: keep the previous period visible while the next one is loading.
  placeholderData: keepPreviousData,
  queryFn: ({ signal }) => getDashboardOverview(days.value, signal),
});

const groups = computed(() =>
  data.value?.scope === 'global'
    ? data.value.roleDistribution.map((row) => ({ category: row.roleName, count: row.count }))
    : (data.value?.deviceDistribution.map((row) => ({
        ...row,
        category: t('pages.components.charts.' + row.category),
      })) ?? []),
);
</script>

<template>
  <TrendCard
    v-model="days"
    :title="
      t(
        data?.scope === 'personal'
          ? 'pages.components.charts.personal'
          : 'pages.components.charts.activity',
      )
    "
    :group-title="
      t(
        data?.scope === 'global'
          ? 'pages.components.charts.roles'
          : 'pages.components.charts.devices',
      )
    "
    :groups="groups"
    :trend="data?.activityTrend ?? []"
    :actions="data?.actionBreakdown ?? []"
    :pending="isPending"
    :failed="isError"
    :busy="isFetching"
    :placeholder="isPlaceholderData"
    @retry="refetch()"
  />
</template>
