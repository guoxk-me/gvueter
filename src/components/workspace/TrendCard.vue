<script setup lang="ts">
import { ActivityChart, DistributionChart, ChartPeriod } from '@/components/chart';
import type { ActivityDay, Distribution } from '@/types/dashboard';
import { useAppI18n } from '@/locales';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
defineProps<{
  title: string;
  groupTitle: string;
  trend: ActivityDay[];
  groups: Distribution[];
  actions: Distribution[];
  pending: boolean;
  busy: boolean;
  failed: boolean;
  placeholder?: boolean;
}>();
defineEmits<{ retry: [] }>();
const days = defineModel<number>({ required: true });
const { t } = useAppI18n();
</script>
<template>
  <section class="grid min-w-0 gap-3" :aria-label="title">
    <header class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="font-semibold">{{ title }}</h2>
      <ChartPeriod v-model="days" />
    </header>
    <div v-if="failed" role="alert" class="flex items-center gap-2 text-sm">
      {{ t('form.loadFailed')
      }}<Button variant="outline" :disabled="busy" @click="$emit('retry')">{{
        t('common.retry')
      }}</Button>
    </div>
    <div v-else-if="pending" class="grid gap-3 xl:grid-cols-[2fr_1fr_1fr]">
      <Skeleton v-for="card in 3" :key="card" class="h-56 w-full rounded-xl" />
    </div>
    <div
      v-else
      class="grid min-w-0 gap-3 xl:grid-cols-[2fr_1fr_1fr]"
      :class="placeholder && 'opacity-60'"
      :aria-busy="busy"
    >
      <ActivityChart kind="area" :days="trend" :title="t('pages.components.charts.trend')" />
      <DistributionChart :entries="groups" :title="groupTitle" />
      <DistributionChart :entries="actions" :title="t('pages.components.charts.actions')" />
    </div>
  </section>
</template>
