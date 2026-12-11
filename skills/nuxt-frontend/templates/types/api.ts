/** Тело ошибки бэкенда: Go-сервисы шаблона отдают `code`/`desc`/`fields`, прочие — message/error/errors. */
export interface ApiErrorBody {
  code?: string
  desc?: string
  fields?: Record<string, string>
  message?: string
  error?: { message?: string } | string
  errors?: unknown[]
}

/**
 * Ошибка запроса через `$api` (FetchError из ofetch, описан здесь — отдельной
 * зависимости на ofetch нет). Без `response` — ответа не было: сеть, таймаут, CORS.
 */
export interface ApiError<E = ApiErrorBody> extends Error {
  name: 'FetchError'
  statusCode?: number
  data?: E
  response?: Response
}

/** Параметры списка: страницы с 0. */
export interface ListParams {
  page?: number
  page_size?: number
}

/** Ответ list-ручки grpc-gateway. */
export interface ListRep<T> {
  results: T[]
  pagination_info?: { page: number, page_size: number, total_count: string | number }
}

// пример сущности
export interface Item {
  id: string
  name: string
  created_at: string
}

export interface ItemEdit {
  name?: string
}
