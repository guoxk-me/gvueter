import { http, HttpResponse } from 'msw/http';
import { checkMockSession } from './settings';
import { filesStore, mailbox, nowIso, scopeForSession, fail } from './state';
import type { BackgroundTask } from '@/api/tasks/contracts';

// AI modified: retain per-account inventory snapshots only in this browser session.
const history = new Map<string, BackgroundTask[]>();
const reports = new Map<string, typeof filesStore>();
export const backgroundTaskHandlers = [
  http.all(/^https?:\/\/[^/]+\/api\/tasks(?:\/[^/]+){0,2}$/, async ({ request }) => {
    const [, , , id, action] = new URL(request.url).pathname.split('/');
    const params = { id, action };
    const user = await checkMockSession(request, 'File', 'manage');
    if (user instanceof Response) return user;
    const tasks = history.get(user.id) ?? [];
    history.set(user.id, tasks);
    const scope = await scopeForSession();
    const task = tasks.find((row) => row.id === params.id);
    if (request.method === 'GET' && !params.id)
      return HttpResponse.json({ data: tasks.slice(0, 50) });
    if (request.method === 'GET' && params.action === 'download' && task?.status === 'completed') {
      const records = reports
        .get(task.id)
        ?.filter((file) => scope.owns(file.uploaderId))
        .map(({ id, originalName, mimeType, sizeBytes, uploaderId }) => ({
          id,
          originalName,
          mimeType,
          sizeBytes,
          uploaderId,
        }));
      return new HttpResponse(JSON.stringify(records), {
        headers: { 'Content-Type': 'application/octet-stream' },
      });
    }
    const conflict = () => fail(409, 'TASK_CONFLICT', '任务状态已变化');
    const running = (row: BackgroundTask) => ['queued', 'running'].includes(row.status);
    if (request.method !== 'POST') return conflict();
    if (params.action === 'cancel' && task && running(task)) {
      task.status = 'cancelled';
      task.updatedAt = nowIso();
      return HttpResponse.json({ data: { id: task.id } });
    }
    if (tasks.some(running)) return conflict();
    const current: BackgroundTask | undefined =
      params.id === 'resource-export'
        ? {
            id: crypto.randomUUID(),
            createdAt: nowIso(),
            updatedAt: nowIso(),
            status: 'queued',
            progress: 0,
          }
        : params.action === 'retry' && task?.status === 'failed'
          ? task
          : undefined;
    if (!current) return conflict();
    if (!task) tasks.unshift(current);
    current.status = 'queued';
    current.progress = 0;
    setTimeout(() => {
      if (current.status === 'queued') {
        current.status = 'running';
        current.progress = 50;
      }
    }, 1000);
    setTimeout(() => {
      if (current.status !== 'running') return;
      const rows = filesStore.filter((row) => scope.owns(row.uploaderId));
      current.updatedAt = nowIso();
      if (rows.length > 10000) current.status = 'failed';
      else {
        reports.set(current.id, rows);
        current.progress = 100;
        current.status = 'completed';
      }
      mailbox(user.id).unshift({
        id: crypto.randomUUID(),
        announcementId: null,
        category: 'system',
        title: current.status === 'completed' ? '资源清单已生成' : '资源清单生成失败',
        content: '请前往任务中心查看。',
        linkUrl: '/system/tasks',
        senderName: 'System',
        isRead: false,
        readAt: null,
        createdAt: nowIso(),
      });
    }, 3500);
    return HttpResponse.json({ data: { id: current.id } }, { status: 201 });
  }),
];
