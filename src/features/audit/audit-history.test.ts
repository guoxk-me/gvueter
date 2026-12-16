import { expect, test } from 'vite-plus/test';
import type { AuditLogRecord } from '@/api/audit-logs';
import { auditHistory } from './audit-history';

test('audit comparison only includes earlier successful snapshots with overlapping safe fields', () => {
  const current: AuditLogRecord = {
    id: 'edit',
    action: 'admin.user_updated',
    createdAt: '2026-12-02T00:00:00Z',
    status: 'success',
    targetType: 'user',
    targetId: '1',
    targetLabel: 'user',
    actorUserId: '2',
    actorDisplayName: 'Editor',
    actorUsername: 'editor',
    ipAddress: '',
    userAgent: '',
    detail: { enabled: false, other: 'private' },
  };
  const previous = {
    ...current,
    id: 'first',
    action: 'admin.user_created',
    createdAt: '2026-12-01T00:00:00Z',
    detail: { enabled: true, other: 'private' },
  };
  const rows = auditHistory(current, [
    current,
    previous,
    { ...previous, targetId: '2' },
    { ...previous, status: 'failure' },
    { ...previous, action: 'auth.login' },
    { ...previous, detail: { roleCode: 'guest' } },
    { ...previous, createdAt: '2026-12-03T00:00:00Z' },
  ]);
  expect(rows.map((row) => row.fields)).toEqual([{ enabled: false }, { enabled: true }]);
  expect(auditHistory({ ...current, targetId: null }, [previous])).toEqual([]);
});
