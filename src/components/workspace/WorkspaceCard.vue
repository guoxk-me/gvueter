<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAppI18n } from '@/locales';
defineProps<{ title: string; pending: boolean; failed: boolean; busy: boolean }>();
defineEmits<{ retry: [] }>();
const { t } = useAppI18n();
</script>
<template>
  <section class="min-w-0 rounded-xl border border-border/60 bg-card p-5" :aria-label="title">
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h3 class="text-sm font-semibold">{{ title }}</h3>
      <slot name="action" />
    </div>
    <div v-if="failed" role="alert" class="flex flex-wrap items-center gap-2 text-sm">
      {{ t('form.loadFailed')
      }}<Button variant="outline" size="sm" :disabled="busy" @click="$emit('retry')">{{
        t('common.retry')
      }}</Button>
    </div>
    <div v-else-if="pending" role="status" class="grid gap-3">
      <span class="sr-only">{{ t('common.loading') }}</span
      ><Skeleton v-for="index in 3" :key="index" class="h-6 w-full" />
    </div>
    <slot v-else />
  </section>
</template>
