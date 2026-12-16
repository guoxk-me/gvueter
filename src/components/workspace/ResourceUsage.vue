<script setup lang="ts">
import { formatBytes } from '@/utils';
import { useAppI18n } from '@/locales';
defineProps<{ total: number; bytes: number; unused: number }>();
const { t } = useAppI18n();
</script>
<template>
  <dl class="grid gap-3 text-sm">
    <div>
      <dt class="text-xs text-muted-foreground">{{ t('pages.workspace.size') }}</dt>
      <dd class="text-2xl font-semibold tabular-nums">{{ formatBytes(bytes) }}</dd>
    </div>
    <div class="flex justify-between gap-2">
      <dt>{{ t('pages.workspace.count') }}</dt>
      <dd class="tabular-nums">{{ total }}</dd>
    </div>
    <div class="flex justify-between gap-2">
      <dt>{{ t('pages.workspace.unused') }}</dt>
      <dd class="tabular-nums">{{ unused }}</dd>
    </div>
  </dl>
</template>
