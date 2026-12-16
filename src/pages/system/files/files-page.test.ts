import { shallowRef } from 'vue';
import { mount } from '@vue/test-utils';
import { VueQueryPlugin } from '@tanstack/vue-query';
import { test, expect, vi } from 'vite-plus/test';
import { sessionKey } from '@/auth/session';
import { createQueryRuntime, queryRuntimeKey } from '@/query/runtime';
import * as files from '@/api/files';
import { TableRowActions } from '@/components/table';
import FilesPage from './FilesPage.vue';

// AI modified: older servers omit usage counts. Only a known zero enables deletion in either layout.
test('unknown file usage is distinct from zero in table and grid', async () => {
  const runtime = createQueryRuntime({
    identity: shallowRef({ accountId: 'a', context: 'test-files' }),
    notify: vi.fn(),
  });
  const legacy = {
    id: 'old',
    originalName: 'old.txt',
    mimeType: 'text/plain',
    sizeBytes: 1,
    category: 'document',
    storageDriver: 'local',
    sha256: 'hash',
    uploaderId: 'a',
    uploaderName: 'a',
    url: '/demo',
    downloadUrl: '/download',
    createdAt: '2026-01-01',
  };
  vi.spyOn(files, 'listStoredFiles').mockResolvedValue({
    total: 2,
    records: [legacy, { ...legacy, id: 'new', originalName: 'new.txt', referenceCount: 0 }],
  });
  vi.spyOn(files, 'storageSummary').mockResolvedValue({ total: 2, bytes: 2, unused: 1 });
  const wrapper = mount(FilesPage, {
    global: {
      provide: {
        [queryRuntimeKey as symbol]: runtime,
        [sessionKey as symbol]: { can: () => true },
      },
      plugins: [[VueQueryPlugin, { queryClient: runtime.client }]],
      stubs: { RouterLink: true, FilePreviewDialog: true, FileUploadDialog: true },
    },
  });
  try {
    for (const layout of ['tbody tr[data-row-id]', 'article']) {
      await vi.waitFor(() => expect(wrapper.findAll(layout)).toHaveLength(2));
      const [old, current] = wrapper.findAll(layout);
      expect(old!.text()).toContain('引用状态未知');
      expect(old!.get('[role="checkbox"]').attributes('disabled')).toBeDefined();
      expect(current!.get('[role="checkbox"]').attributes('disabled')).toBeUndefined();
      expect(
        old!
          .getComponent(TableRowActions)
          .props('actions')
          .find((action) => action.id === 'delete')?.disabled,
      ).toBe(true);
      expect(
        current!
          .getComponent(TableRowActions)
          .props('actions')
          .find((action) => action.id === 'delete')?.disabled,
      ).toBe(false);
      if (layout !== 'article')
        await wrapper
          .findAll('button')
          .find((button) => button.text() === '网格')!
          .trigger('click');
    }
  } finally {
    wrapper.unmount();
    runtime.dispose();
    vi.restoreAllMocks();
  }
});
