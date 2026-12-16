<script setup lang="ts" generic="S extends object">
import { shallowRef, watch } from 'vue';
import { Bookmark, Trash2 } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useAppI18n } from '@/locales';
import type { DataTableProps } from './types';

const props = defineProps<{
  storageKey: string;
  schema: NonNullable<DataTableProps<object, S, unknown>['presetSchema']>;
  search: S;
  disabled: boolean;
}>();
const emit = defineEmits<{ apply: [search: S] }>();
const { t } = useAppI18n();
const open = shallowRef(false);
const name = shallowRef('');
const error = shallowRef('');
type Preset = { name: string; search: S };
const presets = shallowRef<Preset[]>([]);
watch(
  () => props.storageKey,
  () => {
    open.value = false;
  },
);
watch(open, (visible) => {
  if (!visible) return;
  name.value = '';
  error.value = '';
  presets.value = [];
  try {
    // AI modified: only resource-approved filter fields may survive a reload.
    const stored: unknown = JSON.parse(localStorage.getItem(props.storageKey) ?? '[]');
    if (!Array.isArray(stored)) throw new Error();
    for (const entry of stored) {
      if (!entry || typeof entry.name !== 'string' || !entry.name.trim() || entry.name.length > 40)
        continue;
      const checked = props.schema.safeParse(entry.search);
      if (checked.success) presets.value.push({ name: entry.name, search: checked.data });
    }
  } catch {
    error.value = t('table.advanced.storageError');
  }
});
function persist(next: Preset[]) {
  try {
    localStorage.setItem(props.storageKey, JSON.stringify(next));
    presets.value = next;
    error.value = '';
    name.value = '';
  } catch {
    error.value = t('table.advanced.storageError');
  }
}
function save() {
  const label = name.value.trim();
  if (!label || props.disabled) return;
  if (presets.value.some((entry) => entry.name === label)) {
    error.value = t('table.advanced.duplicate');
    return;
  }
  const checked = props.schema.safeParse(props.search);
  if (!checked.success) {
    error.value = t('table.advanced.invalid');
    return;
  }
  persist([...presets.value, { name: label, search: checked.data }]);
}
</script>
<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child
      ><Button type="button" variant="outline" :disabled="disabled"
        ><Bookmark />{{ t('table.advanced.presets') }}</Button
      ></PopoverTrigger
    >
    <PopoverContent align="end" class="w-80 max-w-[calc(100vw-2rem)] space-y-3">
      <p class="text-sm text-muted-foreground">{{ t('table.advanced.applied') }}</p>
      <div class="flex items-center gap-2">
        <Input
          :model-value="name"
          @update:model-value="name = String($event)"
          :maxlength="40"
          :placeholder="t('table.advanced.name')"
          :aria-label="t('table.advanced.name')"
          @keydown.enter.prevent="save"
        />
        <Button type="button" :disabled="disabled || !name.trim()" @click="save">{{
          t('common.save')
        }}</Button>
      </div>
      <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
      <ul v-if="presets.length" class="max-h-[40dvh] overflow-auto">
        <li v-for="entry in presets" :key="entry.name" class="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            class="min-w-0 flex-1 justify-start"
            :disabled="disabled"
            @click="
              emit('apply', entry.search);
              open = false;
            "
            ><span class="truncate">{{ entry.name }}</span></Button
          >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            :aria-label="t('common.delete') + ' ' + entry.name"
            @click="persist(presets.filter((p) => p.name !== entry.name))"
            ><Trash2
          /></Button>
        </li>
      </ul>
    </PopoverContent>
  </Popover>
</template>
