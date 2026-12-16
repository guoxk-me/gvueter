<script setup lang="ts">
import { computed, shallowRef, onScopeDispose, watch } from 'vue';
import { useSession } from '@/auth/session';
import { useAppI18n } from '@/locales';
import { useQueryRuntime } from '@/query/runtime';
import {
  getFileContent,
  listStoredFiles,
  filesQueryKeys,
  uploadStoredFile,
  type StoredFile,
} from '@/api/files';
import ImageThumbnail from '@/components/media/ImageThumbnail.vue';
import { FileUploadTrigger } from '@/components/ui/file-upload';
import { hasWriteReceipt } from '@/api/auth';
import { confirmWrite, uploadFingerprint } from '@/query/confirmed-write';
import RecordPicker from './RecordPicker.vue';
import type { PickerProps, PickerModel, PickerSource, PickerOption } from './types';

const props = defineProps<PickerProps & { accept?: string }>();
const emit = defineEmits<{ 'update:modelValue': [model: PickerModel] }>();
const session = useSession();
const runtime = useQueryRuntime();
const { t } = useAppI18n();
const upload = shallowRef<AbortController>();
const error = shallowRef('');
const prefix = computed(() => props.accept?.replace(/\*$/, '') ?? '');
function option(file: StoredFile) {
  return {
    id: file.id,
    label: file.originalName,
    thumbnail:
      file.mimeType.startsWith('image/') && file.sizeBytes <= 1048576 ? file.id : undefined,
    disabled: !file.mimeType.startsWith(prefix.value),
  };
}
const source = computed<PickerSource>(() => ({
  queryRoot: filesQueryKeys.list,
  key: 'files:' + prefix.value,
  async load(query, signal) {
    const page = await listStoredFiles({ ...query, mimePrefix: prefix.value }, signal);
    return { total: page.total, records: page.records.map(option) };
  },
  async resolve(id, signal) {
    const [row] = (await listStoredFiles({ id, mimePrefix: prefix.value }, signal)).records;
    return row && row.id === id ? option(row) : undefined;
  },
}));
// AI modified: never attach an old account's upload after a session switch.
function cancel() {
  upload.value?.abort();
  upload.value = undefined;
  error.value = '';
}
watch(runtime.generation, cancel, { flush: 'sync' });
onScopeDispose(cancel);
async function add(files: File[], select: (row: PickerOption) => void) {
  if (upload.value || !runtime.identity.value) return;
  const controller = new AbortController();
  upload.value = controller;
  error.value = '';
  const owner = runtime.identity.value.context;
  try {
    for (const file of files) {
      if (controller.signal.aborted) return;
      if (!file.type.startsWith(prefix.value)) throw Error(t('pages.system.resources.issue'));
      // AI modified: never issue a fresh write ID for an unresolved upload.
      const saved = await confirmWrite(
        runtime,
        'upload-file',
        () => uploadFingerprint(file),
        (operationId, authContext) =>
          uploadStoredFile(file, {
            authContext,
            operationId,
            signal: controller.signal,
          }),
        (id, context) => hasWriteReceipt('upload-file', id, context),
      );
      if (controller.signal.aborted) return;
      if (saved) select(option(saved));
      else {
        // A boolean receipt cannot distinguish two files with the same name.
        error.value = t('pages.system.resources.uploadConfirmed');
      }
    }
  } catch (reason) {
    if (!controller.signal.aborted)
      error.value = reason instanceof Error ? reason.message : t('pages.system.resources.issue');
  } finally {
    if (upload.value === controller) upload.value = undefined;
    await runtime.client.invalidateQueries({ queryKey: filesQueryKeys.list(owner) });
  }
}
</script>
<template>
  <RecordPicker
    v-if="session.can({ action: 'manage', subject: 'File' })"
    v-bind="props"
    :disabled="disabled || !!upload"
    :label="label ?? t('pages.system.resources.pickFile')"
    :source="source"
    @closed="cancel"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template #thumbnail="{ row }"
      ><ImageThumbnail
        v-if="row.thumbnail"
        :src="row.thumbnail"
        :load="getFileContent"
        :alt="row.label"
        :size="32"
    /></template>
    <template #upload="{ uploaded }"
      ><FileUploadTrigger
        compact
        :multiple="!!multiple"
        :accept="accept"
        :disabled="!!upload"
        :loading="!!upload"
        :label="t('pages.system.files.uploadButton')"
        @files-selected="(files) => add(files, uploaded)"
      />
      <p v-if="error" role="alert">{{ error }}</p></template
    >
  </RecordPicker>
</template>
