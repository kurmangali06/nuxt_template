# AGENTS.md

Руководство для ИИ-агентов (Claude Code, Codex, Cursor, GitHub Copilot и др.) и для людей по
проекту **{{ cookiecutter.project_name }}** — фронт на Nuxt 4 (SPA) + Nuxt UI 4 + TypeScript,
созданный из шаблона `kurmangali06/nuxt_template`. `CLAUDE.md` — одна строка `@AGENTS.md`
(Claude Code читает только его); правила пишутся только сюда. Специфика проекта — в разделе
«Особенности проекта» в конце.

Здесь — устройство проекта и правила, которые действуют всегда. Подробности под конкретную
задачу — в скиллах (раздел «Скиллы»).

Код и идентификаторы — на английском; **комментарии, доки, тексты UI — на русском**.
Комментарий объясняет «почему» и контракт, а не пересказывает код.

---

## Структура проекта

### Верхний уровень
- `nuxt.config.ts` — SPA (`ssr: false`), Nuxt UI, `runtimeConfig.public`, `/config.js` в `head`,
  сжатие `.br/.gz` при сборке, прокси `{{ cookiecutter.api_base }}` в dev.
- `app/` — приложение (структура ниже).
- `public/config.js` — плейсхолдер настроек стенда для `pnpm dev`; на сервере этот файл отдаёт бэкенд.
- `.env.example` — переменные сборки и dev (`NUXT_PUBLIC_*`, `DEV_API_TARGET`).
- `eslint.config.js`, `lint-staged.config.mjs`, `commitlint.config.js`, `.husky/` — проверка при коммите.
- `AGENTS.md`, `CLAUDE.md` — правила для агентов; `.claude/settings.json` — запрет читать `.env*` и
  ключи; `.aiignore` — что агенту не индексировать.
- `.output/public` — результат `pnpm build` (не коммитится).

### `app/` — стандартная структура Nuxt 4 + наши отличия
Папки и соглашения Nuxt 4 как есть (файловый роутинг, автоимпорт, порядок плагинов по префиксу) —
[документация](https://nuxt.com/docs/guide/directory-structure). Своих папок и слоёв поверх не
придумывать.

```
app/
  app.vue  app.config.ts (title, цвета темы)  error.vue  assets/css/main.css
  layouts/default.vue                шапка, выход
  pages/
    index.vue                        список (пример: useItems)
    item/[id].vue                    карточка (пример: await useItem в setup, 404)
    auth/callback.vue                возврат с сервера входа
  components/                        PascalCase с префиксом сущности: ItemCard.vue
  composables/
    useExecutor.ts  useLoading.ts    изменения через API: лоадер, тост, ошибка; apiErrorMessage()
    useItems.ts  useItem.ts          composable сущности (пример — заменить на свои)
  repositories/
    base.repository.ts               BaseRepository: $fetch → useNuxtApp().$api
    item.repository.ts               все адреса ресурса item (пример)
  plugins/
    00.app-config.client.ts          /config.js поверх runtimeConfig.public (enforce: 'pre')
    01.auth.client.ts                $auth: вход по OIDC (oidc-client-ts, Code + PKCE)
    fetch/index.ts                   $api: один $fetch.create
    fetch/interceptors/              auth.ts (Bearer, 401), error.ts (лог в dev), types.ts
  middleware/auth.global.ts          все страницы — после входа
  types/api.ts                       ApiError, ApiErrorBody, ListRep, ListParams, DTO
  utils/                             чистые функции без Nuxt
```
- Автоимпорт Nuxt — только `composables/`, `utils/`, `components/`. Репозитории и типы
  импортировать явно: `~/repositories/item.repository`, `import type { Item } from '~/types/api'`.
- Пример `item` (репозиторий, `useItems`, `useItem`, страницы) — образец для своих сущностей;
  когда появилась первая настоящая, пример удалить.

---

## Архитектура: слои и зависимости

```
страница / компонент → composable (useXxx) → repository → $api (plugins/fetch) → API
                        ├─ чтение (GET):       useLazyAsyncData / useAsyncData
                        └─ изменение (POST/PUT/DELETE): useExecutor
```
- **Страница тонкая**: разметка + вызов composable. Компонент не импортирует репозиторий.
- **Composable** — состояние и запросы одной сущности; возвращает объект.
- **Репозиторий** — единственное место с URL API; класс от `BaseRepository`, синглтон
  `export const itemRepository = new ItemRepository()`; методы `async`, с типом ответа, без
  состояния, UI и тостов; имена — `list`, `get`, `create`, `update`, `remove`.
- **`$api`** — единственный HTTP-клиент; токен, 401 и ошибки — только в его перехватчиках.
- Обратные зависимости запрещены: репозиторий не знает про composables и UI, `$api` — про репозитории.
- В компонентах, страницах, composables нет `$fetch`, `fetch`, `useFetch` с URL — это проверяет ESLint.

---

## Запросы к API — главное

- **GET — `useLazyAsyncData`** в composable: свой ключ из всех параметров запроса
  (``() => `items-${page.value}-${search.value}` ``), `watch` — для того, что в ключ не входит;
  без `onMounted` и `immediate: false`. Один ключ — общие `data`/`status` во всех компонентах,
  поэтому общие фильтры — в `useState`, а не в локальном `ref`.
- **`await` — только в `<script setup>` страницы**, не внутри composable: когда данные нужны до
  рендера (404, заголовок) — `useAsyncData`, composable отдаёт его результат как есть (`useItem`).
- **Изменения — `useExecutor`** (`showError: true` — тост) и затем `refresh()` списка.
- Ошибка — `ApiError` (`statusCode`, `data`), текст для человека — `apiErrorMessage(err)`. В проде
  тело ошибки в консоль не писать.
- `$api`: `baseURL` = `runtimeConfig.public.apiBase`; Bearer из `$auth`; на 401 — одно обновление
  токена и один повтор, затем вход. Таймаута по умолчанию нет.
- Ответы в `snake_case`; пагинация — `page` с 0, `page_size`.
- Подробно — скилл `nuxt-api`.

---

## Авторизация

- `plugins/01.auth.client.ts` даёт `$auth` (`enabled`, `isAuthenticated`, `getToken`, `refresh`,
  `login`, `logout`, `handleCallback`) на `oidc-client-ts`: Code + PKCE, токены в `sessionStorage`.
- `middleware/auth.global.ts` уводит на вход со всех страниц, кроме `/auth/callback`;
  `pages/auth/callback.vue` завершает вход и возвращает туда, откуда ушли.
- Пустой `oidcIssuer` — вход выключен: страницы открыты, запросы без токена (локальная разработка).
- Вход через шлюз с куками вместо Bearer: убрать `onRequest` из `plugins/fetch/index.ts`, добавить
  `credentials: 'include'`, плагин `01.auth` заменить проверкой сессии.

---

## Состояние

- Общее между страницами — `useState('<entity>.<field>')` внутри composable. **Pinia не
  подключать**, пока проект маленький; при переходе на FSD — Pinia setup-сторы (раздел «Рост»).
- Состояние одного компонента или запроса — локальный `ref`.

---

## Конфигурация и запуск

| Переменная | Где | Что |
|---|---|---|
| `NUXT_PUBLIC_API_BASE` | сборка, `/config.js` | адрес API, по умолчанию `{{ cookiecutter.api_base }}` (same-origin) |
| `NUXT_PUBLIC_OIDC_ISSUER`, `NUXT_PUBLIC_OIDC_CLIENT_ID`, `NUXT_PUBLIC_OIDC_SCOPE` | сборка, `/config.js` | вход по OIDC |
| `DEV_API_TARGET` | `pnpm dev` | куда проксировать `{{ cookiecutter.api_base }}`, по умолчанию `{{ cookiecutter.dev_api_target }}` |

- **Один билд на все стенды**: сервер отдаёт `/config.js` (`window.__APP_CONFIG__`, `no-store`) из
  своих env, `00.app-config.client.ts` кладёт непустые значения поверх `runtimeConfig.public`.
  Новый ключ — в `runtimeConfig.public` (`nuxt.config.ts`), в `/config.js` на сервере и в `.env.example`.
- **Секретов во фронте нет**: всё из `runtimeConfig.public` видит пользователь.

```bash
pnpm install          # + husky, nuxt prepare
pnpm dev              # http://localhost:3000, /api → DEV_API_TARGET
pnpm build            # nuxt generate → .output/public (+ .br/.gz)
pnpm lint             # ESLint (@antfu/eslint-config)
pnpm type-check       # nuxt typecheck
```

---

## Стек и зависимости

| Что | Выбор |
|---|---|
| Фреймворк | Nuxt 4, `ssr: false`, `nuxt generate` |
| UI | Nuxt UI 4 + Tailwind CSS 4, `ui: { fonts: false }` |
| Иконки | `@iconify-json/lucide`, в бандле (`icon.clientBundle.scan`) |
| Вход | `oidc-client-ts` (OIDC Code + PKCE) |
| Язык | TypeScript strict, `nuxt typecheck` |
| Пакеты | pnpm (`packageManager`), lockfile в репе; Node 24 |

Не добавлять без причины: axios (есть ofetch), другой UI-кит, CSS-препроцессоры, moment (есть
`Intl`); lodash — только `lodash-es` с импортом отдельных функций, где нет нативного аналога.
Новая зависимость — только если экономит заметный объём кода; смотреть её вес в бандле.

---

## Рост проекта: переход на FSD

Признаки: больше ~7 сущностей или ~20 страниц, несколько человек работают параллельно. Переход
механический, плагины не меняются:

```
app/
  pages/  layouts/  middleware/  plugins/
  widgets/<area>/<Widget>/      крупные блоки страницы
  features/<area>/<feature>/    действие пользователя: ui/ + model/
  entities/<entity>/
    api/<entity>.repository.ts  ← repositories/<entity>.repository.ts
    model/<entity>.service.ts   ← composables/use<Entity>.ts
    model/<entity>.store.ts     Pinia setup-стор, если состояние общее
    model/<entity>.dto.ts       типы ответа
    ui/                         компоненты сущности
    index.ts                    публичный API сущности
  shared/                       api/ (base.repository, useExecutor), store/, lib/, ui/, types/
```
- Импорты только вниз: `pages → widgets → features → entities → shared`; снаружи сущности —
  только из `~/entities/<x>`.
- Pinia (`@pinia/nuxt`): `defineStore(STORE_ID, () => { … })`; в сторе только состояние, запросы —
  в сервисе сущности; компонент берёт поля через `storeToRefs`; **в состоянии нет функций**
  (при SSR `devalue` их не сериализует).
- ESLint-запрет `$fetch` переносится на `app/entities/*/api/**` и `app/shared/api/**`.

---

## Стиль

- Только `<script setup lang="ts">`, Composition API; Options API — нет.
- Порядок в `<script setup>`: импорты → `defineProps`/`defineEmits`/`defineModel` → composables →
  `ref` → `computed` → функции → `watch` → хуки жизненного цикла.
- Props и события — только через типы: `defineProps<{ item: Item, readonly?: boolean }>()`,
  `defineEmits<{ save: [item: Item] }>()`; значения по умолчанию — деструктуризацией props;
  v-model — `defineModel()`.
- В шаблоне — не больше одного выражения: условие сложнее — в `computed` с именем (`canEdit`).
  `v-for` — с `:key` по id; `v-if` и `v-for` на одном элементе не совмещать.
- Компонент ≲ 200 строк — больше: выносить подкомпонент или composable.
- `any`, `// @ts-ignore` — нельзя: `unknown` + сужение типов. `as` — только на границе с внешними
  данными. Строковые объединения вместо `enum`: `type Status = 'draft' | 'active'`.
- Булевы — `is`/`has`/`can`; обработчики — `onSave`, событие — `emit('save')`.
- Цвета — только из темы Nuxt UI (`primary`, `neutral`, `error`; `app.config.ts`), без `#hex` и
  `text-red-500`; сначала компонент Nuxt UI, свой — когда подходящего нет.
- Формат — ESLint (`eslint.config.js`): 2 пробела, одинарные кавычки, без `;`, порядок блоков
  `template → script → style`. Не спорить с линтером — `pnpm lint:fix`.
- Имена: компоненты `PascalCase.vue`, composables `useXxx.ts`, утилиты `camelCase.ts`, страницы —
  kebab/`[id]`.
- `ref` — для примитивов и списков, `reactive` — для форм. Каждая асинхронная операция UI
  показывает загрузку и ошибку.
- Логические секции внутри `script` — короткими комментариями (`// list`, `// remove`).
- JSDoc `/** … */` по-русски над экспортами и неочевидными константами.
- Без закомментированного кода и `TODO` без ссылки на задачу.

---

## Сборка и доставка — главное

`pnpm build` → `.output/public`: чанк на страницу + vendor с хешем в имени, рядом `.br`/`.gz`,
клиентских sourcemaps нет. Сервер, который раздаёт сборку: `.br`/`.gz` по `Accept-Encoding` с
`Vary: Accept-Encoding`; immutable — только файлам с хешем, `index.html` и
`/_nuxt/builds/latest.json` — `no-cache`, `/config.js` и `/api/*` — `no-store`; несуществующий
путь → `200.html` (SPA). Подробно — скилл `nuxt-delivery`.

---

## Проверка изменений и коммит

```
pnpm lint:fix  →  pnpm type-check  →  pnpm build  →  git commit
```
- `pre-commit` (husky + lint-staged): `eslint --fix` по изменённым файлам и `nuxt typecheck`.
- `commit-msg` (commitlint): Conventional Commits — `feat: …`, `fix: …`, `refactor: …`, `chore: …`,
  заголовок ≤ 150 символов, одна логическая правка. `--no-verify` — только в аварии.
- Настройка и правила линтера — скилл `nuxt-commit-checks`.

---

## Скиллы

| Скилл | Когда |
|---|---|
| [`nuxt-api`](https://github.com/kurmangali06/nuxt_template/tree/main/skills/nuxt-api/SKILL.md) | новый запрос, репозиторий, загрузка данных, 401, ошибки API |
| [`nuxt-delivery`](https://github.com/kurmangali06/nuxt_template/tree/main/skills/nuxt-delivery/SKILL.md) | `nuxt.config`, бандл, сжатие, кэш, «старая версия после деплоя» |
| [`nuxt-commit-checks`](https://github.com/kurmangali06/nuxt_template/tree/main/skills/nuxt-commit-checks/SKILL.md) | husky, ESLint, commitlint, формат кода |
| [`nuxt-new-project`](https://github.com/kurmangali06/nuxt_template/tree/main/skills/nuxt-new-project/SKILL.md) | новый проект из шаблона или перевод старого на стандарт |

Ставятся `install.sh` из `kurmangali06/nuxt_template` (симлинки в `~/.claude/skills`). Агент без
поддержки скиллов читает `SKILL.md` по ссылке перед задачей.

---

## Особенности проекта

<!-- Дописать: назначение, API и их адреса, стенды, кто раздаёт сборку, отступления от стандарта с причиной. -->
