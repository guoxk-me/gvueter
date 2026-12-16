import { expect, test, vi } from 'vite-plus/test';
import { mount, flushPromises } from '@vue/test-utils';
import { shallowRef } from 'vue';
import { VueQueryPlugin } from '@tanstack/vue-query';
import { sessionKey } from '@/auth/session';
import { createQueryRuntime, queryRuntimeKey } from '@/query/runtime';
import * as auth from '@/api/auth';
import * as files from '@/api/files';
import { FileUploadTrigger } from '@/components/ui/file-upload';
import FilePicker from './FilePicker.vue';

// AI modified: a lost response must not duplicate a stored file or select a guessed ID.
test('picker reuses the receipt after a lost upload and selects only the replayed ID', async () => {
  const runtime = createQueryRuntime({
    identity: shallowRef({ accountId: 'a', context: 'picker-a' }),
    notify: vi.fn(),
    storage: sessionStorage,
  });
  const upload = vi
    .spyOn(files, 'uploadStoredFile')
    .mockRejectedValueOnce(Error('lost'))
    .mockResolvedValueOnce({
      id: 'stored',
      originalName: 'demo.txt',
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
    });
  vi.spyOn(files, 'listStoredFiles').mockResolvedValue({ records: [], total: 0 });
  const receipt = vi.spyOn(auth, 'hasWriteReceipt').mockResolvedValue(false);
  const wrapper = mount(FilePicker, {
    attachTo: document.body,
    global: {
      provide: {
        [queryRuntimeKey as symbol]: runtime,
        [sessionKey as symbol]: { can: () => true },
      },
      plugins: [[VueQueryPlugin, { queryClient: runtime.client }]],
    },
  });
  try {
    await wrapper.get('button').trigger('click');
    await flushPromises();
    const pick = () =>
      wrapper
        .getComponent(FileUploadTrigger)
        .vm.$emit('filesSelected', [new File(['x'], 'demo.txt', { type: 'text/plain' })]);
    pick();
    await vi.waitFor(() => expect(document.body.textContent).toContain('沿用原操作编号'));
    const id = upload.mock.calls[0]![1]?.operationId;
    expect(id).toBeTruthy();
    expect(receipt).toHaveBeenCalledWith('upload-file', id, 'picker-a');
    expect(upload).toHaveBeenCalledTimes(1);
    pick();
    await vi.waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
    expect(upload.mock.calls[1]![1]?.operationId).toBe(id);
    expect(runtime.operations.pending.value).toHaveLength(0);
    const accept = Array.from(document.querySelectorAll('button')).find(
      (node) => node.textContent?.trim() === '使用所选项',
    )!;
    accept.click();
    await flushPromises();
    expect(wrapper.emitted('update:modelValue')).toEqual([['stored']]);

    // AI modified: a receipt without a file ID prompts selection instead of a second upload.
    await wrapper.get('button').trigger('click');
    await flushPromises();
    upload.mockRejectedValueOnce(Error('lost again'));
    receipt.mockResolvedValueOnce(true);
    pick();
    await vi.waitFor(() => expect(document.body.textContent).toContain('上传已确认'));
    expect(upload).toHaveBeenCalledTimes(3);
    expect(runtime.operations.pending.value).toHaveLength(0);
    expect(wrapper.emitted('update:modelValue')).toEqual([['stored']]);
  } finally {
    wrapper.unmount();
    runtime.dispose();
    vi.restoreAllMocks();
  }
});

// AI modified: simulate deleting a file elsewhere while the picker still has a fresh page.
test('file invalidation refreshes selected labels and options in the same account', async () => {
  const runtime = createQueryRuntime({
    identity: shallowRef({ accountId: 'a', context: 'picker-a' }),
    notify: vi.fn(),
  });
  const stored = {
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
  const list = vi
    .spyOn(files, 'listStoredFiles')
    .mockResolvedValue({ records: [stored], total: 1 });
  const wrapper = mount(FilePicker, {
    attachTo: document.body,
    props: { modelValue: 'old' },
    global: {
      provide: {
        [queryRuntimeKey as symbol]: runtime,
        [sessionKey as symbol]: { can: () => true },
      },
      plugins: [[VueQueryPlugin, { queryClient: runtime.client }]],
    },
  });
  try {
    await wrapper.get('button').trigger('click');
    await vi.waitFor(() =>
      expect(document.querySelector('[role="dialog"]')?.textContent).toContain('old.txt'),
    );
    expect(wrapper.text()).toContain('old.txt');
    const cancel = Array.from(
      document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    ).find((button) => button.textContent?.trim() === '取消');
    expect(cancel).toBeDefined();
    cancel!.click();
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
    list.mockResolvedValue({ records: [], total: 0 });
    const queryKey = files.filesQueryKeys.list('picker-a');
    runtime.client.removeQueries({ queryKey, type: 'inactive' });
    await runtime.client.invalidateQueries({ queryKey });
    await flushPromises();
    await wrapper.get('button').trigger('click');
    await vi.waitFor(() =>
      expect(document.querySelector('[role="dialog"]')?.textContent).toContain('暂无记录'),
    );
    expect(wrapper.text()).not.toContain('old.txt');
  } finally {
    wrapper.unmount();
    runtime.dispose();
    vi.restoreAllMocks();
  }
});
