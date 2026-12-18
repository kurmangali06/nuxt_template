---
name: nuxt-frontend
description: >
  Фронт на Nuxt 4 (SPA, Nuxt UI 4, TypeScript) по шаблону kurmangali06/nuxt_template — всё в одном
  файле: запросы к API (репозитории, $api с перехватчиками auth/error и одним повтором после 401,
  GET через useLazyAsyncData — ключ, watch, await только в setup; изменения через useExecutor,
  ошибки ApiError), сборка и доставка (чанки, sourcemaps, gzip/brotli, Cache-Control, chunkError),
  проверка при коммите (husky, lint-staged, commitlint, ESLint @antfu, nuxt typecheck), новый
  проект из cookiecutter-шаблона и перевод старого на стандарт.
  Используй этот скилл ВСЕГДА когда задача касается: запроса к API, репозитория, composable с
  данными, загрузки/создания/удаления через API, плагина fetch, токена и 401, ошибок API,
  useAsyncData/useLazyAsyncData/useFetch/$fetch; nuxt.config (vite/nitro/sourcemap), размера
  бандла, сжатия, кэша статики, «старой версии после деплоя»; husky, lint-staged, commitlint,
  eslint.config, формата кода, проверки типов, сообщения коммита; нового фронта, админки,
  кабинета, генерации из шаблона, миграции фронта на стандарт.
  Триггеры: repository, репозиторий, $api, $fetch, useFetch, useAsyncData, useLazyAsyncData,
  useExecutor, useLoading, 401, FetchError, пагинация, build, bundle, chunk, sourcemap,
  compressPublicAssets, brotli, Cache-Control, immutable, husky, lint-staged, commitlint, eslint,
  antfu, type-check, conventional commits, новый проект, cookiecutter, nuxt_template.
---

# Фронт на Nuxt 4 — справочник по задачам

Правила, которые действуют всегда, — в `AGENTS.md` проекта. Здесь — подробности под задачу,
разделы по порядку:

1. «Запросы к API» — цепочка, `useLazyAsyncData`, `useExecutor`, примеры кода, плагин fetch.
2. «Сборка и доставка» — чанки, сжатие, Cache-Control.
3. «Проверка при коммите» — husky, lint-staged, commitlint, ESLint.
4. «Новый фронт-проект» — где держать фронт, генерация из шаблона, перевод старого.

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
- Старые проекты со своим слоем запросов (например, `useApi()`) продолжают через него; два слоя не
  смешивать.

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
- Кэш: по умолчанию данные берутся из payload только при SSR/prerender (тогда повторный
  заход — без запроса). В SPA (`ssr: false`) повторный заход на страницу запрашивает заново. После
  изменения — `refresh()`.

Примеры кода — ниже: репозиторий и composables, затем `app/plugins/fetch/`.

---

### Примеры: репозиторий и composables

#### Список: репозиторий + `useItems`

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

#### Карточка: `useItem` + `await` в странице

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

---

### `app/plugins/fetch/` — клиент API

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
  файлами `.br` и `.gz` (JS обычно сжимается в 4 раза, CSS — в 8–9). Сервер отдаёт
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

Сервер, который раздаёт сборку (Go, nginx), отдаёт `name.br`/`name.gz` по `Accept-Encoding`
(br → gzip → исходник, `q=0` учитывается), `Content-Type` — по исходному расширению,
`Vary: Accept-Encoding` — всегда; Cache-Control — по таблице выше. Проверять тестом на каждую строку
таблицы: `Cache-Control`, `Content-Encoding`, `Vary`.

---

## Проверка при коммите: husky + lint-staged + commitlint

Два хука: `pre-commit` — ESLint с автоисправлением по изменённым файлам и
`nuxt typecheck` по всему проекту; `commit-msg` — формат сообщения (Conventional Commits). Ошибка в
любом — коммит не проходит. `--no-verify` — только в аварии, с исправлением следующим коммитом.

```bash
pnpm add -D husky lint-staged eslint @antfu/eslint-config @commitlint/cli @commitlint/config-conventional typescript vue-tsc @types/node
pnpm exec husky init
```

```jsonc
// package.json
"scripts": {
  "postinstall": "nuxt prepare",
  "prepare": "husky",
  "lint": "eslint .",
  "type-check": "nuxt typecheck"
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
  // функция, а не строка: проверка типов один раз на весь проект, без списка файлов
  '*.{vue,ts}': () => 'nuxt typecheck',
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
    ignores: ['public/config.js'],
    vue: {
      overrides: {
        'vue/block-order': [
          'error',
          {
            order: ['template', 'script', 'style'],
          },
        ],
        'vue/max-attributes-per-line': [
          'error',
          { singleline: 2 },
        ],
        'vue/define-macros-order': [
          'error',
          {
            order: ['defineProps', 'defineEmits', 'defineModel'],
          },
        ],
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
      semi: false,
      overrides: {
        'style/brace-style': [
          'error',
          '1tbs',
          { allowSingleLine: true },
        ],
      },
    },
    rules: {
      'node/prefer-global/process': 'off',
      'no-console': [
        'warn',
        {
          allow: ['info', 'error', 'warn'],
        },
      ],
    },
  },
  {
    // URL API — только в репозиториях и клиенте API
    files: ['app/**/*.{ts,vue}'],
    ignores: ['app/repositories/**', 'app/plugins/fetch/**'],
    rules: {
      'no-restricted-globals': [
        'error',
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
- Типы — `nuxt typecheck`, а не `vue-tsc --noEmit`: в Nuxt 4 корневой `tsconfig.json` содержит
  только `references` (`files: []`), и `vue-tsc --noEmit` по нему не проверяет ни одного файла.
- `pnpm.onlyBuiltDependencies` в `package.json` (`esbuild`, `@parcel/watcher`, `vue-demi`) — pnpm 10
  без него не запускает их установочные скрипты.
- CI повторяет то же: `pnpm lint && pnpm type-check && pnpm build` — хук можно обойти, CI нет.
- Свои проверки добавляются строкой в `lint-staged.config.mjs` (например, проверка
  числа DOM-узлов изменённых компонентов).

---

## Новый фронт-проект

### Где держать фронт

**По умолчанию — в монорепе** с бэкендом, `apps/<name>/`: изменение API и UI — один PR, один образ
и деплой, same-origin без CORS, один билд на все стенды. Админки, кабинеты, внутренние
инструменты — всегда так.

**Отдельная репа** — только если: фронт ходит в несколько бэкендов (портал/BFF); у него своя
команда и частые релизы без бэка; публичный сайт с SSR/SEO или деплой на CDN; это npm-библиотека
или виджет.

### Генерация из шаблона

```bash
pipx install cookiecutter                       # или brew install cookiecutter
cd apps                                         # в монорепе; для отдельной репы — куда угодно
cookiecutter gh:kurmangali06/nuxt_template
```

| Вопрос | По умолчанию | Что задаёт |
|---|---|---|
| `project_name` | `Admin` | название: заголовок страницы, `app.config.ts`, `AGENTS.md` |
| `project_slug` | из названия | папка и `name` в `package.json` |
| `description` | `Админка на Nuxt 4` | описание |
| `api_base` | `/api` | адрес API (`runtimeConfig.public.apiBase`) и путь dev-прокси |
| `dev_api_target` | `http://localhost:8080` | куда `pnpm dev` проксирует API |

Что получится: Nuxt 4 SPA + Nuxt UI 4 со стандартной структурой Nuxt и нашими отличиями —
`repositories/`, `plugins/fetch/` (один `$api`, Bearer, 401), `useExecutor`/`useLoading`, вход по
OIDC (`oidc-client-ts`), `/config.js` для стендов, пример сущности `item` (список, карточка),
husky + lint-staged + commitlint + ESLint, `AGENTS.md` с описанием проекта, `.claude/settings.json`
и `.aiignore`.

### Первые шаги

1. `cd <project_slug> && git init` (если не в монорепе) `&& pnpm install` — ставит husky.
2. `cp .env.example .env`: `DEV_API_TARGET` — адрес бэкенда; для входа — `NUXT_PUBLIC_OIDC_*`
   (пустой issuer — вход выключен).
3. `pnpm dev` — открыть `http://localhost:3000`.
4. Первая сущность — по образцу `item` (раздел «Запросы к API»): `types/api.ts` → репозиторий →
   composable → страница. Пример `item` после этого удалить.
5. Заполнить в `AGENTS.md` раздел «Особенности проекта»: назначение, API, стенды, кто раздаёт
   сборку, отступления от стандарта с причиной.
6. Сервер, который раздаёт сборку, — по разделу «Сборка и доставка» (`.br/.gz`, Cache-Control,
   `/config.js`, SPA-фолбэк на `200.html`).
7. Проверить: `pnpm lint && pnpm type-check && pnpm build`, первый коммит — `chore: …`.

### Перевод существующего проекта на стандарт

1. Сгенерировать пустой проект из шаблона рядом и переносить в него по разделам — или в старом
   проекте взять из шаблона `plugins/fetch/`, `repositories/base.repository.ts`, `useExecutor`,
   `useLoading`, `types/api.ts`, конфиги линтера и хуков, `AGENTS.md`.
2. Запросы в обход репозиториев — найти (`$fetch`, `useFetch`, `fetch(` вне `repositories/` и
   `plugins/fetch/`; ESLint из шаблона покажет их сам) и перенести в репозитории по ресурсу.
3. Каждое отступление, продиктованное проектом (несколько бэкендов, свой адрес API, загрузки с
   прогрессом через XHR), записать в «Особенности проекта» с причиной.
4. Проверить на стенде: вход, 401 → обновление токена → повтор, окончательно истёкшая сессия,
   самые долгие операции, WebView (если фронт открывается из мобильного приложения).
