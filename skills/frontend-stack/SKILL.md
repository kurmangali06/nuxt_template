---
name: frontend-stack
description: Стек фронтенда Mechta — Nuxt 4 SPA (ssr:false), Vue 3, TypeScript, Nuxt UI 4 + Tailwind 4, pnpm, вход через @mechta-dev/auth-js, рантайм-конфиг через /config.js от Go-сервиса. Использовать при создании нового фронта (админки/кабинета) в apps/, добавлении страниц, компонентов, API-клиента, авторизации, env-настроек, при выборе библиотек для фронта.
---

# Стек фронта

> **Приоритет.** Для проектов Mechta этот скилл главнее глобального `golang-frontend`
> (rendau/go-service-skill). Его правила — один JS-чанк без lazy-загрузки, фронт в `web/` на порту
> API, токен в HttpOnly-куке — здесь **не применяются**: у нас Nuxt с чанками по страницам,
> `apps/<name>` на `WEB_HTTP_PORT` и Bearer через `@mechta-dev/auth-js`.

| Что | Выбор | Примечание |
|---|---|---|
| Фреймворк | **Nuxt 4**, `ssr: false`, сборка `nuxt generate` | SPA за авторизацией — SSR не нужен |
| UI | **Nuxt UI 4** + **Tailwind CSS 4** | `ui: { fonts: false }` — шрифты системные, без сети |
| Иконки | `@iconify-json/lucide`, `icon.clientBundle.scan: true` | иконки в бандле, без iconify API |
| Язык | TypeScript strict, `vue-tsc` | `pnpm typecheck` в CI/перед PR |
| Пакеты | **pnpm**, версия в `packageManager`, `--frozen-lockfile` | lockfile в репе |
| Auth | `@mechta-dev/auth-js` (OIDC Code + PKCE S256) | токен → `Authorization: Bearer` |
| Node | 24 (как в CI `github-runner`) | |

Не добавлять без причины: Pinia (хватает composables + `useState`), axios (есть `$fetch`),
UI-кит помимо Nuxt UI, CSS-препроцессоры, moment/lodash (есть `Intl`, нативные методы).
Новая зависимость — только если экономит заметный объём кода; смотреть её вес в бандле.

## Структура `apps/<name>/`

```
nuxt.config.ts
app/
  app.vue  app.config.ts          цвета Nuxt UI
  assets/css/main.css             @import "tailwindcss"; @import "@nuxt/ui"; @theme {...}
  layouts/default.vue             каркас: сайдбар, пользователь, выход
  pages/                          файловый роутинг; auth/callback.vue — OIDC callback
  components/<Entity><Part>.vue   вкладки/блоки сущности
  composables/useApi.ts useAuth.ts useConfirm.ts
  plugins/00.app-config.client.ts   /config.js поверх runtimeConfig (enforce: 'pre')
  plugins/01.auth.client.ts         SDK входа → $auth
  middleware/auth.global.ts       доступ к страницам по роли
  types/api.ts                    типы ответов API
  utils/errors.ts                 ApiError + коды → русский текст
public/config.js                  пустой плейсхолдер для pnpm dev
```

## Конфигурация: один билд на все окружения

- В `runtimeConfig.public` — только явно перечисленные публичные ключи (`apiBase`, `oidcIssuer`,
  `oidcClientId`, `oidcScope`), значения сборки — из `NUXT_PUBLIC_*` корневого `.env`.
- В образе Go-сервис на старте собирает `/config.js` → `window.__APP_CONFIG__` из своих env
  `NUXT_PUBLIC_*`; плагин `00.app-config` кладёт непустые значения поверх. Новый ключ = поле в
  `runtimeConfig.public` + поле в `webConfigJs()` (`internal/app/web_http_server.go`) + env в `config.go`.
- `config.js` подключается в `app.head.script` до бандла и отдаётся с `Cache-Control: no-store`.
- Секретов во фронте нет: всё в `runtimeConfig.public` видно пользователю.

## API

- `apiBase` по умолчанию `/api` — same-origin, Go проксирует `/api/*` на `HTTP_PORT` (без CORS).
- В dev: `nitro.devProxy['/api'] → OTA_BACKEND_URL`; `make dev` поднимает бэк и фронт вместе.
- Клиент — `useApi()`: Bearer из `$auth.getToken()`, `timeout`, `retry: 0`, 401 → повторный вход
  не чаще раза в минуту, ошибки → `ApiError(code, desc, fields)` по телу ответа gateway.
- Пагинация — `list_params.page` с 0, `list_params.page_size`.

## Новый фронт по шаблону — шаги
1. `apps/<name>/` по структуре выше (копировать `nuxt.config.ts`, плагины, `useApi`, `errors.ts`).
2. Go: `WEB_HTTP_PORT`, `web_http_server.go` (статика + `/config.js` + `/api` прокси), в Dockerfile
   `COPY ./apps/<name>/.output/public ./web`.
3. Makefile: `build-web`, `dev-front`, `dev`. CI: `build: "make … && make build-web"`, `node: "24"`.
4. Сборка/сжатие/кэш — по скиллу `web-delivery`.

Структура папок, плагин fetch, репозитории и useExecutor — скилл `nuxt-frontend`
(для админки сервиса — маленький вариант).

Фронт в отдельной репе — только в случаях из скилла `service-architecture` (раздел «Фронт:
в монорепе или отдельная репа»).
