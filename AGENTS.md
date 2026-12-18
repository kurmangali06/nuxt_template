# AGENTS.md

Руководство для ИИ-агентов (Claude Code, Codex, Cursor, GitHub Copilot и др.) и для людей по
фронтенду на Nuxt 4 + Vue 3 + TypeScript. Общий стандарт для всех фронт-проектов — отдельной
репы или `apps/<name>` в монорепе с Go-сервисом. Файл копируется в корень проекта как есть вместе с
`CLAUDE.md` (одна строка `@AGENTS.md` — Claude Code читает только `CLAUDE.md`); специфика проекта —
в разделе «Особенности проекта» в конце этого файла. Правила пишутся только сюда, не в `CLAUDE.md`.

Здесь — архитектура и правила, которые действуют всегда. Подробности под конкретную задачу
(запросы, сборка, линтер, новый проект) — в скиллах, таблица ниже.

Код и идентификаторы — на английском; **комментарии, доки, тексты UI — на русском**.
Комментарий объясняет «почему» и контракт, а не пересказывает код.

---

## Скиллы — читать перед задачей

| Скилл | Когда | Что внутри |
|---|---|---|
| [`nuxt-api`](https://github.com/kurmangali06/nuxt_template/tree/main/skills/nuxt-api/SKILL.md) | запрос к API, репозиторий, загрузка данных, 401, ошибки | цепочка запроса, `useLazyAsyncData`, `useExecutor`, пример плагина fetch и composables |
| [`nuxt-delivery`](https://github.com/kurmangali06/nuxt_template/tree/main/skills/nuxt-delivery/SKILL.md) | `nuxt.config`, бандл, сжатие, кэш, «старая версия после деплоя» | чанки, sourcemaps, gzip/brotli, Cache-Control |
| [`nuxt-commit-checks`](https://github.com/kurmangali06/nuxt_template/tree/main/skills/nuxt-commit-checks/SKILL.md) | husky, ESLint, commitlint, формат кода | готовые конфиги husky, lint-staged, commitlint, ESLint |
| [`nuxt-new-project`](https://github.com/kurmangali06/nuxt_template/tree/main/skills/nuxt-new-project/SKILL.md) | новый фронт или перевод старого на стандарт | порядок шагов, что скопировать |

Скиллы ставятся `install.sh` из `kurmangali06/nuxt_template` (симлинки в `~/.claude/skills`).
Агент без поддержки скиллов читает `SKILL.md` по ссылке из таблицы перед задачей.

---

## Стек

| Что | Выбор |
|---|---|
| Фреймворк | **Nuxt 4**, `ssr: false`, сборка `nuxt generate` (SSR — только публичному сайту с SEO) |
| UI | **Nuxt UI 4** + **Tailwind CSS 4**, `ui: { fonts: false }` — шрифты без сети |
| Иконки | `@iconify-json/lucide`, `icon.clientBundle.scan: true` — в бандле, без iconify API |
| Язык | TypeScript strict, `vue-tsc --noEmit` |
| Пакеты | **pnpm**, версия в `packageManager`, `--frozen-lockfile`, lockfile в репе |
| Auth | SDK входа по OIDC (Code + PKCE S256) → `Authorization: Bearer` |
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
| Структура | стандартная Nuxt 4 + `repositories/` + `plugins/fetch/` | FSD |

Не уверен — **маленький**: переход на большой механический, обратно — нет. Промежуточных структур
не выдумывать, FSD в админку на 5 страниц не тащить.

### Маленький — стандартная структура Nuxt 4

Берётся **дефолтная структура папок Nuxt 4** (`app/` с `pages/`, `components/`, `composables/`,
`layouts/`, `middleware/`, `plugins/`, `utils/`, `assets/`, `public/` — по
[документации Nuxt](https://nuxt.com/docs/guide/directory-structure)) со всеми её соглашениями:
файловый роутинг, автоимпорт, порядок плагинов по префиксу. Своих папок и слоёв поверх не
придумывать. Отличия стандарта — только эти:

| Что добавляем | Где | Зачем |
|---|---|---|
| Репозитории | `app/repositories/` — `base.repository.ts` + `<resource>.repository.ts` | все URL API в одном месте, один файл на ресурс |
| Клиент API | `app/plugins/fetch/` — `index.ts` + `interceptors/{auth,error,types}.ts` | один `$api`: токен, 401, ошибки |
| Обёртка запросов | `app/composables/useExecutor.ts`, `useLoading.ts` | лоадер, тост, обработка ошибки одинаково везде |
| Типы API | `app/types/api.ts` | `ApiError`, `ListRep`, DTO в `snake_case` |
| Доступ к страницам | `app/middleware/auth.global.ts` | вход через SDK OIDC, проверка роли |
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
- **Состояние — Pinia setup-сторы** (`@pinia/nuxt`):
  - стор сущности — `entities/<x>/model/<x>.store.ts`, фичи — `features/…/model/<x>.store.ts`,
    общее для приложения (корзина, профиль, приложение) — `shared/store/<x>.store.ts`;
  - `defineStore(STORE_ID, () => { … })` — setup-стиль, `const STORE_ID = '<x>'` в начале файла;
  - **стор хранит состояние, запросов в нём нет**: сервис сущности зовёт репозиторий
    (`useLazyAsyncData` / `useExecutor`) и пишет результат в стор; компонент берёт поля через
    `storeToRefs(useXStore())`;
  - **в состоянии нет функций** (колбэков в `ref`): при SSR `devalue` их не сериализует, и
    один такой `ref` роняет пререндер всех страниц, где стор используется;
  - состояние одного запроса или компонента в стор не выносить — локальный `ref`.
- Несколько API (основной, SEO, бандлы) — по инстансу в `plugins/fetch/index.ts`
  (`provide: { api, apiSeo, apiBundle }`) и по базовому классу репозитория на каждый.
- SSR: на сервере `baseURL` может быть внутренним (`serverApiBase`), куки — `useRequestHeaders(['cookie'])`;
  **не держать кэш в модульной переменной** без привязки к запросу (данные уйдут другому
  пользователю — привязывать к `nuxtApp` через `WeakMap`); данные первого рендера — `useAsyncData`
  через сервис сущности.

---

## Запросы к API — главное

```
чтение (GET):                компонент → composable → useLazyAsyncData → repository → $api → API
изменение (POST/PUT/DELETE): компонент → composable → useExecutor      → repository → $api → API
```
- **URL API — только в репозиториях** (`BaseRepository`, синглтон на ресурс). В компонентах,
  страницах, composables нет `$fetch`, `fetch`, `useFetch` с URL.
- **`$api` — один `$fetch.create`** в `plugins/fetch/`: Bearer из `$auth`, на 401 — одно обновление
  токена и один повтор, затем вход. Таймаута по умолчанию нет.
- **GET — `useLazyAsyncData`** в composable: свой ключ из всех параметров запроса, `watch` —
  для остального, без `onMounted` и `immediate: false`. **`await` — только в `<script setup>`
  страницы**, не внутри composable. Изменения — `useExecutor` + `refresh()`.
- Ответы в `snake_case`, пагинация с `page` = 0. Старые проекты с `useApi()` — через него, слои не
  смешивать.
- Подробно и с примерами — скилл `nuxt-api`.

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
  (в новых — без).
- Имена: компоненты `PascalCase.vue` с префиксом сущности, composables `useXxx.ts`, утилиты
  `camelCase.ts`, страницы — kebab/`[id]`.
- `ref` — для примитивов и списков, `reactive` — для форм. Каждая асинхронная операция UI
  показывает загрузку и ошибку.
- Логические секции внутри `script` — короткими комментариями (`// create`, `// delete`).
- JSDoc `/** … */` по-русски над экспортами и неочевидными константами.
- Без закомментированного кода и `TODO` без ссылки на задачу.

---

## Сборка — главное

Чанки не склеивать в один; клиентские sourcemaps не в прод; `compressPublicAssets` (gzip+brotli);
immutable — только файлам с хешем, `index.html` и `/_nuxt/builds/latest.json` — `no-cache`,
`/config.js` и `/api/*` — `no-store`. Подробно — скилл `nuxt-delivery`.

---

## Перед коммитом

`pnpm lint && pnpm type-check` (в проекте это делает husky + lint-staged), сообщение — Conventional
Commits (`feat: …`, `fix: …`). Настройка — скилл `nuxt-commit-checks`.

---

## Особенности проекта

<!-- Дописать: назначение, API и их адреса, стенды, нестандартные env, отступления от стандарта с причиной. -->
