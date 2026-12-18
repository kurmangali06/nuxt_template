# AGENTS.md

Руководство для ИИ-агентов (Claude Code, Codex, Cursor, GitHub Copilot и др.) и для людей по
фронтенду Mechta: Nuxt 4 + Vue 3 + TypeScript. Общий стандарт для всех фронт-проектов — отдельной
репы или `apps/<name>` в монорепе с Go-сервисом. Файл копируется в корень проекта как есть вместе с
`CLAUDE.md` (одна строка `@AGENTS.md` — Claude Code читает только `CLAUDE.md`); специфика проекта —
в разделе «Особенности проекта» в конце этого файла. Правила пишутся только сюда, не в `CLAUDE.md`.

Код и идентификаторы — на английском; **комментарии, доки, тексты UI — на русском**.
Комментарий объясняет «почему» и контракт, а не пересказывает код.

---

## Стек

| Что | Выбор |
|---|---|
| Фреймворк | **Nuxt 4**, `ssr: false`, сборка `nuxt generate` (SSR — только публичному сайту с SEO) |
| UI | **Nuxt UI 4** + **Tailwind CSS 4**, `ui: { fonts: false }` — шрифты без сети |
| Иконки | `@iconify-json/lucide`, `icon.clientBundle.scan: true` — в бандле, без iconify API |
| Язык | TypeScript strict, `vue-tsc --noEmit` |
| Пакеты | **pnpm**, версия в `packageManager`, `--frozen-lockfile`, lockfile в репе |
| Auth | `@mechta-dev/auth-js` (OIDC Code + PKCE S256) → `Authorization: Bearer` |
| Node | 24 |

Состояние: маленький проект — `useState` в composables, **без Pinia**; большой (FSD) — **Pinia**
setup-сторы (раздел «Большой»). Не добавлять без причины: axios (есть ofetch), другой UI-кит,
CSS-препроцессоры, moment (есть `Intl`); lodash — только `lodash-es` с импортом отдельных функций
(`import { debounce } from 'lodash-es'`), и только там, где нет нативного аналога. Новая зависимость —
только если экономит заметный объём кода; смотреть её вес в бандле.

---

## Где живёт фронт

**По умолчанию — в монорепе** с Go-сервисом, `apps/<name>/`: изменение API и UI — один PR, один
образ и деплой, same-origin без CORS, один билд на все стенды. Админки, кабинеты, внутренние
инструменты — всегда так.

**Отдельная репа** — только если: фронт ходит в несколько бэкендов (портал/BFF); у него своя
команда и частые релизы без бэка; публичный сайт с SSR/SEO или деплой на CDN; это npm-библиотека
или виджет.

---

## Структура: по размеру проекта

| Признак | Маленький | Большой |
|---|---|---|
| Что это | админка, кабинет, мини-приложение | сайт/магазин, много разделов |
| Сущностей / страниц | до ~7 / до ~20 | больше, растёт |
| Команда | 1–2 человека | несколько, параллельно |
| Образец | `superapp-shell/apps/shell` | `mechta-site` |
| Структура | стандартная Nuxt 4 + `repositories/` + `plugins/fetch/` | FSD |

Не уверен — **маленький**: переход на большой механический, обратно — нет. Промежуточных структур
не выдумывать, FSD в админку на 5 страниц не тащить.

### Маленький — стандартная структура Nuxt 4

Берётся **дефолтная структура папок Nuxt 4** (`app/` с `pages/`, `components/`, `composables/`,
`layouts/`, `middleware/`, `plugins/`, `utils/`, `assets/`, `public/` — по
[документации Nuxt](https://nuxt.com/docs/guide/directory-structure)) со всеми её соглашениями:
файловый роутинг, автоимпорт, порядок плагинов по префиксу. Своих папок и слоёв поверх не
придумывать. Отличия Mechta — только эти:

| Что добавляем | Где | Зачем |
|---|---|---|
| Репозитории | `app/repositories/` — `base.repository.ts` + `<resource>.repository.ts` | все URL API в одном месте, один файл на ресурс |
| Клиент API | `app/plugins/fetch/` — `index.ts` + `interceptors/{auth,error,types}.ts` | один `$api`: токен, 401, ошибки |
| Обёртка запросов | `app/composables/useExecutor.ts`, `useLoading.ts` | лоадер, тост, обработка ошибки одинаково везде |
| Типы API | `app/types/api.ts` | `ApiError`, `ListRep`, DTO в `snake_case` |
| Доступ к страницам | `app/middleware/auth.global.ts` | вход через `@mechta-dev/auth-js`, проверка роли |
| Настройки стенда | `app/plugins/00.app-config.client.ts` | только если фронт раздаёт Go через `/config.js` |

Правила поверх стандартной структуры:
- Страница тонкая: разметка + вызов composable. Компонент не импортирует репозиторий — только
  composable сущности (`useItems.ts`).
- Общее состояние между страницами — `useState('<entity>.<field>')` внутри composable, без Pinia.
- Компоненты — `PascalCase` с префиксом сущности: `ItemCard.vue`, `ItemForm.vue`.
- Автоимпорт Nuxt — только `composables/`, `utils/`, `components/`. Репозитории и типы
  импортировать явно: `~/repositories/item.repository`, `import type { Item } from '~/types/api'`.
- Рост (>7 сущностей или параллельная работа): `repositories/x` → `entities/x/api/`,
  `composables/useX` → `entities/x/model/x.service.ts` (+ `x.store.ts`, если состояние общее),
  компоненты → `entities/x/ui/`, сценарии → `features/`. Плагин fetch не меняется.

### Большой (FSD)
```
app/
  pages/  layouts/  middleware/  plugins/fetch/
  widgets/<area>/<Widget>/      крупные блоки страницы из features + entities
  features/<area>/<feature>/    действие пользователя: ui/ + model/
  entities/<entity>/
    api/<entity>.repository.ts  все URL сущности
    model/<entity>.dto.ts       типы ответа
    model/<entity>.store.ts     Pinia setup-стор: только состояние сущности
    model/<entity>.service.ts   запросы: чтение — useLazyAsyncData, изменение — useExecutor
    ui/                         компоненты сущности
    index.ts                    публичный API сущности
  shared/                       api/base.repository.ts, api/useExecutor.ts, store/ (глобальные сторы),
                                lib/composables/useLoading.ts, model/, ui/, lib/, types/
```
- **Импорты только вниз**: `pages → widgets → features → entities → shared`.
- Снаружи сущности — только из `~/entities/<x>` (index.ts); entity не импортирует другую entity напрямую.
- **Состояние — Pinia setup-сторы** (`@pinia/nuxt`), как в mechta-site:
  - стор сущности — `entities/<x>/model/<x>.store.ts`, фичи — `features/…/model/<x>.store.ts`,
    общее для приложения (корзина, профиль, приложение) — `shared/store/<x>.store.ts`;
  - `defineStore(STORE_ID, () => { … })` — setup-стиль, `const STORE_ID = '<x>'` в начале файла;
  - **стор хранит состояние, запросов в нём нет**: сервис сущности зовёт репозиторий
    (`useLazyAsyncData` / `useExecutor`) и пишет результат в стор; компонент берёт поля через
    `storeToRefs(useXStore())`;
  - **в состоянии нет функций** (колбэков в `ref`): при SSR `devalue` их не сериализует — в
    mechta-site один такой `ref` уронил пререндер 430 маршрутов;
  - состояние одного запроса или компонента в стор не выносить — локальный `ref`.
- Несколько API (основной, SEO, бандлы) — по инстансу в `plugins/fetch/index.ts`
  (`provide: { api, apiSeo, apiBundle }`) и по базовому классу репозитория на каждый.
- SSR: на сервере `baseURL` может быть внутренним (`serverApiBase`), куки — `useRequestHeaders(['cookie'])`;
  **не держать кэш в модульной переменной** без привязки к запросу (данные уйдут другому
  пользователю — привязывать к `nuxtApp` через `WeakMap`); данные первого рендера — `useAsyncData`
  через сервис сущности.

---

## Запросы к API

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
- Старые проекты со слоем `useApi()` (админка OTA) продолжают через него; два слоя не смешивать.

### GET-запросы: `useLazyAsyncData`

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
  ниже). Composable без ожидания (`useItems`) может отдавать свой объект. В `<script setup>` контекст Nuxt
  после `await` восстанавливается, в обычной функции — нет.
- Кэш: по умолчанию данные берутся из payload только при SSR/prerender (как в mechta-site — повторный
  заход без запроса). В SPA (`ssr: false`) повторный заход на страницу запрашивает заново. После
  изменения — `refresh()`.

```ts
// app/composables/useItem.ts — без await, результат как есть
export function useItem(id: MaybeRefOrGetter<string>) {
  return useAsyncData(
    () => `item-${toValue(id)}`,
    () => itemRepository.get(toValue(id)),
  )
}

// app/pages/item/[id].vue — await в setup: данные нужны до рендера (404, заголовок)
const route = useRoute()
const { data: item, error } = await useItem(() => route.params.id as string)
if (error.value?.statusCode === 404)
  throw createError({ statusCode: 404 })
useSeoMeta({ title: () => item.value?.name })
```

```ts
// app/repositories/item.repository.ts
export class ItemRepository extends BaseRepository {
  constructor() { super('item') }
  async list(params: ListParams) {
    return await this.$fetch<ListRep<Item>>(`/${this.resource}`, { method: 'GET', query: params })
  }
  async get(id: string) {
    return await this.$fetch<Item>(`/${this.resource}/${id}`, { method: 'GET' })
  }
  async remove(id: string) {
    return await this.$fetch<void>(`/${this.resource}/${id}`, { method: 'DELETE' })
  }
}
export const itemRepository = new ItemRepository()

// app/composables/useItems.ts
export function useItems() {
  const route = useRoute()
  const page = computed(() => Number(route.query.page ?? 0))
  // фильтр общий для всех, кто вызвал useItems, — в useState, не в локальном ref
  const search = useState('items.search', () => '')

  // чтение: ключ из всех параметров — смена page или search сама перезапрашивает список
  const { data: items, status, error, refresh } = useLazyAsyncData(
    () => `items-${page.value}-${search.value}`,
    () => itemRepository.list({ page: page.value, page_size: 50, search: search.value }),
    {
      default: () => [] as Item[],
      transform: rep => rep.results,
    },
  )

  // изменение: через useExecutor, затем обновить список
  const removing = useLoading('items.remove')
  async function remove(id: string) {
    await useExecutor({
      request: () => itemRepository.remove(id),
      loadingState: removing,
      showError: true,
      onResult: () => refresh(),
    }).catch(() => {})
  }

  return { items, search, isLoading: computed(() => status.value === 'pending'), error, remove }
}
```
Образец рабочего кода (плагин fetch, перехватчики, репозитории, `useExecutor`, `useLoading`) —
`superapp-shell/apps/shell`.

### Пример: `app/plugins/fetch/`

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

/** SDK входа проекта (`@mechta-dev/auth-js`), его плагин кладёт в `$auth`. */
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

---

## Конфигурация: один билд на все стенды

- `runtimeConfig.public` — только явные публичные ключи (`apiBase`, `oidcIssuer`, `oidcClientId`,
  `oidcScope`); значения сборки — из `NUXT_PUBLIC_*` (`.env.example` в репе).
- Если фронт раздаёт Go-сервис: он на старте отдаёт `/config.js` (`window.__APP_CONFIG__`), плагин
  `00.app-config.client.ts` (`enforce: 'pre'`) кладёт непустые значения поверх `runtimeConfig`.
  `config.js` подключается в `app.head.script` до бандла; `public/config.js` — пустой плейсхолдер
  для `pnpm dev`. **Новый ключ — в трёх местах**: `runtimeConfig.public` в `nuxt.config.ts`,
  `webConfigJs()` и `config.go` на бэке.
- **Секретов во фронте нет**: всё из `runtimeConfig.public` видит пользователь.
- `apiBase` по умолчанию `/api` (same-origin, без CORS); в dev — `nitro.devProxy['/api']` на бэк.

---

## Сборка и доставка

- **Минификация** — Vite сам (esbuild), terser и плагины не добавлять. Tailwind 4 оставляет только
  использованные классы. Клиентские sourcemaps в прод не класть: `sourcemap: { client: false }`
  (или `'hidden'` с загрузкой в Sentry отдельно).
- **Чанки не склеивать в один**: entry + vendor + чанк на страницу, имена с хешем — после деплоя
  перекачиваются только изменённые, vendor остаётся в кэше. Тяжёлое (редакторы, графики) —
  динамический импорт / `Lazy`-компоненты. Один файл — только для встраиваемого виджета
  (`vite build --lib`). `manualChunks` — только если vendor меняется на каждом деплое без причины.
- Вес — `npx nuxi analyze`; ориентир для админки: entry + vendor ≲ 300 КБ brotli.
- **Сжатие при сборке**: `nitro: { compressPublicAssets: { gzip: true, brotli: true } }` — рядом с
  файлами `.br` и `.gz` (на админке OTA: JS 1.1 МБ → 270 КБ, CSS 200 КБ → 22 КБ). Сервер отдаёт
  их по `Accept-Encoding` с `Vary: Accept-Encoding`. Картинки, шрифты `woff2`, zip, видео повторно
  не сжимать.
- `app:chunkError` (перезагрузка при 404 старого чанка после деплоя) не отключать.

Что сервер должен ставить в `Cache-Control`:

| Ресурс | Cache-Control |
|---|---|
| `/_nuxt/*` с хешем в имени, `/_nuxt/builds/meta/<id>.json` | `public, max-age=31536000, immutable` |
| `/_nuxt/builds/latest.json` | `no-cache` — без хеша, по нему Nuxt узнаёт о новом деплое |
| `index.html`, SPA-фолбэк, прочее из `public/` | `no-cache` (ревалидация, 304) |
| `/config.js` | `no-store` |
| `/api/*` | `no-store` по умолчанию |

immutable — **только** файлам с хешем или версией в имени; весь `/_nuxt/` им метить нельзя.

---

## Стиль

- Только `<script setup lang="ts">`, Composition API; Options API — нет.
- Порядок в `<script setup>`: импорты → `defineProps`/`defineEmits`/`defineModel` → composables →
  `ref` → `computed` → функции → `watch` → хуки жизненного цикла.
- Props и события — только через типы: `defineProps<{ item: Item; readonly?: boolean }>()`,
  `defineEmits<{ save: [item: Item] }>()`; значения по умолчанию — деструктуризацией props;
  v-model — `defineModel()`.
- В шаблоне — не больше одного выражения: условие сложнее — в `computed` с именем (`canEdit`).
  `v-for` — с `:key` по id; `v-if` и `v-for` на одном элементе не совмещать.
- Компонент ≲ 200 строк — больше: выносить подкомпонент или composable.
- `any`, `// @ts-ignore` — нельзя: `unknown` + сужение типов. `as` — только на границе с внешними
  данными. Строковые объединения вместо `enum`: `type Status = 'draft' | 'active'`.
- Булевы — `is`/`has`/`can`; обработчики — `onSave`, событие — `emit('save')`; методы
  репозитория — `list`, `get`, `create`, `update`, `remove`. Composable возвращает объект.
- Цвета — только из темы Nuxt UI (`primary`, `neutral`, `error`), без `#hex` и `text-red-500`;
  сначала компонент Nuxt UI, свой — когда подходящего нет.
- Формат — ESLint проекта (`@antfu/eslint-config`, раздел «Проверка при коммите»): 2 пробела,
  одинарные кавычки, порядок блоков `template → script → style`; `;` — как в проекте
  (mechta-site — с `;`, новые — без).
- Имена: компоненты `PascalCase.vue` с префиксом сущности, composables `useXxx.ts`, утилиты
  `camelCase.ts`, страницы — kebab/`[id]`.
- `ref` — для примитивов и списков, `reactive` — для форм. Каждая асинхронная операция UI
  показывает загрузку и ошибку.
- Логические секции внутри `script` — короткими комментариями (`// create`, `// delete`).
- JSDoc `/** … */` по-русски над экспортами и неочевидными константами.
- Без закомментированного кода и `TODO` без ссылки на задачу.

---

## Новый проект — порядок

1. `pnpm dlx nuxi init`, `ssr: false` (если не нужен SEO), `@nuxt/ui`, `.env.example` с `NUXT_PUBLIC_API_BASE`.
2. Выбрать структуру (маленький/большой) и завести `plugins/fetch/**` (пример выше),
   `repositories/base.repository.ts`, `composables/useExecutor.ts`, `composables/useLoading.ts`,
   `types/api.ts`.
3. Подключить SDK входа: его плагин кладёт `$auth` (`getToken`, `refresh`, `login`), оттуда берёт
   токен `interceptors/auth.ts`.
4. Первая сущность — по образцу `item.repository.ts` + `useItems.ts` (чтение — `useLazyAsyncData`).
5. `nuxt.config.ts`: `compressPublicAssets`, `sourcemap.client: false`.
6. husky + lint-staged + commitlint — раздел «Проверка при коммите».

## Проверка при коммите: husky + lint-staged + commitlint

Как в mechta-site. Два хука: `pre-commit` — ESLint с автоисправлением по изменённым файлам и
`vue-tsc` по всему проекту; `commit-msg` — формат сообщения (Conventional Commits). Ошибка в
любом — коммит не проходит. `--no-verify` — только в аварии, с исправлением следующим коммитом.

```bash
pnpm add -D husky lint-staged eslint @antfu/eslint-config @commitlint/cli @commitlint/config-conventional typescript vue-tsc
pnpm exec husky init
```

```jsonc
// package.json
"scripts": {
  "postinstall": "nuxt prepare",
  "prepare": "husky",
  "lint": "eslint .",
  "type-check": "vue-tsc --noEmit"
}
```

```sh
# .husky/pre-commit
npx lint-staged
```

```sh
# .husky/commit-msg
npx --no-install commitlint --edit "$1"
```

```js
// lint-staged.config.mjs
export default {
  '*.{vue,ts,js,json,yml,yaml,md}': ['eslint --fix'],
  // функция, а не строка: vue-tsc запускается один раз на весь проект, без списка файлов
  '*.{vue,ts}': () => 'vue-tsc --noEmit',
}
```

```js
// commitlint.config.js
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'header-max-length': [2, 'always', 150],
    'body-max-line-length': [0, 'always'],
    'footer-max-line-length': [0, 'always'],
  },
}
```

```js
// eslint.config.js
import antfu from '@antfu/eslint-config'

export default antfu(
  {
    vue: {
      overrides: {
        'vue/block-order': ['error', { order: ['template', 'script', 'style'] }],
        'vue/max-attributes-per-line': ['error', { singleline: 2 }],
        'vue/define-macros-order': ['error', { order: ['defineProps', 'defineEmits', 'defineModel'] }],
        'vue/no-v-html': 'error',
      },
    },
    typescript: {
      overrides: {
        'ts/no-explicit-any': 'error',
        'ts/ban-ts-comment': 'error',
      },
    },
    stylistic: {
      indent: 2,
      quotes: 'single',
      semi: false, // mechta-site: true — в существующем проекте его значение
      overrides: { 'style/brace-style': ['error', '1tbs', { allowSingleLine: true }] },
    },
    rules: {
      'node/prefer-global/process': 'off',
      'no-console': ['warn', { allow: ['info', 'error', 'warn'] }],
    },
  },
  {
    // URL API — только в репозиториях и клиенте (FSD: 'app/entities/*/api/**', 'app/shared/api/**')
    files: ['app/**/*.{ts,vue}'],
    ignores: ['app/repositories/**', 'app/plugins/fetch/**'],
    rules: {
      'no-restricted-globals': ['error',
        { name: '$fetch', message: 'Запросы — через репозиторий (app/repositories)' },
        { name: 'useFetch', message: 'Запросы — через репозиторий (app/repositories)' },
        { name: 'fetch', message: 'Запросы — через репозиторий (app/repositories)' },
      ],
    },
  },
)
```

- Сообщение коммита — Conventional Commits: `feat: …`, `fix: …`, `refactor: …`, `chore: …`,
  с областью по желанию (`feat(cart): …`); заголовок ≤ 150 символов, одна логическая правка.
- Prettier не нужен: формат держит ESLint (`stylistic`).
- CI повторяет то же: `pnpm lint && pnpm type-check && pnpm build` — хук можно обойти, CI нет.
- Свои проверки добавляются строкой в `lint-staged.config.mjs` (в mechta-site — `dom-check`
  по числу DOM-узлов изменённых компонентов).

---

## Особенности проекта

<!-- Дописать: назначение, API и их адреса, стенды, нестандартные env, кто раздаёт сборку. -->
