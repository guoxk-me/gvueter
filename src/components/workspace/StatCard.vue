<script setup lang="ts">
import type { Component } from 'vue';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { useAppI18n } from '@/locales';
defineProps<{
  title: string;
  icon: Component;
  count?: string | number;
  unit?: string;
  hint: string;
  pending?: boolean;
  failed?: boolean;
  busy?: boolean;
}>();
defineEmits<{ retry: [] }>();
const { t } = useAppI18n();
</script>
<template>
  <div class="min-w-0 rounded-xl border border-border/60 bg-card p-5">
    <div class="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
      <span>{{ title }}</span
      ><component :is="icon" :size="16" aria-hidden="true" />
    </div>
    <div class="mt-3 flex min-h-8 flex-wrap items-baseline gap-2">
      <Skeleton v-if="pending" class="h-8 w-16" />
      <div v-else-if="failed" role="alert" class="flex flex-wrap items-center gap-2 text-xs">
        {{ t('form.loadFailed')
        }}<Button size="sm" variant="outline" :disabled="busy" @click="$emit('retry')">{{
          t('common.retry')
        }}</Button>
      </div>
      <template v-else
        ><span class="text-2xl font-semibold tabular-nums">{{ count ?? '—' }}</span>
        <span v-if="unit" class="text-xs text-muted-foreground">{{ unit }}</span></template
      >
    </div>
    <p class="mt-1.5 text-xs text-muted-foreground">{{ hint }}</p>
  </div>
</template>
