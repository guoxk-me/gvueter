<script setup lang="ts" generic="T extends object, F extends readonly FormField<T>[], R">
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { useAppI18n } from '@/locales';
import { useUnsavedGuard } from '@/composables/use-tab-lifecycle';
import SchemaForm from './SchemaForm.vue';
import type { FieldPath, FormField, FormCrossRule, SubmitValues } from './types';

const props = defineProps<{
  title: string;
  initialValues: T;
  fields: F;
  rules?: readonly FormCrossRule<T>[];
  steps: readonly { label: string; fields: readonly FieldPath<T>[] }[];
  submit: (values: SubmitValues<T, F>) => R | Promise<R>;
  finishLabel?: string;
}>();
const emit = defineEmits<{ saved: [saved: R] }>();
const { t } = useAppI18n();
const step = shallowRef(0);
const heading = useTemplateRef<HTMLElement>('heading');
const completed = shallowRef(false);
const started = shallowRef(false);
const snapshot = shallowRef<SubmitValues<T, F>>();
const finalStep = computed(() => step.value === props.steps.length - 1);
const names = computed(() => props.steps[step.value]?.fields ?? []);
// AI modified: a completed intermediate step still counts as unsaved work until final submission.
useUnsavedGuard(computed(() => started.value && !completed.value));
let returningToError = false;
watch(step, async () => {
  if (returningToError) {
    returningToError = false;
    return;
  }
  await nextTick();
  heading.value?.focus();
});
function reveal(name?: string) {
  const target = props.steps.findIndex((entry) => entry.fields.some((field) => field === name));
  if (target !== -1 && target !== step.value) {
    returningToError = true;
    step.value = target;
  }
}
async function advance(submission: SubmitValues<T, F>) {
  if (!finalStep.value) {
    snapshot.value = submission;
    started.value = true;
    step.value++;
    return;
  }
  const saved = await props.submit(submission);
  snapshot.value = submission;
  completed.value = true;
  emit('saved', saved);
}
function restart() {
  step.value = 0;
  started.value = false;
  completed.value = false;
  snapshot.value = undefined;
}
</script>
<template>
  <section class="space-y-4 rounded-xl border bg-card p-5">
    <h2 ref="heading" tabindex="-1" class="font-semibold">
      {{ title }} <span class="sr-only">{{ steps[step]?.label }}</span>
    </h2>
    <ol class="flex flex-wrap gap-4 text-sm">
      <li
        v-for="(entry, i) in steps"
        :key="i"
        :aria-current="step === i && !completed ? 'step' : undefined"
        :class="step === i ? 'font-semibold text-foreground' : 'text-muted-foreground'"
      >
        {{ i + 1 }}. {{ entry.label }}
      </li>
    </ol>
    <slot v-if="completed && snapshot" name="complete" :values="snapshot" :restart="restart">
      <p role="status">{{ t('form.savedSuccess') }}</p>
    </slot>
    <SchemaForm
      v-else-if="steps.length"
      protect-navigation
      save-shortcut
      :initial-values="initialValues"
      :fields="fields"
      :rules="rules"
      :validate-all-steps="finalStep"
      :display-fields="names"
      :submit="advance"
      @validation-failed="reveal"
    >
      <template #actions="{ isSubmitting }">
        <slot name="summary" :step="step" :values="snapshot" />
        <div class="flex flex-wrap justify-end gap-2">
          <Button
            v-if="step > 0"
            type="button"
            variant="outline"
            :disabled="isSubmitting"
            @click="step--"
            >{{ t('form.stepBack') }}</Button
          >
          <Button type="submit" :disabled="isSubmitting" :aria-busy="isSubmitting">{{
            isSubmitting
              ? t('common.saving')
              : finalStep
                ? (finishLabel ?? t('form.stepFinish'))
                : t('form.stepNext')
          }}</Button>
        </div>
      </template>
    </SchemaForm>
  </section>
</template>
