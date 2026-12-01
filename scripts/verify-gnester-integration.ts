// @env node
import assert from 'node:assert/strict'
import process from 'node:process'
import { appErrorSchema, healthProbeSchema, sessionEnvelopeSchema } from '../src/api/schemas.ts'

const target = new URL(process.env.INTEGRATION_TARGET_URL ?? 'http://127.0.0.1:3000').origin
const isGateway = process.argv.includes('--gateway')
async function probe(path: string, init?: RequestInit) {
  return fetch(new URL(path, target), { signal: AbortSignal.timeout(10000), ...init })
}

const ready = await probe(isGateway ? '/readyz' : '/health/ready')
assert.equal(ready.status, 200)
assert.equal(healthProbeSchema.parse(await ready.json()).status, 'ok')
if (!isGateway) {
  const docs = await probe('/docs-json')
  assert.equal(docs.status, 200)
  const document = await docs.json()
  assert.match(document.openapi, /^3\./)
  assert.ok(document.paths['/api/auth/session'].get)
}
const session = await probe('/api/auth/session')
assert.equal(session.status, 200)
assert.ok(session.headers.get('x-request-id'))
assert.equal(sessionEnvelopeSchema.parse(await session.json()).data, null)

// AI modified: empty credentials exercise CSRF and validation without creating a session.
for (const [origin, status, code] of [[target, 400, 'INVALID_CREDENTIALS'], ['https://other.invalid', 403, 'CSRF_REJECTED']] as const) {
  const login = await probe('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', origin },
    body: '{}',
  })
  assert.equal(login.status, status)
  const failure = appErrorSchema.parse(await login.json())
  assert.equal(failure.code, code)
  assert.equal(failure.requestId, login.headers.get('x-request-id'))
}
process.stdout.write(`Backend integration passed for ${target}\n`)
