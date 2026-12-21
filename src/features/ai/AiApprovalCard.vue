<script setup lang="ts">
import { ref } from 'vue';
import { ShieldCheck, LoaderCircle } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useAppI18n } from '@/locales';
import type { Decision, Proposal } from './tool-execution';
const { t } = useAppI18n();
defineProps<{ changes: Proposal[]; busy: boolean }>();
const emit = defineEmits<{ decide: [decision: Decision] }>();
const isEditing = ref(false),
  reason = ref('');
</script>
<template>
  <section class="rounded-xl border border-primary/25 bg-card p-3 shadow-sm">
    <h3 class="flex items-center gap-2 font-semibold">
      <ShieldCheck class="size-4 text-primary" />{{ t('shell.ai.approval') }}
    </h3>
    <div v-for="(change, index) in changes" :key="index" class="mt-3 border-t pt-3">
      <strong class="text-xs"
        >{{ index + 1 }} ·
        {{
          change.toolName === 'departments_transfer_members'
            ? t('shell.ai.transfer')
            : t('shell.ai.publish')
        }}</strong
      >
      <p class="mt-1 leading-6 whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">
        {{ change.preview }}
      </p>
    </div>
    <Textarea
      v-if="isEditing"
      :model-value="reason"
      @update:model-value="reason = String($event)"
      class="mt-3"
      :placeholder="t('shell.ai.reason')"
      maxlength="800"
    />
    <div class="mt-4 flex flex-wrap justify-end gap-2">
      <template v-if="isEditing">
        <Button variant="ghost" @click="isEditing = false">{{ t('shell.ai.back') }}</Button>
        <Button
          :disabled="!reason.trim() || busy"
          @click="emit('decide', { approved: false, reason: reason.trim() })"
          >{{ t('shell.ai.revise') }}</Button
        >
      </template>
      <template v-else>
        <Button
          variant="ghost"
          :disabled="busy"
          @click="emit('decide', { approved: false, reason: '' })"
          >{{ t('shell.ai.reject') }}</Button
        >
        <Button variant="outline" :disabled="busy" @click="isEditing = true">{{
          t('shell.ai.edit')
        }}</Button>
        <Button :disabled="busy" @click="emit('decide', { approved: true })"
          ><LoaderCircle v-if="busy" class="animate-spin" />{{
            busy ? t('shell.ai.writing') : t('shell.ai.approve')
          }}</Button
        >
      </template>
    </div>
  </section>
</template>
