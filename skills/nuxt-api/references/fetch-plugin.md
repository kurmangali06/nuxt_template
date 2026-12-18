# `app/plugins/fetch/` — клиент API

Один `$fetch.create` на API. Репозитории ходят только в него (`useNuxtApp().$api`).

```ts
// app/plugins/fetch/index.ts
import { createAuthInterceptors } from './interceptors/auth'
import { errorInterceptor } from './interceptors/error'

/** Клиент API — `useNuxtApp().$api`. Обращаются к нему только репозитории. */
export default defineNuxtPlugin((nuxtApp) => {
  const { apiBase } = useRuntimeConfig().public
  const auth = createAuthInterceptors(nuxtApp)

  const api = $fetch.create({
    baseURL: apiBase as string,
    headers: { Accept: 'application/json' },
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

  return { provide: { api } }
})
```

```ts
// app/plugins/fetch/interceptors/types.ts
/** Контекст хука ofetch — только то, что читают перехватчики (без зависимости от ofetch). */
export interface ApiFetchContext {
  request: RequestInfo
  options: {
    headers: Headers
    retry?: number | false
    /** 401 — нет доступа к одному сервису, а не конец сессии: на вход не уводим. */
    sessionOptional?: boolean
  }
  response?: Response & { _data?: unknown }
}
```

```ts
// app/plugins/fetch/interceptors/auth.ts
import type { NuxtApp } from '#app'
import type { ApiFetchContext } from './types'

/** SDK входа проекта (OIDC), его плагин кладёт в `$auth`. */
interface AuthLike {
  getToken: () => Promise<string | null | undefined>
  refresh?: () => Promise<unknown>
  login: (opts?: { returnTo?: string }) => Promise<void>
}

/**
 * Bearer перед запросом; на 401 — обновить токен один раз (ofetch повторит запрос),
 * повтор тоже 401 или обновить нечем — на вход. `nuxtApp` захвачен в плагине:
 * в хуках ofetch после await контекста Nuxt уже нет.
 */
export function createAuthInterceptors(nuxtApp: NuxtApp) {
  const auth = () => nuxtApp.$auth as AuthLike | undefined

  async function onRequest({ options }: ApiFetchContext) {
    const token = await auth()?.getToken()
    if (token) options.headers.set('Authorization', `Bearer ${token}`)
  }

  async function onResponseError({ response, options }: ApiFetchContext) {
    if (response?.status !== 401) return
    const refreshed = options.retry !== 0 && auth()?.refresh
      ? await auth()!.refresh!().then(() => true, () => false)
      : false
    if (refreshed) return
    options.retry = 0
    if (!options.sessionOptional && import.meta.client) {
      await auth()?.login({ returnTo: window.location.pathname + window.location.search })
    }
  }

  return { onRequest, onResponseError }
}
```

```ts
// app/plugins/fetch/interceptors/error.ts
import type { ApiFetchContext } from './types'

/**
 * Ответ не трогаем: ofetch бросит FetchError (`statusCode`, `data`), его разбирает useExecutor.
 * В консоль — только в dev: на проде в теле ответа могут быть личные данные.
 */
export function errorInterceptor({ request, response }: ApiFetchContext) {
  if (import.meta.dev) {
    console.warn('[api]', response?.status, typeof request === 'string' ? request : request.url, response?._data)
  }
}
```

Вход через шлюз с куками вместо Bearer — убрать `onRequest` и добавить `credentials: 'include'` в `$fetch.create`.
