import { computed, shallowRef, watch, type Ref } from 'vue';
import { snapshotKey } from '@/composables/state-snapshot';
import { readField } from './field-path';
import { isCompatibleFieldValue } from './schema-field-values';
import type { FieldPath, FormField } from './types';

export interface LocalFormDraft<T extends object> {
  accountId: string;
  page: string;
  recordId: string | number;
  fields: readonly FieldPath<T>[];
}

// AI modified: a mounted form belongs to one editor. Never write its values under another identity.
export function useLocalFormDraft<T extends object>(
  props: { draft?: LocalFormDraft<T>; fields: readonly FormField<T>[]; active: boolean },
  initial: T,
  values: Readonly<Ref<T>>,
  baseline: Readonly<Ref<object>>,
  restoreField: (field: FormField<T>, next: unknown) => void,
) {
  const key = computed(() => {
    const config = props.draft;
    return config?.accountId && config.page && config.recordId !== ''
      ? 'gvueter:draft:' + snapshotKey([config.accountId, config.page, config.recordId])
      : '';
  });
  const storageKey = key.value;
  const available = shallowRef<Record<string, unknown>>();
  const storageFailed = shallowRef(false);
  const allowed = computed(() =>
    props.fields.filter(
      (field) =>
        props.draft?.fields.includes(field.name) &&
        !/password|passwd|secret|token|api.?key|private.?key|credential|otp|pin.?code/i.test(
          field.name,
        ) &&
        !['password', 'pin-input', 'upload', 'field-array', 'richtext'].includes(field.control),
    ),
  );
  function discard() {
    if (!storageKey || key.value !== storageKey) return;
    try {
      localStorage.removeItem(storageKey);
      available.value = undefined;
      storageFailed.value = false;
    } catch {
      storageFailed.value = true;
    }
  }
  if (storageKey) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const saved: unknown = JSON.parse(raw);
        if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
          const entries = Object.entries(saved).filter(([name, next]) =>
            allowed.value.some(
              (field) => field.name === name && isCompatibleFieldValue(initial, field, next),
            ),
          );
          if (entries.length) available.value = Object.fromEntries(entries);
          else discard();
        } else discard();
      }
    } catch {
      discard();
    }
    // AI modified: discard can unblock edits made while recovery was still offered.
    watch([values, baseline, available], () => {
      if (storageKey !== key.value || !props.active || available.value) return;
      const changes = allowed.value.flatMap((field) => {
        const next = readField(values.value, field.name);
        return snapshotKey(next) === snapshotKey(readField(baseline.value, field.name))
          ? []
          : [[field.name, next]];
      });
      if (!changes.length) {
        discard();
        return;
      }
      try {
        localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(changes)));
        storageFailed.value = false;
      } catch {
        storageFailed.value = true;
      }
    });
  }
  function restore() {
    if (!available.value || key.value !== storageKey || !props.active) return;
    for (const field of allowed.value) {
      const next = available.value[field.name];
      if (next !== undefined && isCompatibleFieldValue(initial, field, next))
        restoreField(field, next);
    }
    available.value = undefined;
  }
  return {
    hasDraft: computed(() => !!available.value && storageKey === key.value),
    storageFailed,
    restore,
    discard,
  };
}
