---
name: nuxt-api
description: >
  Запросы к API во фронте на Nuxt 4: цепочка компонент → composable → useLazyAsyncData /
  useExecutor → репозиторий → $api, слой репозиториев (BaseRepository), плагин fetch
  ($fetch.create, перехватчики auth/error, один повтор после 401), GET через useLazyAsyncData
  (ключ, watch, await только в setup), изменения через useExecutor/useLoading, ошибки ApiError.
  Используй этот скилл ВСЕГДА когда задача касается: нового запроса к API, репозитория,
  composable с данными, загрузки списка/карточки, фильтров и пагинации, создания/изменения/
  удаления через API, плагина fetch, токена и 401, обработки ошибок API, useAsyncData,
  useLazyAsyncData, useFetch, $fetch.
  Триггеры: repository, репозиторий, BaseRepository, $api, $fetch, useFetch, useAsyncData,
  useLazyAsyncData, useExecutor, useLoading, plugins/fetch, interceptors, 401, refresh token,
  FetchError, ApiError, пагинация, фильтр, загрузка данных.
---

# Запросы к API

```
чтение (GET):     компонент → composable (useXxx) → useLazyAsyncData → repository → $api → API
изменение (POST/PUT/DELETE): компонент → composable → useExecutor → repository → $api → API
```
- **URL API — только в репозиториях.** В компонентах, страницах, composables нет `$fetch`,
  `fetch`, `useFetch` с URL.
- **`$api` — один `$fetch.create`** в `plugins/fetch/index.ts`: `baseURL` из
  `runtimeConfig.public.apiBase`, `Accept: application/json`; повтор — только один, после 401 с
  обновлённым токеном (`retry: 1`, `retryStatusCodes: [401]`).
- Хуки ofetch **заменяют** друг друга, а не складываются → один `onResponseError`, внутри по
  очереди `errorInterceptor` и `auth.onResponseError`.
- `nuxtApp` захватывается в плагине и передаётся в перехватчики: после `await` `useNuxtApp()`
  недоступен; тосты после `await` — через `nuxtApp.runWithContext`.
- Авторизация: токен — `$auth.getToken()`; на 401 — одно обновление токена и один повтор, затем вход.
- **Репозиторий** — класс от `BaseRepository` (`resource` в конструкторе, `$fetch` →
  `useNuxtApp().$api`), синглтон `export const itemRepository = new ItemRepository()`. Методы
  `async`, с типом ответа; без состояния, UI и тостов.
- **`useExecutor`** — для изменений (POST/PUT/DELETE): лоадер, `onResult`/`onError`/`onComplete`,
  тост при `showError`, ошибку пробрасывает. **`useLoading(key?)`** — счётчик; с `key` общий через
  `useState`.
- Ошибка — `FetchError` ofetch (`statusCode`, `data`), тип `ApiError` в `types/api.ts`, текст —
  `apiErrorMessage(err)`; без `response` — нет сети или таймаут. Коды ошибок бэка → русский текст
  в одном месте. В проде тело ошибки в консоль не писать (там могут быть личные данные).
- Типы ответов — в `snake_case`, как JSON gateway. Пагинация — `page` с 0, `page_size`.
- Старые проекты со своим слоем запросов (например, `useApi()`) продолжают через него; два слоя не
  смешивать.

## GET-запросы: `useLazyAsyncData`

Данные для показа читаются через **`useLazyAsyncData`** в composable (в FSD — в сервисе сущности),
вызов — репозиторий. Ленивый вариант не блокирует переход: страница открывается сразу, пока идёт
запрос — `status === 'pending'` (скелетон).

- **`watch: [...]`** — реактивные переменные, от которых зависит запрос, но которых нет в ключе
  (например, локаль): при изменении запрос повторяется сам. Свой `watch(…, () => refresh())` не
  писать.
- **Ключ — свой, уникальный и из всех параметров запроса**: функция
  ``() => `items-${page.value}-${search.value}` ``. Смена ключа — новый запрос (старые данные
  удаляются, если больше никому не нужны). Ключ-строка, собранная один раз, держит данные старых
  параметров. Без своего ключа Nuxt генерирует его по месту вызова — в composable это ломается.
- **Один ключ — общие `data`/`error`/`status`** во всех компонентах, где вызван composable;
  handler, `transform`, `default`, `deep`, `pick` у них должны совпадать (иначе предупреждение
  в dev). Поэтому всё, от чего зависит запрос, — в ключе; фильтры, общие для нескольких
  компонентов, — в `useState('<entity>.<field>')`, а не в локальном `ref` composable.
- `default: () => []` — без `null` в шаблоне; `transform` — привести ответ к виду для UI.
- `server: false` — для данных, которым нужен вход пользователя (кабинет); в SPA (`ssr: false`)
  не важно.
- `data`, `status`, `error`, `refresh` — из результата; ошибку показать в UI (`error.value`), тоста
  сам по себе нет.
- **Не откладывать запрос до `onMounted`** и не делать `immediate: false` + `execute()` — это
  пустой экран и лишний кадр до сети. Composable вызывается синхронно на верхнем уровне
  `<script setup>`, не в обработчике и не после `await` в другой функции.
- **`await` — только в `<script setup>` страницы, не внутри composable.** Ждать нужно, когда
  данные обязаны быть до рендера: SEO, 404, заголовок страницы — тогда `useAsyncData` (не lazy),
  а `await` выносится в `setup`. Такой composable возвращает результат `useAsyncData` как есть, без
  `await` и без распаковки в новый объект — иначе в `setup` его не дождаться (пример `useItem`
  в `references/examples.md`). Composable без ожидания (`useItems`) может отдавать свой объект. В `<script setup>` контекст Nuxt
  после `await` восстанавливается, в обычной функции — нет.
- Кэш: по умолчанию данные берутся из payload только при SSR/prerender (тогда повторный
  заход — без запроса). В SPA (`ssr: false`) повторный заход на страницу запрашивает заново. После
  изменения — `refresh()`.

Примеры кода:
- [`references/examples.md`](references/examples.md) — репозиторий, `useItems` (список, фильтр,
  удаление), `useItem` + страница с `await` (404, SEO);
- [`references/fetch-plugin.md`](references/fetch-plugin.md) — `app/plugins/fetch/`: `index.ts`,
  перехватчики `auth`, `error`, `types`.
