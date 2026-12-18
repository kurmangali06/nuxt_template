/**
 * Основа репозиториев: запросы к API через `$api` (plugins/fetch).
 * Адреса запросов — только в репозиториях. Методы вызывать в контексте Nuxt
 * (setup, плагин, `nuxtApp.runWithContext`).
 */
export class BaseRepository {
  constructor(protected readonly resource: string) {}

  protected get $fetch() {
    return useNuxtApp().$api
  }
}
