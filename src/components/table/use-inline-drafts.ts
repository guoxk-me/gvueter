import { computed, inject, provide, reactive, watch, type InjectionKey } from 'vue';
import { useUnsavedGuard } from '@/composables/use-tab-lifecycle';

interface InlineDraft {
  text: string;
  original: string;
  error: string;
  pending: boolean;
}
const draftsKey: InjectionKey<Map<string, InlineDraft>> = Symbol('table inline drafts');

function createDrafts() {
  const drafts = reactive(new Map<string, InlineDraft>());
  useUnsavedGuard(
    computed(() =>
      [...drafts.values()].some((draft) => draft.pending || draft.text.trim() !== draft.original),
    ),
  );
  return drafts;
}

// AI modified: the table owns unsaved cells even when pagination unmounts their editors.
export function useTableInlineDrafts(scope: () => string) {
  const drafts = createDrafts();
  provide(draftsKey, drafts);
  watch(scope, () => drafts.clear(), { flush: 'sync' });
}

export function useInlineDrafts(keyed: boolean) {
  const shared = inject(draftsKey, null);
  return keyed && shared ? shared : createDrafts();
}
