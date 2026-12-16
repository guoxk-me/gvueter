import { apiClient } from '../client';
import { taskListSchema, taskReceipt } from './contracts';
export * from './contracts';
export const taskKeys = { list: (context: string) => [context, 'background-tasks'] as const };
export function listTasks(signal: AbortSignal) {
  return apiClient.get('/tasks', { schema: taskListSchema, signal });
}
export function exportInventory() {
  return apiClient.post('/tasks/resource-export', {}, { schema: taskReceipt });
}
export function retryTask(id: string) {
  return apiClient.post(`/tasks/${encodeURIComponent(id)}/retry`, {}, { schema: taskReceipt });
}
export function cancelTask(id: string) {
  return apiClient.post(`/tasks/${encodeURIComponent(id)}/cancel`, {}, { schema: taskReceipt });
}
export async function downloadTask(id: string) {
  return (await apiClient.download(`/tasks/${encodeURIComponent(id)}/download`)).data;
}
