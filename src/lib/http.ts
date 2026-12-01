import type { InternalAxiosRequestConfig } from 'axios'
import axios from 'axios'

export type AuthContextProvider = () => string | undefined
let authContextProvider: AuthContextProvider = () => undefined

export const http = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 15_000,
})

export function configureHttp(apiBaseUrl: string): void {
  http.defaults.baseURL = apiBaseUrl.replace(/\/+$/, '') || '/'
}

// AI modified: the cookie identifies the session and the context header binds protected requests to it.
export function configureAuthContext(provider: AuthContextProvider): void {
  authContextProvider = provider
}

http.interceptors.request.use((request: InternalAxiosRequestConfig) => {
  if (!request.headers.get('X-Request-ID'))
    request.headers.set('X-Request-ID', crypto.randomUUID())

  const authContext = authContextProvider()
  if (authContext)
    request.headers.set('X-Auth-Context', authContext)

  return request
})
