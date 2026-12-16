<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query';
import { RouterLink } from 'vue-router';
import { isDefiniteRejection } from '@/query/error-policy';
import { useSession } from '@/auth/session';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogHeader,
  DialogDescription,
} from '@/components/ui/dialog';
import ImageThumbnail from '@/components/media/ImageThumbnail.vue';
import FileUploadDialog from './FileUploadDialog.vue';
import { PageContainer } from '@/components/layout';
import { formatBytes, formatDateTime } from '@/utils';
import { computed, shallowRef, watch } from 'vue';
import { FileText, Image as ImageIcon, Upload } from '@lucide/vue';
import { toast } from 'vue-sonner';
import { useTabModal } from '@/composables/use-tab-lifecycle';
import FilePreviewDialog from './FilePreviewDialog.vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DataTable,
  TableRowActions,
  type DataTableColumn,
  type TableQuery,
  type TableRequest,
  type TableRowAction,
} from '@/components/table';
import type { FormField } from '@/components/form';
import { useAppI18n } from '@/locales';
import { useQueryRuntime } from '@/query/runtime';
import {
  storageSummary,
  fileReferences,
  getFileContent,
  filesQueryKeys,
  deleteStoredFile,
  listStoredFiles,
  type StoredFile,
} from '@/api/files';

interface FileSearch {
  usage: string | null;
  kind: string | null;
  keyword: string;
  category: string | null;
}

const { t } = useAppI18n();
const runtime = useQueryRuntime();

const authContextKey = computed(() => runtime.identity.value?.context ?? '');
// AI modified: statistics and source details never share a cache across identities.
const session = useSession();
const grid = shallowRef(false);
const referenceOpen = shallowRef(false);
const referenceFile = shallowRef<StoredFile>();
const summary = useQuery({
  queryKey: computed(() => [...filesQueryKeys.list(authContextKey.value), 'summary']),
  queryFn: ({ signal }) => storageSummary(signal),
  enabled: computed(() => !!authContextKey.value),
});
const references = useQuery({
  queryKey: computed(() => [
    ...filesQueryKeys.list(authContextKey.value),
    'refs',
    referenceFile.value?.id,
  ]),
  queryFn: ({ signal }) => fileReferences(referenceFile.value!.id, signal),
  enabled: computed(() => referenceOpen.value && !!referenceFile.value),
});
// AI modified: legacy responses without usage information cannot authorize cleanup.
function canDelete(row: StoredFile) {
  return row.referenceCount === 0;
}
function usageLabel(row: StoredFile) {
  if (row.referenceCount === undefined) return t('pages.system.resources.unknownUsage');
  return row.referenceCount || t('pages.system.resources.unused');
}
function showReferences(row: StoredFile) {
  referenceFile.value = row;
  referenceOpen.value = true;
}
function sourcePath(source: { sourceId: string; kind: string }) {
  if (source.kind === 'logo')
    return session.can({ action: 'manage', subject: 'Setting' }) ? '/system/settings' : '';
  if (!source.sourceId) return '';
  return session.can({ superAdminOnly: true })
    ? '/system/users/' + encodeURIComponent(source.sourceId)
    : '/profile';
}
const types = computed(() => [
  { value: '', label: t('pages.system.resources.all') },
  { value: 'image', label: t('pages.system.files.categories.image') },
  { value: 'audio', label: t('pages.system.resources.audio') },
  { value: 'video', label: t('pages.system.resources.video') },
  { value: 'document', label: t('pages.system.files.categories.document') },
]);
const uploadDialogOpen = shallowRef(false);
const previewOpen = shallowRef(false);
const previewFile = shallowRef<StoredFile | null>(null);

useTabModal(computed(() => uploadDialogOpen.value || previewOpen.value || referenceOpen.value));
watch(
  runtime.generation,
  () => {
    referenceOpen.value = false;
    referenceFile.value = undefined;
    previewOpen.value = false;
    previewFile.value = null;
    uploadDialogOpen.value = false;
  },
  { flush: 'sync' },
);
const categoryOptions = computed(() => [
  { label: t('pages.system.files.categories.image'), value: 'image' },
  { label: t('pages.system.files.categories.document'), value: 'document' },
  { label: t('pages.system.files.categories.general'), value: 'general' },
]);

const searchFields = computed(
  () =>
    [
      {
        name: 'keyword',
        label: t('pages.system.files.search.keyword'),
        control: 'input',
        props: { placeholder: t('pages.system.files.search.keywordPlaceholder') },
      },
      {
        name: 'category',
        label: t('pages.system.files.search.category'),
        control: 'select',
        props: {
          options: categoryOptions.value,
          placeholder: t('pages.system.files.search.categoryPlaceholder'),
          nullable: true,
        },
      },
      {
        name: 'kind',
        label: t('pages.system.resources.type'),
        control: 'select',
        props: { options: types.value.filter((option) => option.value), nullable: true },
      },
      {
        name: 'usage',
        label: t('pages.system.resources.usage'),
        control: 'select',
        props: {
          options: [
            { value: 'used', label: t('pages.system.resources.used') },
            { value: 'unused', label: t('pages.system.resources.unused') },
          ],
          nullable: true,
        },
      },
    ] as const satisfies readonly FormField<FileSearch>[],
);

const searchDefaults: FileSearch = {
  usage: null,
  kind: null,
  keyword: '',
  category: null,
};

const columns = computed<readonly DataTableColumn<StoredFile>[]>(() => [
  {
    id: 'originalName',
    title: t('pages.system.files.columns.name'),
    field: 'originalName',
    minWidth: 240,
  },
  {
    id: 'category',
    title: t('pages.system.files.columns.category'),
    field: 'category',
    width: 110,
    exportValue: (row) => getCategoryLabel(row.category),
  },
  {
    id: 'mimeType',
    title: t('pages.system.files.columns.mimeType'),
    field: 'mimeType',
    width: 160,
  },
  {
    id: 'sizeBytes',
    title: t('pages.system.files.columns.size'),
    field: 'sizeBytes',
    width: 100,
    exportValue: (row) => formatBytes(row.sizeBytes),
  },
  {
    id: 'uploaderName',
    title: t('pages.system.files.columns.uploader'),
    field: 'uploaderName',
    width: 120,
  },
  {
    id: 'createdAt',
    title: t('pages.system.files.columns.time'),
    field: 'createdAt',
    width: 165,
    exportValue: (row) => formatDateTime(row.createdAt),
  },
  {
    id: 'references',
    title: t('pages.system.resources.refs'),
    width: 126,
    read: (row) => row.referenceCount ?? t('pages.system.resources.unknownUsage'),
  },
  {
    id: 'actions',
    title: t('common.actions'),
    width: 180,
    // AI modified: use the shared table's fixed-column setting.
    fixed: 'right',
    hideable: false,
    exportable: false,
  },
]);

const query = (request: TableRequest<FileSearch, undefined>): TableQuery<StoredFile> => ({
  queryKey: [
    ...filesQueryKeys.list(authContextKey.value),
    request.search.kind,
    request.search.usage,
    request.search.keyword.trim(),
    request.search.category ?? '',
    request.page,
    request.pageSize,
  ],
  queryFn: async ({ signal }) => {
    const result = await listStoredFiles(
      {
        kind: request.search.kind ?? undefined,
        usage: request.search.usage ?? undefined,
        keyword: request.search.keyword,
        category: request.search.category ?? undefined,
        page: request.page,
        pageSize: request.pageSize,
      },
      signal,
    );
    return {
      records: result.records,
      total: result.total,
    };
  },
});

function getCategoryLabel(category: string): string {
  if (category === 'image') return t('pages.system.files.categories.image');
  if (category === 'document') return t('pages.system.files.categories.document');
  if (category === 'general') return t('pages.system.files.categories.general');
  return category;
}

async function copyFileUrl(row: StoredFile) {
  try {
    const absoluteUrl = new URL(row.url, window.location.origin).toString();
    await navigator.clipboard.writeText(absoluteUrl);
    toast.success(t('pages.system.files.copySuccess'));
  } catch {
    toast.error(t('pages.system.files.copyFailed'));
  }
}

function downloadFile(row: StoredFile) {
  window.open(row.downloadUrl, '_blank', 'noopener,noreferrer');
}

async function handleDelete(row: StoredFile) {
  if (!canDelete(row)) return;
  const queryKey = filesQueryKeys.list(authContextKey.value);
  await deleteStoredFile(row.id);
  if (queryKey[0] !== authContextKey.value) return;
  toast.success(t('pages.system.files.deleteSuccess'));
  // AI modified: revisiting a cached filter must not briefly display the deleted file.
  runtime.client.removeQueries({ queryKey, type: 'inactive' });
  await runtime.client.invalidateQueries({ queryKey });
}

// AI modified: reconcile by immutable ID. A repeat delete is safe only with the server's live reference guard.
async function verifyCleanup(ids: readonly (string | number)[]) {
  const owner = authContextKey.value;
  for (const id of ids) {
    if (!owner || owner !== authContextKey.value) return false;
    const { records, total } = await listStoredFiles({ id: String(id) });
    if (total && (total !== 1 || records[0]?.id !== id || records[0].referenceCount !== 0))
      return false;
  }
  if (owner !== authContextKey.value) return false;
  await runtime.client.invalidateQueries({ queryKey: filesQueryKeys.list(owner) });
  return true;
}
async function clean(ids: readonly (string | number)[]) {
  const owner = authContextKey.value;
  const failures = [];
  for (const id of ids) {
    if (authContextKey.value !== owner) throw Error(t('pages.system.resources.issue'));
    try {
      await deleteStoredFile(String(id));
    } catch (error) {
      // AI modified: a lost delete response cannot be retried as a confirmed failure.
      failures.push({
        id,
        unknown: !isDefiniteRejection(error),
        message: error instanceof Error ? error.message : t('pages.system.resources.issue'),
      });
    }
  }
  if (owner === authContextKey.value) {
    const queryKey = filesQueryKeys.list(owner);
    runtime.client.removeQueries({ queryKey, type: 'inactive' });
    await runtime.client.invalidateQueries({ queryKey });
  }
  return { failures };
}
function getRowActions(row: StoredFile): readonly TableRowAction[] {
  return [
    {
      id: 'preview',
      label: t('pages.system.files.actions.preview'),
      onClick: () => {
        previewFile.value = row;
        previewOpen.value = true;
      },
    },
    {
      id: 'download',
      label: t('pages.system.files.actions.download'),
      onClick: () => downloadFile(row),
    },
    {
      id: 'copy',
      label: t('pages.system.files.actions.copyUrl'),
      onClick: () => copyFileUrl(row),
    },
    {
      disabled: !canDelete(row),
      id: 'delete',
      label: t('common.delete'),
      variant: 'destructive',
      confirm: {
        title: t('pages.system.files.deleteConfirmTitle'),
        description: t('pages.system.files.deleteConfirmDescription', {
          name: row.originalName,
        }),
        confirmLabel: t('common.delete'),
      },
      onClick: () => handleDelete(row),
    },
  ];
}
</script>

<template>
  <PageContainer as="div">
    <div class="flex flex-wrap gap-2 items-center pb-2 text-sm">
      <span v-if="summary.data.value" class="mr-auto text-muted-foreground">{{
        t('pages.system.resources.summary', {
          ...summary.data.value,
          bytes: formatBytes(summary.data.value.bytes),
        })
      }}</span>
      <span v-if="summary.isError.value" role="alert"
        >{{ t('pages.system.resources.issue') }}
        <Button
          :disabled="summary.isFetching.value"
          size="sm"
          variant="outline"
          @click="summary.refetch()"
          >{{ t('common.retry') }}</Button
        ></span
      >
      <Button variant="outline" size="sm" as-child
        ><RouterLink to="/system/tasks">{{ t('nav.pages.tasks') }}</RouterLink></Button
      >
      <Button variant="outline" size="sm" @click="grid = !grid">{{
        grid ? t('pages.system.resources.list') : t('pages.system.resources.grid')
      }}</Button>
    </div>
    <DataTable
      selectable
      :is-row-selectable="canDelete"
      :batch-actions="[
        {
          id: 'cleanup',
          variant: 'destructive',
          label: t('pages.system.resources.clean'),
          eligible: canDelete,
          execute: clean,
          verify: verifyCleanup,
        },
      ]"
      fill-height
      class="min-w-0 rounded-xl bg-card text-[13px]"
      table-id="system-files"
      :label="t('nav.pages.files')"
      :query="query"
      :columns="columns"
      :search-fields="searchFields"
      :search-defaults="searchDefaults"
      search-summary
      :page-size="20"
      :page-size-options="[10, 20, 50]"
    >
      <template #toolbar>
        <div class="flex min-w-0 flex-1 items-center justify-between gap-3 max-md:basis-full">
          <p class="shrink-0 text-sm font-semibold">{{ t('nav.pages.files') }}</p>
          <Button size="sm" class="gap-1.5" @click="uploadDialogOpen = true">
            <Upload class="size-4" aria-hidden="true" />
            <span>{{ t('pages.system.files.uploadButton') }}</span>
          </Button>
        </div>
      </template>

      <template #cell-references="{ row }"
        ><Button variant="link" size="sm" @click="showReferences(row)">{{
          usageLabel(row)
        }}</Button></template
      >
      <template v-if="grid" #record-grid="{ rows, selected, toggle }">
        <div class="grid gap-3 p-2 grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))]">
          <article
            v-for="row in rows"
            :key="row.id"
            class="min-w-0 rounded-lg border p-3 space-y-2"
          >
            <div class="flex items-center justify-between">
              <Checkbox
                :aria-label="row.originalName"
                :disabled="!canDelete(row)"
                :model-value="selected.includes(row.id)"
                @update:model-value="(checked) => toggle(row.id, checked === true)"
              />
              <Button variant="link" size="sm" @click="showReferences(row)"
                >{{ t('pages.system.resources.refs') }} ·
                {{ row.referenceCount ?? t('pages.system.resources.unknownUsage') }}</Button
              >
            </div>
            <div class="flex h-28 justify-center items-center bg-muted/40 rounded-md">
              <ImageThumbnail
                v-if="row.mimeType.startsWith('image/') && row.sizeBytes <= 1048576"
                :src="row.id"
                :load="getFileContent"
                :alt="row.originalName"
                :size="96"
              />
              <FileText v-else class="size-10 text-muted-foreground" />
            </div>
            <p class="truncate font-medium" :title="row.originalName">{{ row.originalName }}</p>
            <p class="truncate text-xs text-muted-foreground">
              {{ formatBytes(row.sizeBytes) }} · {{ row.mimeType }}
            </p>
            <TableRowActions :actions="getRowActions(row)" :row-label="row.originalName" />
          </article>
        </div>
      </template>
      <template #cell-originalName="{ row }">
        <div class="flex min-w-0 items-center gap-2.5">
          <!-- AI modified: lazy-load small images through the authenticated client; large originals stay opt-in. -->
          <ImageThumbnail
            v-if="row.mimeType.startsWith('image/') && row.sizeBytes <= 1024 * 1024"
            :key="authContextKey + row.id"
            :size="32"
            :src="row.id"
            :load="getFileContent"
            :alt="row.originalName"
          />
          <div
            v-else
            class="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/60 bg-muted/40 text-muted-foreground"
          >
            <ImageIcon v-if="row.mimeType.startsWith('image/')" class="size-4" aria-hidden="true" />
            <FileText v-else class="size-4" aria-hidden="true" />
          </div>
          <div class="min-w-0">
            <p class="truncate font-medium text-foreground">{{ row.originalName }}</p>
            <p class="truncate font-mono text-[11px] text-muted-foreground">
              SHA256: {{ row.sha256.slice(0, 12) }}
            </p>
          </div>
        </div>
      </template>

      <template #cell-category="{ row }">
        <Badge variant="secondary">{{ getCategoryLabel(row.category) }}</Badge>
      </template>

      <template #cell-mimeType="{ row }">
        <span class="font-mono text-xs text-muted-foreground">{{ row.mimeType }}</span>
      </template>

      <template #cell-sizeBytes="{ row }">
        <span class="font-mono text-xs text-muted-foreground">
          {{ formatBytes(row.sizeBytes) }}
        </span>
      </template>

      <template #cell-createdAt="{ row }">
        <span class="font-mono text-xs text-muted-foreground">
          {{ formatDateTime(row.createdAt) }}
        </span>
      </template>

      <template #cell-actions="{ row }">
        <TableRowActions :actions="getRowActions(row)" :row-label="row.originalName" />
      </template>
    </DataTable>

    <Dialog v-model:open="referenceOpen">
      <DialogContent @close-auto-focus="!referenceOpen && (referenceFile = undefined)">
        <DialogHeader
          ><DialogTitle>{{ t('pages.system.resources.refs') }}</DialogTitle
          ><DialogDescription class="break-all">{{
            referenceFile?.originalName
          }}</DialogDescription></DialogHeader
        >
        <div v-if="references.isError.value" role="alert">
          {{ t('pages.system.resources.issue')
          }}<Button :disabled="references.isFetching.value" @click="references.refetch()">{{
            t('common.retry')
          }}</Button>
        </div>
        <p v-else-if="references.isPending.value" role="status">{{ t('common.loading') }}</p>
        <p v-else-if="!references.data.value?.length">{{ t('pages.system.resources.unused') }}</p>
        <div v-else class="max-h-[50vh] overflow-auto">
          <div v-for="(source, index) in references.data.value" :key="index" class="py-2">
            <RouterLink
              v-if="sourcePath(source)"
              class="text-primary underline"
              :to="sourcePath(source)"
              @click="referenceOpen = false"
              >{{ t(`pages.system.resources.${source.kind}`) }} {{ source.label }}</RouterLink
            >
            <span v-else>{{ t(`pages.system.resources.${source.kind}`) }} {{ source.label }}</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
    <FileUploadDialog v-model:open="uploadDialogOpen" />
    <FilePreviewDialog
      v-if="previewFile"
      :key="previewFile.id"
      :open="previewOpen"
      :file="previewFile"
      :size-label="formatBytes(previewFile.sizeBytes)"
      @close="previewOpen = false"
      @closed="!previewOpen && (previewFile = null)"
      @copy-link="copyFileUrl(previewFile)"
      @download="downloadFile(previewFile)"
    />
  </PageContainer>
</template>
