---
name: nuxt-delivery
description: >
  Сборка и доставка фронта на Nuxt 4: минификация, разбиение на чанки (не склеивать в один,
  один файл — только виджет), sourcemaps в проде, вес бандла (nuxi analyze), сжатие gzip/brotli при
  сборке (nitro.compressPublicAssets) и отдача .br/.gz сервером, Cache-Control (immutable только
  для файлов с хешем, no-cache для index.html и /_nuxt/builds/latest.json, no-store для /config.js
  и /api), app:chunkError после деплоя.
  Используй этот скилл ВСЕГДА когда задача касается: nuxt.config (vite/nitro/sourcemap), размера
  бандла, чанков, lazy-компонентов, сжатия, кэша статики, «у пользователя старая версия после
  деплоя», раздачи сборки из Go-сервиса или nginx.
  Триггеры: build, bundle, chunk, manualChunks, sourcemap, compressPublicAssets, brotli, gzip,
  Cache-Control, immutable, no-cache, latest.json, nuxi analyze, chunkError.
---

# Сборка и доставка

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
