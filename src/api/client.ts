import type { z } from 'zod'
import type { paths } from './generated/schema'
import { http } from '@/lib/http'
import { ApiError, apiRequestFailure } from './errors'

type ApiPath = Extract<keyof paths, `/api/${string}`>
interface JsonContent<Payload = unknown> { content: { 'application/json': Payload } }
type JsonOperations<Path extends ApiPath> = {
  [Method in keyof paths[Path]]-?: paths[Path][Method] extends { responses: { 200: JsonContent } } ? Method : never
}[keyof paths[Path]] & string
type ResponseBody<Operation> = Operation extends { responses: { 200: JsonContent<infer Payload> } } ? Payload : never
type RequestBody<Operation> = Operation extends { requestBody: JsonContent<infer Payload> } ? { body: Payload } : { body?: never }

export async function requestApi<Path extends ApiPath, Method extends JsonOperations<Path>>(
  options: {
    path: Path
    method: Method
    schema: z.ZodType<NoInfer<ResponseBody<paths[Path][Method]>>>
    signal?: AbortSignal
  } & RequestBody<paths[Path][Method]>,
): Promise<ResponseBody<paths[Path][Method]>> {
  // AI modified: the runtime base owns /api while the generated contract carries the full route.
  try {
    const response = await http.request<unknown>({
      method: options.method,
      url: options.path.slice('/api'.length),
      data: options.body,
      signal: options.signal,
    })
    const payload = options.schema.safeParse(response.data)
    if (!payload.success) {
      throw new ApiError('Response does not match the API contract', {
        kind: 'contract',
        code: 'CONTRACT_VALIDATION_ERROR',
        status: response.status,
        requestId: response.headers['x-request-id'] ?? response.config.headers.get('X-Request-ID'),
      }, payload.error)
    }
    return payload.data
  }
  catch (cause) {
    throw apiRequestFailure(cause)
  }
}
