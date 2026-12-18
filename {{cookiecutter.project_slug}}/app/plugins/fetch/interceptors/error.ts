import type { ApiFetchContext } from './types'

/**
 * Ошибочный ответ API. Сам ответ не трогаем: ofetch бросит FetchError
 * (`statusCode`, `data` — тело ответа, тип ApiError), его разбирает useExecutor.
 * Пишем в консоль только в dev — на проде тело ответа может содержать личные данные.
 */
export function errorInterceptor({ request, response }: ApiFetchContext) {
  if (import.meta.dev) {
    console.warn('[api]', response?.status, typeof request === 'string'
      ? request
      : request.url, response?._data)
  }
}
