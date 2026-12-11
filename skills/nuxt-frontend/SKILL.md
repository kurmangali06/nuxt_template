---
name: nuxt-frontend
description: Чистый фронтенд Mechta на Nuxt 4 (отдельная репа или apps/ в монорепе) — выбор структуры по размеру проекта (маленький — стандартные папки Nuxt + repositories + plugins/fetch, как superapp-shell; большой — FSD, как mechta-site), обёртка fetch ($api, перехватчики auth/error), слой репозиториев, useExecutor/useLoading. Использовать при создании нового фронт-проекта, добавлении запросов к API, репозиториев, плагина fetch, при вопросе «какую структуру папок взять».
---

# Фронтенд на Nuxt: структура по размеру проекта + fetch + репозитории

Образцы в организации: маленький — `superapp-shell/apps/shell`, большой — `mechta-site`.
Готовый код для копирования — `templates/` рядом с этим файлом.

## 1. Сначала выбрать вариант

| Признак | Маленький → [small.md](small.md) | Большой → [large.md](large.md) |
|---|---|---|
| Что это | админка, кабинет, внутренний инструмент, мини-приложение | сайт/магазин, продукт с многими разделами |
| Сущностей API | до ~5–7 | больше, растёт |
| Страниц | до ~20 | десятки |
| Команда | 1–2 человека | несколько, параллельно в разных разделах |
| Рендер | SPA (`ssr: false`) | часто SSR/SEO |
| Структура | стандартные папки Nuxt + `repositories/` | FSD: `shared / entities / features / widgets / pages` |

Не уверен — **маленький**. Переход на большой механический (раздел «Рост» в small.md); обратно — нет.
Не выдумывать промежуточных структур и не тащить FSD в админку на 5 страниц.

## 2. Общее для обоих вариантов (обязательно)

**Цепочка запроса:**
```
компонент/страница → composable (useXxx) → useExecutor → repository → $api (plugins/fetch) → API
```
- **Адреса API — только в репозиториях.** В компонентах, страницах, composables нет `$fetch`,
  `useFetch` с URL, `fetch`.
- **`$api` создаётся один раз** в `app/plugins/fetch/index.ts` через `$fetch.create`: `baseURL` из
  `runtimeConfig.public.apiBase`, `Accept: application/json`, таймаут 30 с, перехватчики
  в `plugins/fetch/interceptors/` (`auth.ts`, `error.ts`, `types.ts`).
- ofetch **заменяет** хуки, а не складывает → один `onResponseError`, внутри по очереди
  `errorInterceptor` и `authErrorInterceptor`.
- **Репозиторий** — класс от `BaseRepository` (`resource` в конструкторе, `$fetch` → `useNuxtApp().$api`),
  экспортируется синглтоном: `export const itemRepository = new ItemRepository()`.
  Методы `async`, с типом ответа: `this.$fetch<Item>(...)`. Без состояния, без UI, без тостов.
- **useExecutor** — лоадер (useLoading), `onResult`/`onError`/`onComplete`, тост при `showError`,
  ошибку **пробрасывает**. `useLoading(key?)` — счётчик; с `key` общий через `useState`.
- Ошибка запроса — `FetchError` ofetch (`statusCode`, `data`), тип `ApiError` в `types/api.ts`;
  текст для человека — `apiErrorMessage(err)`. Без `response` — нет сети/таймаут.
- В dev перехватчик ошибок пишет в консоль; в проде — нет (в теле могут быть личные данные).
- Секреты во фронт не попадают: всё из `runtimeConfig.public` видит пользователь.

**Хуки ofetch и контекст Nuxt.** `useNuxtApp()` внутри перехватчика после `await` недоступен —
`nuxtApp` захватывать в плагине и передавать в перехватчики (так в шаблоне); тосты после `await` —
через `nuxtApp.runWithContext`.

## 3. Стек
Nuxt 4 · Vue 3 `<script setup lang="ts">` · TypeScript strict (`nuxt typecheck`) · Nuxt UI 4 +
Tailwind 4 · pnpm (`packageManager`, lockfile в репе) · иконки lucide в бандле. Не тянуть Pinia
(хватает `useState`/composables) и axios (есть ofetch). Стиль — по линтеру проекта; в новом —
как superapp-shell: без `;`, одинарные кавычки, 2 пробела.

## 4. Новый проект — порядок
1. `pnpm dlx nuxi init`, `ssr: false` (если не нужен SEO), `@nuxt/ui`, `.env.example` с `NUXT_PUBLIC_API_BASE`.
2. Скопировать из `templates/`: `plugins/fetch/**`, `repositories/base.repository.ts`,
   `composables/useExecutor.ts`, `composables/useLoading.ts`, `types/api.ts` — в `app/` (маленький)
   или по местам из large.md (большой).
3. Источник токена — в `plugins/fetch/interceptors/auth.ts` (`accessToken`, `onSessionOver`).
4. Первая сущность по образцу `templates/repositories/item.repository.ts` + `composables/useItems.ts`.
5. Сборка/кэш/сжатие — скилл `web-delivery`.
