import type { NuxtApp } from '#app'
import type { ApiFetchContext } from './types'

/**
 * Источник токена — `$auth` из `app/plugins/01.auth.client.ts` (OIDC, oidc-client-ts).
 * Вход через шлюз с куками вместо Bearer — убрать onRequest и добавить `credentials: 'include'` в index.ts.
 */
interface AuthLike {
  getToken: () => Promise<string | null | undefined>
  refresh?: () => Promise<unknown>
  login: (opts?: { returnTo?: string }) => Promise<void>
}

/**
 * Авторизация запросов к API. `nuxtApp` захватываем при создании плагина: в хуках ofetch
 * после await контекста Nuxt уже нет.
 * - перед запросом: `Authorization: Bearer <token>`;
 * - ответ 401: первый раз обновляем токен, ofetch повторит запрос (retryStatusCodes: [401]);
 *   повтор тоже 401 или обновить нечем — сессии нет, уходим на вход.
 */
export function createAuthInterceptors(nuxtApp: NuxtApp) {
  const auth = () => nuxtApp.$auth as AuthLike | undefined

  async function onRequest({ options }: ApiFetchContext) {
    const token = await auth()?.getToken()
    if (token)
      options.headers.set('Authorization', `Bearer ${token}`)
  }

  async function onResponseError({ response, options }: ApiFetchContext) {
    if (response?.status !== 401)
      return
    const refreshed = options.retry !== 0 && auth()?.refresh
      ? await auth()!.refresh!().then(() => true, () => false)
      : false
    if (refreshed)
      return
    options.retry = 0
    if (!options.sessionOptional && import.meta.client) {
      await auth()?.login({ returnTo: window.location.pathname + window.location.search })
    }
  }

  return { onRequest, onResponseError }
}
