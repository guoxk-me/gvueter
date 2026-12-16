import { afterEach, expect, test, vi } from 'vite-plus/test';
import { mount, flushPromises } from '@vue/test-utils';
import { type Component } from 'vue';
import FormDrawer from './FormDrawer.vue';
import type { FormHandle, GuardOutcome } from './types';

const wrappers: ReturnType<typeof mount>[] = [];
afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount());
  document.body.innerHTML = '';
});

interface Editor extends FormHandle {
  requestClose: () => Promise<GuardOutcome>;
}

function fixture(
  load: (context: { mode: 'edit'; id: string }) => Promise<{ name: string }>,
  submit = vi.fn(async () => 'saved'),
) {
  const wrapper = mount(FormDrawer as Component, {
    attachTo: document.body,
    props: {
      open: true,
      context: { mode: 'edit', id: '1' },
      title: '抽屉编辑',
      side: 'right',
      fields: [{ name: 'name', label: '姓名', control: 'input' }],
      load,
      submit,
    },
  });
  wrappers.push(wrapper);
  return { wrapper, handle: wrapper.vm as unknown as Editor, submit };
}

test('FormDrawer shares loading gate, stale read isolation, context snapshot, and retry', async () => {
  let oldRead!: (values: { name: string }) => void;
  const load = vi.fn((context: { id: string }) =>
    context.id === '1'
      ? new Promise<{ name: string }>((resolve) => {
          oldRead = resolve;
        })
      : Promise.resolve({ name: 'drawer-second' }),
  );
  const { wrapper, handle, submit } = fixture(load);
  await flushPromises();
  expect(document.querySelector('[data-slot="sheet-content"]')?.getAttribute('data-side')).toBe(
    'right',
  );
  expect(await handle.submit()).toEqual({ status: 'not-executed' });
  await handle.requestClose();
  await wrapper.setProps({ open: false });
  await wrapper.setProps({ open: true, context: { mode: 'edit', id: '2' } });
  await flushPromises();
  oldRead({ name: 'stale' });
  await flushPromises();
  expect(document.querySelector('input')?.value).toBe('drawer-second');
  await wrapper.setProps({ context: { mode: 'edit', id: '3' } });
  await handle.submit();
  expect(submit).toHaveBeenCalledWith({ name: 'drawer-second' }, { mode: 'edit', id: '2' });
});

test('FormDrawer protects unsaved drafts on close and supports retry after load failure', async () => {
  const load = vi
    .fn()
    .mockRejectedValueOnce(new Error('drawer load failed'))
    .mockResolvedValue({ name: 'loaded' });
  const { handle } = fixture(load);
  await flushPromises();
  expect(document.body.textContent).toContain('drawer load failed');
  [...document.querySelectorAll('button')]
    .find((button) => button.textContent?.includes('重试读取'))!
    .click();
  await flushPromises();

  const input = document.querySelector('input')!;
  input.value = 'edited';
  input.dispatchEvent(new Event('input'));
  await flushPromises();

  const closing = handle.requestClose();
  await flushPromises();
  [...document.querySelectorAll('button')]
    .find((button) => button.textContent === '继续编辑')!
    .click();
  expect(await closing).toEqual({ status: 'cancelled' });
  expect(document.querySelector('input')?.value).toBe('edited');
});

test('editing a changed resource stops the write and requires confirmation before reloading', async () => {
  const load = vi.fn().mockResolvedValueOnce({ name: 'old' }).mockResolvedValue({ name: 'latest' });
  const { wrapper, handle, submit } = fixture(load);
  await wrapper.setProps({ checkForChanges: true });
  await flushPromises();
  const input = document.querySelector('input')!;
  input.value = 'mine';
  input.dispatchEvent(new Event('input'));
  await flushPromises();
  expect((await handle.submit()).status).toBe('not-executed');
  await flushPromises();
  expect(submit).not.toHaveBeenCalled();
  expect(input.value).toBe('mine');
  expect(document.body.textContent).toContain('记录已被修改');
  const click = async (label: string) => {
    [...document.querySelectorAll('button')]
      .find((button) => button.textContent?.trim() === label)!
      .click();
    await flushPromises();
  };
  await click('载入最新内容');
  await click('继续编辑');
  expect(input.value).toBe('mine');
  await click('载入最新内容');
  await click('放弃修改');
  expect(document.querySelector('input')?.value).toBe('latest');
  expect(handle.isDirty).toBe(false);
  expect((await handle.submit()).status).toBe('success');
  expect(submit).toHaveBeenCalledTimes(1);
});
