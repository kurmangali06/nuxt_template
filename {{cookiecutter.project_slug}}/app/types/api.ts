/** Тело ошибки бэкенда: `code`/`desc`/`fields` (Go-сервис на grpc-gateway) или message/error/errors. */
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
 * зависимости на ofetch нет). Без `response` — ответа не было: сеть, CORS, обрыв.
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

/** Ответ list-ручки. */
export interface ListRep<T> {
  results: T[]
  pagination_info?: { page: number, page_size: number, total_count: string | number }
}

/** Пример сущности — заменить на свои. */
export interface Item {
  id: string
  name: string
  created_at: string
}

export interface ItemListParams extends ListParams {
  search?: string
}
