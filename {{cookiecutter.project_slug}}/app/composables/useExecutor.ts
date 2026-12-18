import type { ApiError, ApiErrorBody } from '~/types/api'

export interface ExecutorOptions<T, E = ApiErrorBody> {
  request: () => Promise<T>
  onResult?: (data: T) => void
  /** Только ошибки запроса (ApiError). Прочие исключения — в консоль. */
  onError?: (error: ApiError<E>) => void
  onComplete?: () => void
  /** Свой лоадер (useLoading). Без него — локальный, наружу не виден. */
  loadingState?: LoadingService
  /** Показать тост с текстом ошибки. 401 не показываем — уже ушли на вход. */
  showError?: boolean
}

export function isApiError<E = ApiErrorBody>(err: unknown): err is ApiError<E> {
  return err instanceof Error && err.name === 'FetchError'
}

/** Текст ошибки для пользователя: сообщение бэкенда или общий по виду сбоя. */
export function apiErrorMessage(err: unknown): string {
  if (!isApiError(err))
    return 'Что-то пошло не так'
  // Ответа нет: сеть, таймаут, CORS
  if (!err.response)
    return 'Нет связи с сервером. Проверьте интернет'
  const data = err.data
  if (data && typeof data === 'object') {
    const nested = typeof data.error === 'string'
      ? data.error
      : data.error?.message
    const first = typeof data.errors?.[0] === 'string'
      ? data.errors[0]
      : undefined
    const message = data.desc || nested || data.message || first
    if (message)
      return message
  }
  return 'Ошибка получения данных'
}

/**
 * Обёртка запроса: лоадер на время запроса, onResult / onError / onComplete, тост (showError).
 * Ошибку **пробрасывает** — вызывающий ловит её или осознанно отпускает (`.catch(() => {})`).
 *
 *   await useExecutor({
 *     request: () => itemRepository.create(body),
 *     loadingState: loading,
 *     showError: true,
 *     onResult: rep => navigateTo(`/item/${rep.id}`),
 *   })
 */
export async function useExecutor<T, E = ApiErrorBody>({
  request,
  onResult,
  onError,
  onComplete,
  loadingState,
  showError,
}: ExecutorOptions<T, E>): Promise<T> {
  // Контекст Nuxt берём сейчас: после await его уже нет, а тосту он нужен
  const nuxtApp = tryUseNuxtApp()
  const state = loadingState ?? useLoading()
  state.startLoading()
  // try/finally, а не цепочка на промисе: request() может бросить до возврата промиса
  try {
    const result = await request()
    onResult?.(result)
    return result
  } catch (err) {
    if (isApiError<E>(err)) {
      if (showError && err.statusCode !== 401) {
        nuxtApp?.runWithContext(() => useToast().add({
          title: apiErrorMessage(err),
          color: 'error',
        }))
      }
      onError?.(err)
    } else {
      console.error(err)
    }
    throw err
  } finally {
    state.stopLoading()
    onComplete?.()
  }
}
