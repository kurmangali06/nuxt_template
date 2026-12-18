---
name: nuxt-new-project
description: >
  Создание нового фронт-проекта на Nuxt 4: монорепа apps/<name> или отдельная репа, выбор
  структуры (маленький — стандартная Nuxt + repositories + plugins/fetch, большой — FSD), стартовые
  файлы (плагин fetch, BaseRepository, useExecutor, useLoading, types/api.ts), вход через
  SDK OIDC, рантайм-конфиг /config.js, сжатие и проверки при коммите, AGENTS.md в корень.
  Используй этот скилл ВСЕГДА когда задача: создать новый фронт, админку, кабинет, мини-приложение,
  новый Nuxt-проект или apps/<name>, перенести существующий фронт на этот стандарт.
  Триггеры: новый проект, nuxi init, новая админка, новый кабинет, apps/, шаблон, scaffold,
  перевести на шаблон, миграция фронта.
---

# Новый фронт-проект

1. `pnpm dlx nuxi init`, `ssr: false` (если не нужен SEO), `@nuxt/ui`, `.env.example` с `NUXT_PUBLIC_API_BASE`.
2. Выбрать структуру (маленький/большой) и завести `plugins/fetch/**` (код — скилл `nuxt-api`,
   `references/fetch-plugin.md`),
   `repositories/base.repository.ts`, `composables/useExecutor.ts`, `composables/useLoading.ts`,
   `types/api.ts`.
3. Подключить SDK входа: его плагин кладёт `$auth` (`getToken`, `refresh`, `login`), оттуда берёт
   токен `interceptors/auth.ts`.
4. Первая сущность — по образцу `item.repository.ts` + `useItems.ts` (чтение — `useLazyAsyncData`).
5. `nuxt.config.ts`: `compressPublicAssets`, `sourcemap.client: false`.
6. husky + lint-staged + commitlint — скилл `nuxt-commit-checks`.
7. Скопировать в корень `AGENTS.md`, `CLAUDE.md`, `.claude/settings.json`, `.aiignore` из
   `kurmangali06/nuxt_template` и заполнить в `AGENTS.md` раздел «Особенности проекта».

Связанные скиллы: `nuxt-api` (шаги 2–4), `nuxt-delivery` (шаг 5), `nuxt-commit-checks` (шаг 6).

## Перевод существующего проекта на стандарт

1. Запросы в обход репозиториев — найти (`$fetch`, `useFetch`, `fetch(` вне `repositories/` и
   `plugins/fetch/`) и перенести в репозитории по одному ресурсу.
2. Каждое отступление от стандарта, продиктованное проектом (несколько бэкендов, свой адрес API,
   загрузки с прогрессом), записать в «Особенности проекта» с причиной.
3. Проверить на стенде: вход, 401 → обновление токена → повтор, окончательно истёкшая сессия,
   самые долгие операции, WebView (если фронт открывается из мобильного приложения).
