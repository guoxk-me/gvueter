<script setup lang="ts">
import { useSession } from '@/auth/session';
import { useAppI18n } from '@/locales';
import RecordPicker from './RecordPicker.vue';
import type { PickerProps, PickerModel, PickerSource } from './types';
import { listDepartmentOptions } from '@/api/departments';
const source: PickerSource = {
  key: 'departments',
  load: listDepartmentOptions,
  resolve: async (id, signal) =>
    (await listDepartmentOptions({ keyword: id, page: 1, pageSize: 1 }, signal)).records.find(
      (row) => row.id === id,
    ),
};

const session = useSession();
const { t } = useAppI18n();
const props = defineProps<PickerProps>();
const emit = defineEmits<{ 'update:modelValue': [model: PickerModel] }>();
</script>
<template>
  <RecordPicker
    v-if="session.can({ action: 'read', subject: 'Department' })"
    v-bind="props"
    :label="label ?? t('nav.pages.departments')"
    :source="source"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
