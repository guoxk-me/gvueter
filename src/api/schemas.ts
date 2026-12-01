import type { components } from './generated/schema'
import { z } from 'zod'

type Models = components['schemas']

export function apiEnvelopeSchema<Payload extends z.ZodType>(payload: Payload) {
  return z.object({ data: payload })
}

export const healthProbeSchema = z.object({
  status: z.enum(['ok', 'unavailable']),
}) satisfies z.ZodType<Models['HealthyProbeDto'] | Models['UnavailableProbeDto']>

export const permissionGrantSchema = z.object({ action: z.string(), subject: z.string() })
export const sessionUserSchema = z.object({
  id: z.string(),
  username: z.string(),
  displayName: z.string(),
  email: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  departmentId: z.string().nullable(),
  departmentName: z.string().nullable(),
  roleId: z.string(),
  roleCode: z.string(),
  roleName: z.string(),
  isSuperAdmin: z.boolean(),
  permissions: permissionGrantSchema.array(),
})

export const sessionPayloadSchema = z.object({
  authContext: z.string(),
  expiresAt: z.number(),
  mustChangePassword: z.boolean(),
  user: sessionUserSchema,
})
// AI modified: anonymous session lookup succeeds with an explicit null payload.
export const sessionEnvelopeSchema = apiEnvelopeSchema(sessionPayloadSchema.nullable()) satisfies z.ZodType<Models['NullableSessionEnvelopeDto']>

export const genericErrorSchema = z.object({
  statusCode: z.number().int(),
  requestId: z.string(),
}) satisfies z.ZodType<Models['GenericErrorResponseDto']>

export const appErrorSchema = genericErrorSchema.extend({
  code: z.string(),
  message: z.string(),
  fieldErrors: z.record(z.string(), z.string()).optional(),
}) satisfies z.ZodType<Models['AppErrorResponseDto']>
