import { z } from 'zod';
export const taskListSchema = z.array(
  z.object({
    id: z.string(),
    createdAt: z.string(),
    updatedAt: z.string(),
    status: z.enum(['queued', 'running', 'completed', 'failed', 'cancelled']),
    progress: z.number().int().min(0).max(100),
  }),
);
export type BackgroundTask = z.infer<typeof taskListSchema>[number];
export const taskReceipt = z.object({ id: z.string() });
