import { requestApi } from '../client'
import { sessionEnvelopeSchema } from '../schemas'

export function fetchCurrentSession(signal?: AbortSignal) {
  return requestApi({ path: '/api/auth/session', method: 'get', schema: sessionEnvelopeSchema, signal })
}
