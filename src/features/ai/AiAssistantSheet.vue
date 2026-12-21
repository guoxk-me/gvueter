<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import {
  Check,
  Circle,
  LoaderCircle,
  Plus,
  SendHorizontal,
  Sparkles,
  Square,
  X,
  PenLine,
  Trash2,
} from '@lucide/vue';
import { useAppI18n } from '@/locales';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@/components/ui/select';
import { deleteConversation, renameConversation, type AiRun } from '@/api/ai';
import { useAiAssistant } from './use-ai-assistant';
import AiMarkdown from './AiMarkdown.vue';
import AiApprovalCard from './AiApprovalCard.vue';
import AiRunHistory from './AiRunHistory.vue';

defineProps<{ model: string }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useAppI18n();
const {
  phase,
  conversation,
  conversations,
  conversationPage,
  draft,
  mode,
  pending,
  lastRun,
  answer,
  error,
  isBusy,
  proposals,
  respond,
  open,
  newConversation,
  start,
  stop,
  retry,
} = useAiAssistant();
const { data: threads, isError: hasListError, isFetching: isListing, refetch } = conversations;
const isOpen = ref(true),
  tab = ref('chat');
const operation = ref<'rename' | 'delete'>();
const title = ref(''),
  isSaving = ref(false),
  saveFailed = ref(false);
const feed = useTemplateRef('feed');
const canClose = computed(() => phase.value !== 'writing' && !isSaving.value);
const conversationOptions = computed(() => {
  const options = threads.value?.records ?? [];
  const current = conversation.value;
  return current && !options.some((entry) => entry.id === current.id)
    ? [current, ...options]
    : options;
});
function selectConversation(id: unknown) {
  if (typeof id !== 'string' || isBusy.value) return;
  operation.value = undefined;
  tab.value = 'chat';
  void open(id);
}
function repeat(run: AiRun) {
  newConversation();
  tab.value = 'chat';
  draft.value = t('shell.ai.reference', { id: run.id, goal: run.goal });
}
async function save() {
  const active = conversation.value;
  if (!active || isSaving.value) return;
  isSaving.value = true;
  saveFailed.value = false;
  try {
    if (operation.value === 'rename') {
      const updated = await renameConversation(active.id, title.value.trim());
      active.title = updated.title;
    } else {
      await deleteConversation(active.id);
      newConversation();
    }
    operation.value = undefined;
    await refetch();
  } catch {
    saveFailed.value = true;
  } finally {
    isSaving.value = false;
  }
}
function keydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    void start();
  }
}
watch(
  [phase, answer, () => lastRun.value?.steps.length, () => conversation.value?.id],
  async () => {
    await nextTick();
    if (feed.value) feed.value.scrollTop = feed.value.scrollHeight;
  },
);
function close(next: boolean) {
  if (!next && canClose.value) isOpen.value = false;
}
function toolLabel(name: string) {
  if (name === 'departments_transfer_members') return t('shell.ai.transfer');
  if (name === 'announcements_publish') return t('shell.ai.publish');
  return name.replace(/^gvueter_/, '').replaceAll('_', ' ');
}
</script>
<template>
  <Sheet :open="isOpen" @update:open="close">
    <SheetContent
      class="gap-0 px-0 pb-0 sm:max-w-[480px]"
      :show-close-button="canClose"
      @close-auto-focus="emit('close')"
      @escape-key-down="!canClose && $event.preventDefault()"
      @interact-outside="!canClose && $event.preventDefault()"
    >
      <div class="flex items-center gap-3 px-5 pr-12">
        <div class="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
          <Sparkles class="size-5" />
        </div>
        <div class="min-w-0 flex-1">
          <SheetTitle>{{ t('shell.ai.title') }}</SheetTitle
          ><SheetDescription class="truncate text-xs">{{
            model === 'mock' ? t('shell.ai.demo') : model
          }}</SheetDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          :disabled="isBusy || isSaving"
          @click="
            newConversation();
            tab = 'chat';
            operation = undefined;
          "
          ><Plus />{{ t('shell.ai.newChat') }}</Button
        >
      </div>
      <Tabs v-model="tab" class="mt-4 flex min-h-0 flex-1 flex-col">
        <TabsList class="mx-5 grid w-auto grid-cols-2"
          ><TabsTrigger value="chat">{{ t('shell.ai.chat') }}</TabsTrigger
          ><TabsTrigger value="history" :disabled="isBusy || isSaving">{{
            t('shell.ai.history')
          }}</TabsTrigger></TabsList
        >
        <TabsContent value="history" class="min-h-0 flex-1 p-5"
          ><AiRunHistory @open="selectConversation" @repeat="repeat"
        /></TabsContent>
        <TabsContent value="chat" class="flex min-h-0 flex-1 flex-col">
          <div v-if="hasListError" role="alert" class="px-5">
            {{ t('shell.ai.loadError')
            }}<Button :disabled="isListing" variant="ghost" @click="refetch()">{{
              t('shell.ai.retry')
            }}</Button>
          </div>
          <div
            v-else-if="conversationOptions.length"
            class="flex items-center gap-1 border-b px-5 py-3"
          >
            <Select
              :model-value="conversation?.id ?? ''"
              :disabled="isBusy || isSaving"
              @update:model-value="selectConversation"
            >
              <SelectTrigger class="h-10 min-w-0 flex-1" :aria-label="t('shell.ai.conversations')"
                ><SelectValue class="truncate" :placeholder="t('shell.ai.conversations')"
              /></SelectTrigger>
              <SelectContent
                ><SelectItem
                  v-for="entry in conversationOptions"
                  :key="entry.id"
                  class="min-h-10 max-w-[75vw]"
                  :value="entry.id"
                  ><span class="line-clamp-2">{{ entry.title }}</span></SelectItem
                ></SelectContent
              >
            </Select>
            <template v-if="threads && threads.total > 20">
              <Button
                variant="ghost"
                size="sm"
                :disabled="conversationPage <= 1 || isListing"
                @click="conversationPage--"
                >{{ t('shell.ai.previous') }}</Button
              >
              <Button
                variant="ghost"
                size="sm"
                :disabled="conversationPage * 20 >= threads.total || isListing"
                @click="conversationPage++"
                >{{ t('shell.ai.next') }}</Button
              >
            </template>
            <template v-if="conversation">
              <Button
                variant="ghost"
                size="icon-sm"
                :disabled="isBusy || isSaving"
                :aria-label="t('shell.ai.rename')"
                @click="
                  title = conversation.title;
                  operation = 'rename';
                  saveFailed = false;
                "
                ><PenLine
              /></Button>
              <Button
                variant="ghost"
                size="icon-sm"
                :disabled="isBusy || isSaving"
                :aria-label="t('shell.ai.remove')"
                @click="
                  operation = 'delete';
                  saveFailed = false;
                "
                ><Trash2
              /></Button>
            </template>
          </div>
          <div v-if="operation" class="flex flex-wrap items-center gap-2 border-b px-5 py-2">
            <Input
              v-if="operation === 'rename'"
              :model-value="title"
              @update:model-value="title = String($event)"
              maxlength="128"
              :aria-label="t('shell.ai.rename')"
            />
            <p v-else>{{ t('shell.ai.confirmDelete') }}</p>
            <Button variant="ghost" :disabled="isSaving" @click="operation = undefined">{{
              t('shell.ai.back')
            }}</Button
            ><Button :disabled="isSaving || (operation === 'rename' && !title.trim())" @click="save"
              ><LoaderCircle v-if="isSaving" class="animate-spin" />{{
                operation === 'rename' ? t('shell.ai.save') : t('shell.ai.remove')
              }}</Button
            >
            <p v-if="saveFailed" role="alert">{{ t('shell.ai.loadError') }}</p>
          </div>
          <div
            ref="feed"
            class="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 [overflow-wrap:anywhere]"
          >
            <div
              v-if="!conversation && !isBusy && !error"
              class="flex h-full min-h-fit flex-col items-start justify-center gap-3 py-5"
            >
              <h3 class="text-xl font-semibold tracking-tight">{{ t('shell.ai.empty') }}</h3>
              <p class="mb-2 leading-6 text-muted-foreground">{{ t('shell.ai.hint') }}</p>
              <Button
                v-for="key in ['exampleRead', 'exampleWrite', 'exampleHistory']"
                :key="key"
                variant="outline"
                class="h-auto min-h-10 max-w-full justify-start rounded-xl py-2 text-left whitespace-normal"
                @click="draft = t('shell.ai.' + key)"
                >{{ t('shell.ai.' + key) }}</Button
              >
            </div>
            <template v-for="run in conversation?.runs" :key="run.id">
              <p
                class="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-secondary px-4 py-2.5 leading-6 whitespace-pre-wrap"
              >
                {{ run.goal }}
              </p>
              <div
                v-if="run.steps.length"
                class="space-y-2 rounded-xl border px-3 py-3 text-xs text-muted-foreground"
                :aria-label="t('shell.ai.details')"
              >
                <div v-for="step in run.steps" :key="step.callId" class="flex items-center gap-2">
                  <Check v-if="step.status === 'succeeded'" class="size-4 text-emerald-600" /><X
                    v-else-if="['failed', 'rejected'].includes(step.status)"
                    class="size-4 text-destructive"
                  /><Circle v-else class="size-3" />
                  <span class="flex-1">{{ toolLabel(step.toolName) }}</span
                  ><span>{{ t('shell.ai.' + step.status) }}</span>
                </div>
              </div>
              <template v-for="(message, index) in conversation?.messages" :key="index"
                ><AiMarkdown
                  v-if="message.runId === run.id && message.role === 'assistant' && message.content"
                  :text="message.content"
              /></template>
              <p
                v-if="run.status === 'cancelled' || run.status === 'limit'"
                class="text-muted-foreground"
              >
                {{ t('shell.ai.' + run.status) }}
              </p>
            </template>
            <AiMarkdown v-if="answer" :text="answer" />
            <AiApprovalCard
              v-if="proposals.length"
              :changes="proposals"
              :busy="phase !== 'approval'"
              @decide="respond"
            />
            <p
              v-else-if="isBusy"
              role="status"
              class="flex items-center gap-2 text-muted-foreground"
            >
              <LoaderCircle class="size-4 animate-spin" />{{ t('shell.ai.' + phase) }}
            </p>
            <div
              v-if="error"
              role="alert"
              class="flex items-center justify-between gap-2 rounded-lg bg-destructive/5 p-3 text-destructive"
            >
              {{ error
              }}<Button
                v-if="pending || draft || error === t('shell.ai.loadError')"
                size="sm"
                variant="outline"
                :disabled="isBusy"
                @click="retry"
                >{{ t('shell.ai.retry') }}</Button
              >
            </div>
            <div
              v-else-if="pending && !isBusy"
              class="flex items-center justify-between gap-2 rounded-lg bg-muted p-3"
            >
              {{
                t('shell.ai.resumeProgress', {
                  count: pending.steps.filter((step) => step.finishedAt).length,
                })
              }}<Button size="sm" @click="start(true)">{{ t('shell.ai.resume') }}</Button>
            </div>
          </div>
          <div class="border-t bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div
              class="rounded-xl border bg-background p-2 focus-within:ring-2 focus-within:ring-ring/40"
            >
              <Textarea
                :model-value="draft"
                @update:model-value="draft = String($event)"
                :disabled="isBusy || !!pending || isSaving"
                :placeholder="t('shell.ai.input')"
                maxlength="6000"
                rows="2"
                class="max-h-36 min-h-14 resize-none border-none bg-transparent shadow-none focus-visible:ring-0"
                @keydown="keydown"
              />
              <div class="flex items-center justify-between gap-2">
                <Select
                  :model-value="mode"
                  @update:model-value="mode = $event === 'read' ? 'read' : 'execute'"
                  :disabled="isBusy || !!pending"
                  ><SelectTrigger class="h-10 border-0 shadow-none" :aria-label="t('shell.ai.mode')"
                    ><SelectValue
                  /></SelectTrigger>
                  <SelectContent
                    ><SelectItem class="min-h-11" value="read">{{ t('shell.ai.read') }}</SelectItem
                    ><SelectItem class="min-h-11" value="execute">{{
                      t('shell.ai.execute')
                    }}</SelectItem></SelectContent
                  ></Select
                >
                <Button
                  v-if="isBusy || pending"
                  variant="secondary"
                  :disabled="['loading', 'writing', 'stopping'].includes(phase)"
                  @click="stop"
                  ><Square />{{ t('shell.ai.stop') }}</Button
                >
                <Button
                  v-else
                  :disabled="!draft.trim() || isSaving"
                  class="rounded-lg"
                  @click="start()"
                  ><SendHorizontal />{{ t('shell.ai.send') }}</Button
                >
              </div>
            </div>
            <p v-if="model !== 'mock'" class="mt-2 text-xs text-muted-foreground">
              {{ t('shell.ai.privacy') }}
            </p>
          </div>
        </TabsContent>
      </Tabs>
    </SheetContent>
  </Sheet>
</template>
