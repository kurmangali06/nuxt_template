import { createAuthInterceptors } from './interceptors/auth'
import { errorInterceptor } from './interceptors/error'

/** Таймаут запроса к API, мс */
const API_TIMEOUT = 30_000

/**
 * Клиент API — `useNuxtApp().$api`. Обращаются к нему только репозитории (`app/repositories`),
 * запросы из UI оборачиваются в useExecutor (лоадер, тост, onResult/onError).
 * Базовый адрес — NUXT_PUBLIC_API_BASE; авторизация и 401 — ./interceptors/auth,
 * лог ошибок в dev — ./interceptors/error.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const { apiBase } = useRuntimeConfig().public
  const auth = createAuthInterceptors(nuxtApp)

  const api = $fetch.create({
    baseURL: apiBase as string,
    headers: { Accept: 'application/json' },
    timeout: API_TIMEOUT,
    // повтор только после 401 — с обновлённым токеном (см. auth.onResponseError)
    retry: 1,
    retryDelay: 0,
    retryStatusCodes: [401],
    onRequest: auth.onRequest,
    // ofetch не складывает хуки, а заменяет — поэтому всё в одном
    async onResponseError(context) {
      errorInterceptor(context)
      await auth.onResponseError(context)
    },
  })

  return {
    provide: { api },
  }
})
