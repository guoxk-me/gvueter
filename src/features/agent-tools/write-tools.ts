import { z } from 'zod';
import type { ToolContext } from './context';
import { t } from '@/locales';

const id = z.string().trim().min(1).max(64);
const ids = z
  .array(id)
  .min(1)
  .max(100)
  .refine((list) => new Set(list).size === list.length);

// AI modified: resolve the names and recipient scope from live APIs, never trust the model's labels.
export function registerWriteTools({ expose, queryRuntime, session }: ToolContext) {
  const identity = () => {
    const context = queryRuntime.identity.value?.context;
    if (!context) throw new Error('UNAUTHORIZED');
    return context;
  };
  expose('departments', {
    name: 'departments_transfer_members',
    description: 'Move these exact users to an enabled department. Requires confirmation.',
    channels: ['assistant'],
    risk: 'write',
    inputSchema: z.strictObject({ userIds: ids, targetDepartmentId: id }),
    async preview({ userIds, targetDepartmentId }, signal) {
      const { listDepartmentTree, listDepartmentMembers } = await import('@/api/departments');
      const tree = await listDepartmentTree({}, signal);
      const queue = [...tree];
      for (const node of queue) queue.push(...node.children);
      const target = queue.find((node) => node.id === targetDepartmentId && node.enabled);
      if (!target) throw new Error('UNKNOWN_DEPARTMENT');
      const members = [];
      if (session.account.value?.user.isSuperAdmin) {
        const { getUser } = await import('@/api/users');
        for (let index = 0; index < userIds.length; index += 4)
          members.push(
            ...(await Promise.all(
              userIds.slice(index, index + 4).map((userId) => getUser(userId, signal)),
            )),
          );
      } else {
        for (let page = 1; members.length < userIds.length; page++) {
          const { records, total } = await listDepartmentMembers(
            'all',
            { page, pageSize: 50 },
            signal,
          );
          members.push(...records.filter((user) => userIds.includes(user.id)));
          if (!records.length || page * 50 >= total) break;
        }
      }
      if (members.length !== userIds.length) throw new Error('UNKNOWN_MEMBER');
      return members
        .map(
          (user) =>
            user.displayName +
            ' (' +
            user.username +
            ') · ' +
            (user.departmentName || t('shell.ai.unassigned')) +
            ' → ' +
            target.name +
            ' (' +
            target.code +
            ')',
        )
        .join('\n');
    },
    async execute(input, { operationId, runId, signal }) {
      const { departmentsQueryKeys, transferDepartmentMembers } = await import('@/api/departments');
      const { usersQueryKeys } = await import('@/api/users');
      signal.throwIfAborted();
      const context = identity();
      const transfer = await transferDepartmentMembers(input, operationId, runId, context);
      await Promise.all(
        [
          departmentsQueryKeys.tree,
          departmentsQueryKeys.members,
          departmentsQueryKeys.unassigned,
          departmentsQueryKeys.candidates,
          departmentsQueryKeys.leaders,
          usersQueryKeys.list,
        ].map((key) => queryRuntime.client.invalidateQueries({ queryKey: key(context) })),
      );
      return transfer;
    },
  });
  expose('announcements', {
    name: 'announcements_publish',
    description:
      'Send a private in-app announcement to these exact active user IDs. Requires confirmation.',
    channels: ['assistant'],
    risk: 'write',
    inputSchema: z.strictObject({
      title: z.string().trim().min(1).max(120),
      content: z.string().trim().min(1).max(5000),
      targetScope: z.literal('users'),
      targetIds: ids,
    }),
    async preview({ targetIds, title, content }, signal) {
      const { listAnnouncementRecipients } = await import('@/api/notifications');
      const labels = new Map<string, string>();
      for (let page = 1; labels.size < targetIds.length; page++) {
        const { records, total } = await listAnnouncementRecipients('users', '', page, signal);
        for (const option of records)
          if (targetIds.includes(option.value)) labels.set(option.value, option.label);
        if (!records.length || page * 20 >= total) break;
      }
      if (labels.size !== targetIds.length) throw new Error('UNKNOWN_RECIPIENT');
      return (
        t('shell.ai.recipients', { count: labels.size }) +
        ' · ' +
        [...labels.values()].join(', ') +
        '\n' +
        title +
        '\n' +
        content
      );
    },
    async execute(input, { operationId, runId, signal }) {
      const { publishAnnouncement, notificationQueryKeys } = await import('@/api/notifications');
      const { confirmWrite } = await import('@/query/confirmed-write');
      const { hasWriteReceipt } = await import('@/api/auth');
      signal.throwIfAborted();
      const context = identity();
      const published = await confirmWrite(
        queryRuntime,
        'publish-announcement',
        async () => 'ai:' + operationId,
        (receipt, account) => {
          signal.throwIfAborted();
          return publishAnnouncement(
            { ...input, category: 'announcement' },
            receipt,
            account,
            runId,
          );
        },
        (receipt, account) => hasWriteReceipt('publish-announcement', receipt, account),
        operationId,
      );
      await queryRuntime.client.invalidateQueries({
        queryKey: notificationQueryKeys.announcements(context),
      });
      return { delivered: true, recipientCount: published?.recipientCount };
    },
  });
}
