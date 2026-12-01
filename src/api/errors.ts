import axios from 'axios'
import { appErrorSchema, genericErrorSchema } from './schemas'

interface ApiFailure {
  kind: 'http' | 'network' | 'timeout' | 'aborted' | 'contract'
  code: string
  status?: number
  fieldErrors?: Record<string, string>
  requestId?: string
}

export class ApiError extends Error {
  declare readonly cause?: unknown
  readonly kind: ApiFailure['kind']
  readonly code: string
  readonly status?: number
  readonly fieldErrors?: Record<string, string>
  readonly requestId?: string

  constructor(message: string, failure: ApiFailure, cause?: unknown) {
    super(message)
    // AI modified: keep transport details out of serialized errors on all supported targets.
    Object.defineProperty(this, 'cause', { value: cause, configurable: true })
    this.name = 'ApiError'
    this.kind = failure.kind
    this.code = failure.code
    this.status = failure.status
    this.fieldErrors = failure.fieldErrors
    this.requestId = failure.requestId
  }
}

export function apiRequestFailure(cause: unknown): ApiError {
  if (cause instanceof ApiError)
    return cause
  const failure = axios.isAxiosError<unknown>(cause) ? cause : undefined
  const response = failure?.response
  // AI modified: the backend assigns its own ID, including for framework errors.
  const outgoingId = failure?.config?.headers.get('X-Request-ID')
  const incomingId = response?.headers['x-request-id']
  const requestId = typeof incomingId === 'string' ? incomingId : typeof outgoingId === 'string' ? outgoingId : undefined
  if (axios.isCancel(cause) || failure?.code === 'ERR_CANCELED')
    return new ApiError('Request canceled', { kind: 'aborted', code: 'REQUEST_ABORTED', requestId }, cause)
  if (failure?.code === 'ETIMEDOUT' || failure?.code === 'ECONNABORTED')
    return new ApiError('Request timed out', { kind: 'timeout', code: 'REQUEST_TIMEOUT', requestId }, cause)
  if (!response)
    return new ApiError('Could not reach the API', { kind: 'network', code: 'NETWORK_ERROR', requestId }, cause)

  const appError = appErrorSchema.safeParse(response.data)
  if (appError.success) {
    const { code, message, fieldErrors, requestId } = appError.data
    return new ApiError(message, { kind: 'http', status: response.status, code, fieldErrors, requestId }, cause)
  }
  const genericError = genericErrorSchema.safeParse(response.data)
  return new ApiError(`HTTP ${response.status}`, {
    kind: 'http',
    code: response.status === 503 && !genericError.success ? 'BACKEND_UNAVAILABLE' : 'HTTP_ERROR',
    status: response.status,
    requestId: genericError.data?.requestId ?? requestId,
  }, cause)
}
