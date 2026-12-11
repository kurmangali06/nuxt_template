/**
 * Контекст хука ofetch — только то, что читают перехватчики. Описан здесь, а не импортом
 * из `ofetch`: тот приходит вместе с Nuxt, отдельной зависимостью его не держим.
 */
export interface ApiFetchContext {
  request: RequestInfo
  options: {
    headers: Headers
    retry?: number | false
    /**
     * 401 этого запроса — нет доступа к одному сервису, а не конец сессии:
     * на вход не уводим, ошибка уходит вызывающему.
     */
    sessionOptional?: boolean
  }
  response?: Response & { _data?: unknown }
}
