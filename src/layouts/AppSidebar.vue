<script setup lang="ts">
// AI modified: explicit imports expose dependencies to type and boundary checks.
import { computed, shallowRef } from 'vue';

import { TooltipProvider } from '@/components/ui/tooltip';

// AI modified: keep the brand aligned with the header while leaving the logo and menu area visually continuous.
import { RouterLink } from 'vue-router';
import { appBrand, formatBrandName } from '../config/brand';
import {
  visibleMenu,
  type MenuGroup,
  type ExpandedMenuGroups,
  type MenuBadge,
} from '../router/page-meta';
import { useAppI18n } from '../locales';
import { useSession } from '../auth/session';
import SidebarLink from './SidebarLink.vue';
import SidebarGroup from './SidebarGroup.vue';
import HeaderAccount from './HeaderAccount.vue';
import type { AiActivity } from '@/features/ai/use-ai-assistant';
import AiLauncher from '@/features/ai/AiLauncher.vue';
defineProps<{
  aiActivity?: AiActivity;
  collapsed: boolean;
  isModalOpen?: boolean;
  badges: Readonly<Record<MenuBadge, number>>;
}>();
const emit = defineEmits<{ assistant: [] }>();
// AI modified: emit group changes to the persistent shell instead of resetting on each mount.
const expandedGroups = defineModel<ExpandedMenuGroups>('expandedGroups', {
  required: true,
});
const { t } = useAppI18n();
const session = useSession();
const flyout = shallowRef<MenuGroup | null>(null);
const menu = computed(() => visibleMenu(session.can));
</script>
<template>
  <!-- AI modified: shared shadcn-vue controls preserve the shell interaction contract. -->
  <aside
    id="app-sidebar"
    :data-collapsed="collapsed"
    :aria-label="t('nav.sidebarLabel')"
    class="min-w-0 flex h-full flex-col bg-sidebar text-muted-foreground"
  >
    <RouterLink
      to="/"
      :aria-label="t('nav.brandHomeLabel', { brand: formatBrandName(appBrand) })"
      class="flex h-14 shrink-0 items-center gap-2.5 overflow-hidden whitespace-nowrap px-5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <!-- AI modified: keep the mark anchored during collapse; only the wordmark fades away. -->
      <img :src="appBrand.logoUrl" alt="" width="32" height="32" class="size-8 shrink-0" />
      <div class="relative flex min-w-0 items-center">
        <span :aria-hidden="collapsed" class="shell-menu-label flex items-baseline gap-1.5">
          <span class="text-[18px] font-semibold tracking-[-.6px] text-foreground">{{
            appBrand.name
          }}</span>
          <span v-if="appBrand.edition" class="text-[11px] font-normal text-muted-foreground">{{
            appBrand.edition
          }}</span>
        </span>
      </div>
    </RouterLink>
    <!-- AI modified: reduce the logo-to-menu gap now that the brand row has no divider. -->
    <TooltipProvider :delay-duration="350" ignore-non-keyboard-focus>
      <nav
        :aria-label="t('nav.mainNavLabel')"
        class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 pt-3 pb-4 [scrollbar-width:thin]"
      >
        <!-- AI modified: keep section labels mounted so their space can collapse continuously. -->
        <div class="shell-section" :aria-hidden="collapsed">
          <div class="min-h-0 overflow-hidden">
            <p class="shell-menu-label px-3 text-xs tracking-wide text-muted-foreground">
              {{ t('nav.workspace') }}
            </p>
          </div>
        </div>
        <!-- AI modified: open the assistant in place, leaving the selected page and its tab intact. -->
        <template v-for="page in menu.roots" :key="page.name">
          <SidebarLink :page="page" :badges="badges" :collapsed="collapsed" />
          <AiLauncher
            v-if="aiActivity && page.name === 'home'"
            sidebar
            :collapsed="collapsed"
            :activity="aiActivity"
            @open="emit('assistant')"
          />
        </template>
        <div
          v-if="menu.groups.length"
          class="shell-section shell-section--group"
          :aria-hidden="collapsed"
        >
          <div class="min-h-0 overflow-hidden">
            <p class="shell-menu-label px-3 text-xs tracking-wide text-muted-foreground">
              {{ t('nav.examplesAndAdmin') }}
            </p>
          </div>
        </div>
        <div>
          <SidebarGroup
            v-for="group in menu.groups"
            :key="group.id"
            v-model:expanded-groups="expandedGroups"
            v-model:flyout="flyout"
            :group="group"
            :badges="badges"
            :collapsed="collapsed"
          />
        </div>
      </nav>
    </TooltipProvider>
    <!-- AI modified: interactive account menu lives exclusively in the bottom-left sidebar footer. -->
    <div class="mt-auto shrink-0 px-3 pb-3 pt-1">
      <HeaderAccount :is-modal-open="Boolean(isModalOpen)" :collapsed="collapsed" />
    </div>
  </aside>
</template>
