import type { components } from '../generated/schema'
import type { sessionEnvelopeSchema } from '../schemas'
// @vitest-environment node
import { AxiosError, AxiosHeaders, CanceledError } from 'axios'
import { HttpResponse, http as mockHttp } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, expectTypeOf, it } from 'vitest'
import { configureAuthContext, configureHttp, http } from '@/lib/http'
import { requestApi } from '../client'
import { fetchCurrentSession } from '../endpoints/system'
import { ApiError, apiRequestFailure } from '../errors'
import { apiEnvelopeSchema, sessionPayloadSchema } from '../schemas'

const origin = 'http://starter.test'
const sessionUrl = `${origin}/api/auth/session`
const server = setupServer()
const signedIn = {
  authContext: 'context',
  expiresAt: 1700000000,
  mustChangePassword: false,
  user: {
    id: 'u',
    username: 'demo',
    displayName: 'Demo',
    email: null,
    avatarUrl: null,
    departmentId: null,
    departmentName: null,
    roleId: 'r',
    roleCode: 'user',
    roleName: 'User',
    isSuperAdmin: false,
    permissions: [{ action: 'read', subject: 'User' }],
  },
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  server.resetHandlers()
  configureHttp('/api')
  configureAuthContext(() => undefined)
})

afterAll(() => server.close())

describe('gnester-lite contracts', () => {
  it('uses the runtime base and creates a request ID for anonymous lookup', async () => {
    configureHttp(`${origin}/api///`)
    let headers: Headers | undefined
    server.use(mockHttp.get(sessionUrl, ({ request }) => {
      headers = request.headers
      return HttpResponse.json({ data: null })
    }))
    await expect(fetchCurrentSession()).resolves.toEqual({ data: null })
    expect(headers?.get('x-request-id')).toMatch(/^[\da-f-]{36}$/)
    expect(headers?.has('x-auth-context')).toBe(false)
    expect(http.defaults.withCredentials).toBe(true)
    configureHttp('/')
    expect(http.defaults.baseURL).toBe('/')
    expectTypeOf<typeof sessionEnvelopeSchema._output>().toEqualTypeOf<components['schemas']['NullableSessionEnvelopeDto']>()
  })

  it('sends the current context, preserves caller correlation IDs and validates the user', async () => {
    configureHttp(`${origin}/api`)
    configureAuthContext(() => signedIn.authContext)
    let headers: Headers | undefined
    server.use(mockHttp.get(sessionUrl, ({ request }) => {
      headers = request.headers
      return HttpResponse.json({ data: signedIn })
    }))
    expect(await fetchCurrentSession()).toEqual({ data: signedIn })
    expect(headers?.get('x-auth-context')).toBe(signedIn.authContext)
    await http.get('/auth/session', { headers: { 'X-Request-ID': 'caller' } })
    expect(headers?.get('x-request-id')).toBe('caller')
  })

  it('sends the documented JSON body and validates the operation-specific response', async () => {
    configureHttp(`${origin}/api`)
    let body: unknown
    server.use(mockHttp.post(`${origin}/api/auth/login`, async ({ request }) => {
      body = await request.json()
      return HttpResponse.json({ data: signedIn })
    }))
    const credentials = { username: 'demo', password: 'fixture' }
    const response = await requestApi({
      method: 'post',
      path: '/api/auth/login',
      body: credentials,
      schema: apiEnvelopeSchema(sessionPayloadSchema),
    })
    expect(body).toEqual(credentials)
    expect(response.data.user.id).toBe('u')
  })

  it('identifies malformed successful responses with a backend request ID', async () => {
    configureHttp(`${origin}/api`)
    server.use(mockHttp.get(sessionUrl, () => HttpResponse.json({ data: {} }, { headers: { 'X-Request-ID': 'backend' } })))
    await expect(fetchCurrentSession()).rejects.toMatchObject({ kind: 'contract', code: 'CONTRACT_VALIDATION_ERROR', requestId: 'backend' })
  })

  it('reports application errors and their field errors', async () => {
    configureHttp(`${origin}/api`)
    const failure = { statusCode: 400, code: 'INVALID_EMAIL', message: 'Invalid email', fieldErrors: { email: 'Invalid email' }, requestId: 'body' }
    server.use(mockHttp.get(sessionUrl, () => HttpResponse.json(failure, { status: 400, headers: { 'X-Request-ID': 'header' } })))
    await expect(fetchCurrentSession()).rejects.toMatchObject({ kind: 'http', status: 400, code: failure.code, fieldErrors: failure.fieldErrors, requestId: 'body' })
  })

  it('distinguishes generic backend errors, gateway failures and transport failures', async () => {
    configureHttp(`${origin}/api`)
    server.use(mockHttp.get(sessionUrl, () => HttpResponse.json({ requestId: 'generic', statusCode: 500 }, { status: 500 })))
    await expect(fetchCurrentSession()).rejects.toMatchObject({ kind: 'http', code: 'HTTP_ERROR', requestId: 'generic' })
    server.use(mockHttp.get(sessionUrl, () => HttpResponse.text('Unavailable', { status: 503 })))
    await expect(fetchCurrentSession()).rejects.toMatchObject({ code: 'BACKEND_UNAVAILABLE', requestId: expect.any(String) })
    server.use(mockHttp.get(sessionUrl, () => HttpResponse.error()))
    await expect(fetchCurrentSession()).rejects.toMatchObject({ kind: 'network' })
    await expect(fetchCurrentSession(AbortSignal.abort())).rejects.toMatchObject({ kind: 'aborted' })
    for (const code of ['ETIMEDOUT', 'ECONNABORTED']) {
      expect(apiRequestFailure(new AxiosError(undefined, code, { headers: new AxiosHeaders({ 'X-Request-ID': 'out' }) }))).toMatchObject({ kind: 'timeout', requestId: 'out' })
    }
    expect(apiRequestFailure(new CanceledError())).toMatchObject({ code: 'REQUEST_ABORTED' })
    const failure = new ApiError('contract', { kind: 'contract', code: 'CONTRACT_VALIDATION_ERROR' })
    expect(apiRequestFailure(failure)).toBe(failure)
  })
})
