<script setup lang="ts">
import { useSession } from '@/auth/session';
import { useAppI18n } from '@/locales';
import RecordPicker from './RecordPicker.vue';
import type { PickerProps, PickerModel, PickerSource } from './types';
import { listRoles, getRole } from '@/api/roles';
const source: PickerSource = {
  key: 'roles',
  async load(query, signal) {
    const page = await listRoles(query, signal);
    return {
      total: page.total,
      records: page.records.map((row) => ({ id: row.id, label: row.name })),
    };
  },
  async resolve(id, signal) {
    const row = await getRole(id, signal);
    return { id: row.id, label: row.name };
  },
};

const session = useSession();
const { t } = useAppI18n();
const props = defineProps<PickerProps>();
const emit = defineEmits<{ 'update:modelValue': [model: PickerModel] }>();
</script>
<template>
  <RecordPicker
    v-if="session.can({ superAdminOnly: true })"
    v-bind="props"
    :label="label ?? t('nav.pages.roles')"
    :source="source"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
