import { test, expect, vi } from 'vite-plus/test';
import { mount, flushPromises } from '@vue/test-utils';
import { shallowRef } from 'vue';
import { VueQueryPlugin } from '@tanstack/vue-query';
import { ApiError } from '@/http';
import { createQueryRuntime, queryRuntimeKey } from '@/query/runtime';
import RecordPicker from './RecordPicker.vue';
import type { PickerSource } from './types';

// AI modified: exercise the public model across pages, including cancellation and disabled records.
test('picker stages a cross-page selection and restores the saved labels after cancel', async () => {
  const identity = shallowRef({ accountId: 'a', context: 'test-picker' });
  const runtime = createQueryRuntime({ identity, notify: vi.fn() });
  const source: PickerSource = {
    key: 'demo',
    load: async ({ page }) => ({
      records: [
        { id: String(page), label: 'Page ' + page },
        { id: 'blocked', label: 'Blocked' },
      ],
      total: 12,
    }),
    resolve: async (id) => ({ id, label: 'Saved ' + id }),
  };
  const wrapper = mount(RecordPicker, {
    attachTo: document.body,
    props: { source, multiple: true, modelValue: ['old'], disabledIds: ['blocked'] },
    global: {
      provide: { [queryRuntimeKey as symbol]: runtime },
      plugins: [[VueQueryPlugin, { queryClient: runtime.client }]],
    },
  });
  const button = (text: string) => {
    const match = Array.from(document.querySelectorAll('button')).find(
      (node) => node.textContent?.trim() === text,
    );
    if (!match) throw Error('Missing ' + text + ' in ' + document.body.textContent);
    return match;
  };
  const click = async (text: string) => {
    button(text).click();
    await flushPromises();
  };
  try {
    await vi.waitFor(() => expect(wrapper.text()).toContain('Saved old'));
    await wrapper.get('button').trigger('click');
    await vi.waitFor(() => expect(button('Blocked').disabled).toBe(true));
    await click('Page 1');
    await click('下一页');
    await vi.waitFor(() => expect(button('Page 2')).toBeTruthy());
    await click('Page 2');
    await click('取消');
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    await wrapper.get('button').trigger('click');
    await vi.waitFor(() => expect(button('Page 1').getAttribute('aria-pressed')).toBe('false'));
    await click('Page 1');
    await click('下一页');
    await flushPromises();
    await click('Page 2');
    await click('使用所选项');
    expect(wrapper.emitted('update:modelValue')).toEqual([[['old', '1', '2']]]);
    await wrapper.get('button').trigger('click');
    await flushPromises();
    await click('Page 1');
    await click('下一页');
    await click('Page 2');
    // AI modified: a disabled selection can be cleared both on and off the visible page.
    await wrapper.setProps({ disabledIds: ['old', '2'] });
    expect(button('使用所选项').disabled).toBe(true);
    const pageTwo = document.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')!;
    expect(pageTwo.disabled).toBe(false);
    pageTwo.click();
    await flushPromises();
    expect(button('Page 2').disabled).toBe(true);
    await click('移除已停用的选项（1）');
    expect(button('使用所选项').disabled).toBe(false);
    await click('使用所选项');
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([['1']]);
  } finally {
    wrapper.unmount();
    runtime.client.clear();
    document.body.innerHTML = '';
  }
});

// AI modified: keep readable labels during partial failures and retry failed reads only.
test('label recovery separates denied, absent and transient errors without changing selection', async () => {
  const identity = shallowRef({ accountId: 'a', context: 'labels' });
  const runtime = createQueryRuntime({ identity, notify: vi.fn() });
  let finish!: () => void;
  let attempts = 0;
  const resolve = vi.fn(async (id: string) => {
    if (id === 'restricted') throw new ApiError({ kind: 'http', status: 403, message: 'denied' });
    if (id === 'deleted') throw new ApiError({ kind: 'http', status: 404, message: 'missing' });
    if (id === 'unlisted') return undefined;
    if (id === 'interrupted') {
      if (!attempts++) throw new Error('unexpected connection loss');
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
    }
    return { id, label: 'Saved ' + id };
  });
  const source: PickerSource = {
    key: 'records',
    load: async () => ({ records: [], total: 0 }),
    resolve,
  };
  const wrapper = mount(RecordPicker, {
    props: {
      multiple: true,
      modelValue: ['kept', 'restricted', 'deleted', 'unlisted', 'interrupted'],
      source,
    },
    global: {
      provide: { [queryRuntimeKey as symbol]: runtime },
      plugins: [[VueQueryPlugin, { queryClient: runtime.client }]],
    },
  });
  try {
    await vi.waitFor(() =>
      expect(wrapper.get('[role="alert"]').text()).toContain('已选记录加载失败'),
    );
    expect(wrapper.get('button').text()).toContain(
      'Saved kept, 受限记录, 未找到记录, 未找到记录, 已选记录加载失败',
    );
    const retry = wrapper.get<HTMLButtonElement>('[role="alert"] button');
    await retry.trigger('click');
    await vi.waitFor(() => expect(retry.element.disabled).toBe(true));
    await retry.trigger('click');
    expect(resolve).toHaveBeenCalledTimes(6);
    finish();
    await vi.waitFor(() => expect(wrapper.find('[role="alert"]').exists()).toBe(false));
    expect(wrapper.text()).toContain('Saved interrupted');
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
  } finally {
    wrapper.unmount();
    runtime.dispose();
  }
});
