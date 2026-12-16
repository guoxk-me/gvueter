import type { AuditLogRecord } from '@/api/audit-logs';
import { formatDateTime } from '@/utils';

// AI modified: only compare recorded snapshots of the same entity. Never project login or security events into history.
const snapshots = {
  user: ['roleCode', 'departmentId', 'enabled'],
  role: ['permissions'],
  department: ['parentId', 'leaderUserId', 'enabled'],
};
export function auditHistory(current: AuditLogRecord, rows: readonly AuditLogRecord[]) {
  const kind = current.targetType;
  if (!current.targetId || !Object.hasOwn(snapshots, kind)) return [];
  const keys = snapshots[kind as keyof typeof snapshots];
  function eligible(row: AuditLogRecord) {
    return (
      row.status === 'success' &&
      row.targetType === kind &&
      row.targetId === current.targetId &&
      (row.action === 'admin.' + kind + '_updated' || row.action === 'admin.' + kind + '_created')
    );
  }
  if (!eligible(current)) return [];
  return [
    current,
    ...rows
      .filter(
        (row) =>
          eligible(row) &&
          Date.parse(row.createdAt) < Date.parse(current.createdAt) &&
          keys.some((key) => Object.hasOwn(row.detail, key) && Object.hasOwn(current.detail, key)),
      )
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
  ].map((row) => ({
    id: row.id,
    label: formatDateTime(row.createdAt) + ' · ' + row.actorUsername,
    fields: Object.fromEntries(
      keys.filter((key) => Object.hasOwn(row.detail, key)).map((key) => [key, row.detail[key]]),
    ),
  }));
}
