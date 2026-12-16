<script setup lang="ts">
import { useSession } from '@/auth/session';
import { useAppI18n } from '@/locales';
import RecordPicker from './RecordPicker.vue';
import type { PickerProps, PickerModel, PickerSource } from './types';
import { listUsers, getUser } from '@/api/users';
const source: PickerSource = {
  key: 'users',
  async load(query, signal) {
    const page = await listUsers(query, signal);
    return {
      total: page.total,
      records: page.records.map((row) => ({
        id: row.id,
        label: row.displayName + ' · ' + row.username,
      })),
    };
  },
  async resolve(id, signal) {
    const row = await getUser(id, signal);
    return { id: row.id, label: row.displayName + ' · ' + row.username };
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
    :label="label ?? t('nav.pages.users')"
    :source="source"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
