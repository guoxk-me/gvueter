<script setup lang="ts">
import { pageRoutes } from '@/router/page-meta';
import HomeUnreadNotices from './HomeUnreadNotices.vue';
import QuickActions, { type QuickEntry } from '@/components/workspace/QuickActions.vue';
import StatCard from '@/components/workspace/StatCard.vue';
import RecentActivity from '@/components/workspace/RecentActivity.vue';
import ResourceUsage from '@/components/workspace/ResourceUsage.vue';
import WorkspaceCard from '@/components/workspace/WorkspaceCard.vue';
import { Popover, PopoverContent, PopoverTrigger, PopoverTitle } from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { RoutePermission } from '@/auth/permissions';
import { filesQueryKeys, storageSummary } from '@/api/files';
import { notificationQueryKeys } from '@/api/notifications';
import { useTabActive } from '@/composables/use-tab-lifecycle';
import { Settings2 } from '@lucide/vue';

import HomeSessionsCard from './HomeSessionsCard.vue';
import { dashboardQueryKeys } from '@/api/dashboard';
import { PageContainer } from '@/components/layout';
import { formatDateTime } from '@/utils';
import { computed, shallowRef, watch } from 'vue';
import DashboardCharts from './DashboardCharts.vue';
import { RouterLink } from 'vue-router';
import { useQuery } from '@tanstack/vue-query';
import {
  Blocks,
  KeyRound,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UsersRound,
} from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

import { useAppI18n } from '@/locales';
import { useSession } from '@/auth/session';
import { usePageRefresh } from '@/composables/use-tab-lifecycle';
import { useQueryRuntime } from '@/query/runtime';
import { authQueryKeys, listAuthSessions, listOwnActivity } from '@/api/auth';
import { listUsers, usersQueryKeys } from '@/api/users';
import { listRoles, rolesQueryKeys } from '@/api/roles';

const { t } = useAppI18n();
const session = useSession();
const runtime = useQueryRuntime();

const account = computed(() => session.account.value);
const user = computed(() => account.value?.user ?? null);
const isSuperAdmin = computed(() => Boolean(user.value?.isSuperAdmin));
const authContextKey = computed(() => runtime.identity.value?.context ?? '');

const allQuickEntries: readonly (QuickEntry & { permission?: RoutePermission })[] = [
  ...pageRoutes
    .filter((page) =>
      ['charts', 'settings', 'departments', 'dicts', 'announcements', 'files', 'tasks'].includes(
        page.name,
      ),
    )
    .map((page) => ({
      to: page.path,
      titleKey: page.meta.titleKey,
      icon: 'components' as const,
      permission: page.meta.permission,
    })),
  {
    to: '/system/users',
    titleKey: 'nav.pages.users',
    descriptionKey: 'pages.home.shortcuts.usersDesc',
    icon: 'users',
    permission: { superAdminOnly: true },
  },
  {
    to: '/system/roles',
    titleKey: 'nav.pages.roles',
    descriptionKey: 'pages.home.shortcuts.rolesDesc',
    icon: 'roles',
    permission: { superAdminOnly: true },
  },
  {
    to: '/components/forms',
    titleKey: 'nav.pages.forms',
    descriptionKey: 'pages.home.shortcuts.formsDesc',
    icon: 'form',
    permission: { action: 'read', subject: 'Components' },
  },
  {
    to: '/components/extended-forms',
    titleKey: 'nav.pages.extended-forms',
    descriptionKey: 'pages.home.shortcuts.extendedFormsDesc',
    icon: 'components',
    permission: { action: 'read', subject: 'Components' },
  },
  {
    to: '/components/tables',
    titleKey: 'nav.pages.tables',
    descriptionKey: 'pages.home.shortcuts.tablesDesc',
    icon: 'table',
    permission: { action: 'read', subject: 'Components' },
  },
  {
    to: '/components/complex-forms',
    titleKey: 'nav.pages.complex-forms',
    descriptionKey: 'pages.home.shortcuts.complexFormsDesc',
    icon: 'form',
    permission: { action: 'read', subject: 'Components' },
  },
];

const visibleQuickEntries = computed(() =>
  allQuickEntries.filter((entry) => session.can(entry.permission)),
);

// AI modified: only persist widget names per account. Recheck permissions before mounting or fetching.
const widgets = [
  'trend',
  'notices',
  'shortcuts',
  'sessions',
  'usage',
  'recent',
  'account',
] as const;
type Widget = (typeof widgets)[number];
const available = computed(() =>
  widgets.filter((key) => key !== 'usage' || session.can({ action: 'manage', subject: 'File' })),
);
const hidden = shallowRef<Widget[]>([]);
const storageKey = computed(() => (user.value?.id ? 'gvueter.home.hidden.' + user.value.id : ''));
const preferenceError = shallowRef(false);
watch(
  storageKey,
  (key) => {
    preferenceError.value = false;
    hidden.value = [];
    if (!key) return;
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      if (Array.isArray(stored)) hidden.value = widgets.filter((widget) => stored.includes(widget));
    } catch {
      preferenceError.value = true;
    }
  },
  { immediate: true, flush: 'sync' },
);
function setHidden(next: Widget[]) {
  hidden.value = next;
  if (!storageKey.value) return;
  try {
    localStorage.setItem(storageKey.value, JSON.stringify(next));
    preferenceError.value = false;
  } catch {
    preferenceError.value = true;
  }
}
function visible(widget: Widget) {
  return available.value.includes(widget) && !hidden.value.includes(widget);
}
const hasMain = computed(() => visible('notices') || visible('sessions') || visible('shortcuts'));
const hasAside = computed(() => visible('account') || visible('usage') || visible('recent'));
const active = useTabActive();
const resourceKey = computed(() => [...filesQueryKeys.list(authContextKey.value), 'summary']);
const resources = useQuery({
  queryKey: resourceKey,
  enabled: computed(() => Boolean(authContextKey.value) && active.value && visible('usage')),
  queryFn: ({ signal }) => storageSummary(signal),
});
const activity = useQuery({
  queryKey: computed(() => [...authQueryKeys.activity(authContextKey.value), 'home']),
  enabled: computed(() => Boolean(authContextKey.value) && active.value && visible('recent')),
  queryFn: ({ signal }) => listOwnActivity({ page: 1, pageSize: 5 }, signal),
});
const entries = computed(() =>
  (activity.data.value?.records ?? []).map((row) => {
    const key = 'pages.system.auditLogs.actions.' + row.action;
    const title = t(key);
    const failed = row.status === 'failure';
    return {
      id: row.id,
      createdAt: row.createdAt,
      failed,
      title:
        (title === key ? row.action : title) +
        (failed ? ' · ' + t('pages.system.auditLogs.statusFailure') : ''),
    };
  }),
);
const greetingKey = computed(() => {
  const hour = new Date().getHours();
  if (hour < 12) return 'pages.home.greetingMorning';
  if (hour < 18) return 'pages.home.greetingAfternoon';
  return 'pages.home.greetingEvening';
});

const sessionsQuery = useQuery({
  queryKey: computed(() => authQueryKeys.sessions(authContextKey.value)),
  queryFn: ({ signal }) => listAuthSessions(signal),
  enabled: computed(() => Boolean(authContextKey.value)),
});

const usersSummaryQuery = useQuery({
  queryKey: computed(() => usersQueryKeys.total(authContextKey.value)),
  queryFn: ({ signal }) => listUsers({ page: 1, pageSize: 1 }, signal),
  enabled: computed(() => Boolean(authContextKey.value) && isSuperAdmin.value),
});

const enabledUsersSummaryQuery = useQuery({
  queryKey: computed(() => usersQueryKeys.total(authContextKey.value, true)),
  queryFn: ({ signal }) => listUsers({ enabledOnly: true, page: 1, pageSize: 1 }, signal),
  enabled: computed(() => Boolean(authContextKey.value) && isSuperAdmin.value),
});

const rolesSummaryQuery = useQuery({
  queryKey: computed(() => rolesQueryKeys.total(authContextKey.value)),
  queryFn: ({ signal }) => listRoles({ page: 1, pageSize: 1 }, signal),
  enabled: computed(() => Boolean(authContextKey.value) && isSuperAdmin.value),
});

// AI modified: the toolbar stays busy until all dashboard queries have settled.
const isRefreshing = shallowRef(false);
async function refreshDashboard() {
  if (isRefreshing.value) return;
  isRefreshing.value = true;
  try {
    const context = authContextKey.value;
    const keys = [
      authQueryKeys.sessions(context),
      ...(visible('trend') ? [dashboardQueryKeys.overview(context)] : []),
      ...(visible('recent') ? [[...authQueryKeys.activity(context), 'home']] : []),
      ...(visible('notices') ? [notificationQueryKeys.popover(context, 'unread')] : []),
      ...(visible('usage') ? [resourceKey.value] : []),
      ...(isSuperAdmin.value
        ? [
            usersQueryKeys.total(context),
            usersQueryKeys.total(context, true),
            rolesQueryKeys.total(context),
          ]
        : []),
    ];
    await Promise.all(keys.map((queryKey) => runtime.client.invalidateQueries({ queryKey })));
  } finally {
    isRefreshing.value = false;
  }
}

usePageRefresh(refreshDashboard);
</script>

<template>
  <PageContainer layout="content" as="div" class="max-w-[1440px] flex-1 gap-5 pb-6">
    <!-- Hero welcome banner -->
    <section
      class="flex flex-col justify-between gap-4 rounded-xl border border-border/60 bg-card p-5 lg:flex-row lg:items-center sm:p-6"
      :aria-label="t('pages.home.welcomeRegion')"
    >
      <div class="min-w-0 space-y-1.5">
        <div class="flex flex-wrap items-center gap-2">
          <h2 class="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            {{ t(greetingKey, { name: user?.displayName ?? '' }) }}
          </h2>
          <Badge :variant="isSuperAdmin ? 'default' : 'secondary'" class="gap-1">
            <ShieldCheck v-if="isSuperAdmin" :size="12" aria-hidden="true" />
            {{ user?.roleName }} </Badge
          ><Badge variant="outline">{{
            t('pages.system.scope.' + (user?.dataScope ?? 'all'))
          }}</Badge>
        </div>
        <p class="text-[13px] leading-5 text-muted-foreground">
          {{ t('pages.home.subtitle') }}
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <Popover
          ><PopoverTrigger as-child>
            <Button variant="outline" size="sm"
              ><Settings2 :size="14" aria-hidden="true" />{{
                t('pages.workspace.customize')
              }}</Button
            >
          </PopoverTrigger>
          <PopoverContent align="end" class="max-h-[75dvh] w-64 max-w-[90vw] overflow-y-auto">
            <PopoverTitle>{{ t('pages.workspace.customize') }}</PopoverTitle>
            <Label
              v-for="widget in available"
              :key="widget"
              class="flex min-h-11 cursor-pointer items-center gap-3"
            >
              <Checkbox
                :aria-label="t('pages.workspace.' + widget)"
                :model-value="visible(widget)"
                @update:model-value="
                  setHidden($event ? hidden.filter((name) => name !== widget) : [...hidden, widget])
                "
              />
              {{ t('pages.workspace.' + widget) }}</Label
            >
            <p v-if="preferenceError" role="alert" class="text-sm text-destructive">
              {{ t('table.advanced.storageError') }}
            </p>
            <Button variant="outline" size="sm" @click="setHidden([])">{{
              t('pages.workspace.reset')
            }}</Button>
          </PopoverContent>
        </Popover>
        <Button variant="outline" size="sm" :disabled="isRefreshing" @click="refreshDashboard">
          <RefreshCw :size="14" :class="isRefreshing && 'animate-spin'" aria-hidden="true" />
          {{ t('pages.home.refresh') }}
        </Button>
        <Button v-if="isSuperAdmin" as-child size="sm">
          <RouterLink to="/system/users">
            <UsersRound :size="14" aria-hidden="true" />
            {{ t('nav.pages.users') }}
          </RouterLink>
        </Button>
      </div>
    </section>

    <!-- KPI summary grid -->
    <section
      class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      :aria-label="t('pages.home.metricsRegion')"
    >
      <template v-if="isSuperAdmin">
        <StatCard
          :title="t('pages.home.metrics.totalUsers')"
          :icon="UsersRound"
          :hint="t('pages.home.metrics.totalUsersHint')"
          :unit="t('pages.home.metrics.usersUnit')"
          :count="usersSummaryQuery.data.value?.total"
          :pending="usersSummaryQuery.isPending.value"
          :failed="usersSummaryQuery.isError.value"
          :busy="usersSummaryQuery.isFetching.value"
          @retry="usersSummaryQuery.refetch()"
        />
        <StatCard
          :title="t('pages.home.metrics.enabledUsers')"
          :icon="UserCheck"
          :hint="t('pages.home.metrics.enabledUsersHint')"
          :unit="t('pages.home.metrics.enabledUnit')"
          :count="enabledUsersSummaryQuery.data.value?.total"
          :pending="enabledUsersSummaryQuery.isPending.value"
          :failed="enabledUsersSummaryQuery.isError.value"
          :busy="enabledUsersSummaryQuery.isFetching.value"
          @retry="enabledUsersSummaryQuery.refetch()"
        />
        <StatCard
          :title="t('pages.home.metrics.totalRoles')"
          :icon="ShieldCheck"
          :hint="t('pages.home.metrics.totalRolesHint')"
          :unit="t('pages.home.metrics.rolesUnit')"
          :count="rolesSummaryQuery.data.value?.total"
          :pending="rolesSummaryQuery.isPending.value"
          :failed="rolesSummaryQuery.isError.value"
          :busy="rolesSummaryQuery.isFetching.value"
          @retry="rolesSummaryQuery.refetch()"
        />
      </template>
      <template v-else>
        <StatCard
          :title="t('pages.home.metrics.accessibleModules')"
          :icon="Blocks"
          :hint="t('pages.home.metrics.accessibleModulesHint')"
          :unit="t('pages.home.metrics.modulesUnit')"
          :count="visibleQuickEntries.length"
        />
        <StatCard
          :title="t('pages.home.metrics.grantedPermissions')"
          :icon="KeyRound"
          :hint="t('pages.home.metrics.grantedPermissionsHint')"
          :unit="t('pages.home.metrics.permissionsUnit')"
          :count="user?.permissions.length ?? 0"
        />
        <StatCard
          :title="t('pages.home.metrics.securityStatus')"
          :icon="ShieldCheck"
          :hint="t('pages.home.metrics.securityStatusHint')"
          :count="
            t(
              account?.mustChangePassword
                ? 'pages.home.metrics.securityActionNeeded'
                : 'pages.home.metrics.securityHealthy',
            )
          "
        />
      </template>
      <StatCard
        :title="t('pages.home.metrics.activeSessions')"
        :icon="MonitorSmartphone"
        :hint="t('pages.home.metrics.activeSessionsHint')"
        :unit="t('pages.home.metrics.sessionsUnit')"
        :count="sessionsQuery.data.value?.total"
        :pending="sessionsQuery.isPending.value"
        :failed="sessionsQuery.isError.value"
        :busy="sessionsQuery.isFetching.value"
        @retry="sessionsQuery.refetch()"
      />
    </section>
    <DashboardCharts v-if="visible('trend')" :key="authContextKey" />
    <div class="grid grid-cols-1 gap-5" :class="hasMain && hasAside && 'lg:grid-cols-[2fr_1fr]'">
      <div v-if="hasMain" class="flex min-w-0 flex-col gap-5">
        <HomeUnreadNotices v-if="visible('notices')" />
        <QuickActions v-if="visible('shortcuts')" :entries="visibleQuickEntries" />
        <HomeSessionsCard
          v-if="visible('sessions')"
          :sessions="sessionsQuery.data.value?.records ?? []"
          :is-pending="sessionsQuery.isPending.value"
          :has-error="sessionsQuery.isError.value"
          :is-fetching="sessionsQuery.isFetching.value"
          :is-super-admin="isSuperAdmin"
          @retry="sessionsQuery.refetch()"
        />
      </div>

      <!-- Right column: Account & security summary -->
      <aside v-if="hasAside" class="flex min-w-0 flex-col gap-5">
        <WorkspaceCard
          v-if="visible('usage')"
          :title="t('pages.workspace.usage')"
          :pending="resources.isPending.value"
          :failed="resources.isError.value"
          :busy="resources.isFetching.value"
          @retry="resources.refetch()"
        >
          <template #action
            ><Button size="sm" variant="link" as-child
              ><RouterLink to="/system/files">{{ t('nav.pages.files') }}</RouterLink></Button
            ></template
          >
          <ResourceUsage v-if="resources.data.value" v-bind="resources.data.value" />
        </WorkspaceCard>
        <WorkspaceCard
          v-if="visible('recent')"
          :title="t('pages.workspace.recent')"
          :pending="activity.isPending.value"
          :failed="activity.isError.value"
          :busy="activity.isFetching.value"
          @retry="activity.refetch()"
        >
          <template #action
            ><Button size="sm" variant="link" as-child
              ><RouterLink to="/profile?tab=activity">{{
                t('pages.profile.tabs.activity')
              }}</RouterLink></Button
            ></template
          >
          <RecentActivity :entries="entries" :empty="t('pages.profile.emptyActivity')" />
        </WorkspaceCard>
        <section
          v-if="visible('account')"
          class="rounded-xl border border-border/60 bg-card p-5"
          :aria-label="t('pages.home.account.title')"
        >
          <h3 class="text-sm font-semibold text-foreground">
            {{ t('pages.home.account.title') }}
          </h3>
          <p class="mt-0.5 text-xs text-muted-foreground">
            {{ t('pages.home.account.subtitle') }}
          </p>

          <Separator class="my-4" />

          <dl class="space-y-3 text-[13px]">
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted-foreground">{{ t('pages.home.account.username') }}</dt>
              <dd class="truncate font-mono text-xs text-foreground">
                {{ user?.username ?? '—' }}
              </dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted-foreground">{{ t('pages.home.account.email') }}</dt>
              <dd class="truncate text-xs text-foreground">{{ user?.email || '—' }}</dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted-foreground">{{ t('pages.home.account.roleCode') }}</dt>
              <dd class="truncate font-mono text-xs text-foreground">
                {{ user?.roleCode ?? '—' }}
              </dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-muted-foreground">{{ t('pages.home.account.sessionExpires') }}</dt>
              <dd class="truncate text-xs text-foreground">
                {{ formatDateTime(account?.expiresAt || undefined, undefined, 'compact') }}
              </dd>
            </div>
          </dl>

          <Separator class="my-4" />

          <div class="space-y-2">
            <p class="text-xs font-medium text-muted-foreground">
              {{ t('pages.home.account.permissionsTitle') }}
            </p>
            <div class="flex flex-wrap gap-1.5">
              <Badge v-if="isSuperAdmin" variant="default" class="text-[11px]">
                {{ t('pages.system.roles.allPermissions') }}
              </Badge>
              <template v-else-if="user?.permissions.length">
                <Badge
                  v-for="grant in user.permissions"
                  :key="`${grant.action}:${grant.subject}`"
                  variant="outline"
                  class="font-mono text-[11px]"
                >
                  {{ `${grant.action}:${grant.subject}` }}
                </Badge>
              </template>
              <span v-else class="text-xs text-muted-foreground">
                {{ t('pages.system.roles.noPermissions') }}
              </span>
            </div>
          </div>
        </section>
      </aside>
    </div>
  </PageContainer>
</template>
