---
name: web-delivery
description: Сборка и доставка фронта из Go-сервиса — минификация, разбиение на чанки (один JS-чанк или несколько), сжатие gzip/brotli (предсжатые .gz/.br), HTTP-кэш (immutable для хешированных файлов, no-cache для index.html, no-store для config.js и API), сжатие ответов API и zip-файлов. Использовать при настройке nuxt.config (vite/nitro), правке internal/app/web_http_server.go, вопросах про Cache-Control, ETag, Content-Encoding, размер бандла, «почему у пользователя старая версия».
---

# Доставка фронта: минификация, чанки, сжатие, кэш

> **Приоритет.** Для проектов Mechta этот скилл главнее глобального `golang-frontend`
> (rendau/go-service-skill). Его правила — один JS-чанк без lazy-загрузки, фронт в `web/` на порту
> API, токен в HttpOnly-куке — здесь **не применяются**: у нас Nuxt с чанками по страницам,
> `apps/<name>` на `WEB_HTTP_PORT` и Bearer через `@mechta-dev/auth-js`.

Схема: `nuxt generate` → `.output/public` → в образе `./web` → Go раздаёт на `WEB_HTTP_PORT`
(`internal/app/web_http_server.go`). Отдельного nginx нет — всё ниже делает Go-сервис.

## 1. Минификация

- Vite в production минифицирует JS и CSS сам (esbuild) — **ничего не добавлять** (terser,
  плагины минификации не нужны, медленнее и почти без выигрыша).
- Tailwind 4 оставляет в CSS только использованные классы — не подключать CSS целиком «на всякий».
- Sourcemaps клиента в проде не публиковать: `sourcemap: { client: false }` (или `'hidden'`, если
  карты нужны для Sentry и загружаются туда отдельно, но не лежат в `./web`).
- `console.*`/`debugger` убирать из прод-сборки только осознанно:
  `vite: { esbuild: { drop: process.env.NODE_ENV === 'production' ? ['debugger'] : [] } }`.

## 2. Чанки: один JS или несколько

**Решение по умолчанию — НЕ склеивать в один чанк.** Оставлять разбиение Vite/Nuxt: entry +
vendor + чанк на страницу (lazy-роуты), имена с content-hash.

| | Один чанк | Чанки по роутам (default) |
|---|---|---|
| Первый вход | грузится всё приложение | только entry + текущая страница |
| После деплоя | любая правка → весь бандл заново | перекачиваются только изменённые чанки, vendor остаётся в кэше |
| Запросы | 1 | несколько, но по HTTP/2 параллельно — не проблема |

Один чанк оправдан только для **встраиваемого виджета/скрипта**, который подключают тегом
`<script src>` на чужие страницы (там нужен стабильный один файл). Тогда это отдельная сборка
в режиме библиотеки (`vite build --lib`, `inlineDynamicImports: true`), а не Nuxt-приложение.

Что делать вместо склейки:
- тяжёлое (редакторы, графики, подсветка кода) — динамический импорт / `Lazy`-компоненты;
- проверять вес: `npx nuxi analyze`; ориентир для админки — entry+vendor ≲ 300 КБ brotli;
- `manualChunks` трогать только если vendor-чанк меняется на каждом деплое без причины.

## 3. Сжатие (gzip / brotli)

**Статика — предсжатая на этапе сборки**, не на лету:
```ts
// nuxt.config.ts
nitro: { compressPublicAssets: { gzip: true, brotli: true } }
```
`nuxt generate` кладёт рядом `file.js.gz` и `file.js.br` (мелкие файлы пропускает).
Пример на админке OTA: JS 1.1 МБ → 270 КБ br; CSS 200 КБ → 22 КБ br.

Go отдаёт подходящий вариант по `Accept-Encoding` (br → gzip → исходник). Рабочий код с тестами —
`internal/app/web_http_server.go` в mechta-ota (`serveCompressed`, `acceptsEncoding`, `webCacheControl`):
```go
// serveCompressed отдаёт предсжатый name.br или name.gz, если клиент его принимает. Content-Type —
// по исходному расширению: иначе FileServer определил бы его по сжатым байтам. Vary ставится и
// при отдаче без сжатия — чтобы прокси не отдал закэшированный br клиенту, который его не умеет.
func serveCompressed(w http.ResponseWriter, r *http.Request, root http.FileSystem, fileServer http.Handler, name string) bool {
	w.Header().Add("Vary", "Accept-Encoding")
	if name == "/" {
		name = "/index.html"
	}
	contentType := mime.TypeByExtension(path.Ext(name))
	if contentType == "" {
		return false
	}
	accept := r.Header.Get("Accept-Encoding")
	for _, enc := range webEncodings { // {"br", ".br"}, {"gzip", ".gz"}
		if !acceptsEncoding(accept, enc.token) || !isRegularFile(root, name+enc.ext) {
			continue
		}
		w.Header().Set("Content-Type", contentType)
		w.Header().Set("Content-Encoding", enc.token)
		r = r.Clone(r.Context())
		r.URL.Path = name + enc.ext
		fileServer.ServeHTTP(w, r)
		return true
	}
	return false
}

// acceptsEncoding — есть ли token в Accept-Encoding без q=0 («br;q=0» значит «br нельзя»).
func acceptsEncoding(header, token string) bool {
	for _, part := range strings.Split(header, ",") {
		coding, params, _ := strings.Cut(part, ";")
		if !strings.EqualFold(strings.TrimSpace(coding), token) {
			continue
		}
		q, ok := strings.CutPrefix(strings.ReplaceAll(params, " ", ""), "q=")
		return !ok || strings.Trim(q, "0.") != ""
	}
	return false
}
```
`strings.Contains(accept, "br")` не годится: пропускает `br;q=0` и ловит чужие токены.
SPA-фолбэк (`/` и несуществующие пути) тоже получает `index.html.br`.

Нюансы: Range-запросы к сжатому файлу — по сжатым байтам (для статики приемлемо); `.gz/.br`
запрошенные напрямую по URL не должны ломать отдачу — достаточно, что их отдаёт тот же FileServer.

**API (grpc-gateway JSON)** — сжимать на лету gzip-middleware только ответы `application/json`
больше ~1 КБ. **Не сжимать повторно** уже сжатое: zip-бандлы, картинки, `.br/.gz`, видео —
это трата CPU с нулевым выигрышем. Файлы скачивания (zip OTA-бандлов) отдавать как есть, с
`Content-Length`, `Content-Type: application/zip`, поддержкой Range (`http.ServeContent`).

## 4. Кэш (Cache-Control)

| Ресурс | Заголовок | Почему |
|---|---|---|
| `/_nuxt/*.js`, `*.css`, шрифты с хешем в имени | `public, max-age=31536000, immutable` | имя меняется при изменении содержимого |
| `/_nuxt/builds/latest.json` | `no-cache` | **без хеша**: по нему Nuxt узнаёт о новом деплое |
| `/_nuxt/builds/meta/<id>.json` | `public, max-age=31536000, immutable` | id сборки в имени |
| `index.html`, `200.html`, SPA-фолбэк | `no-cache` | всегда ревалидировать — иначе пользователь застрянет на старом билде |
| `/config.js` | `no-store` | генерируется сервисом из env, меняется с деплоем |
| `favicon`, прочее из `public/` без хеша | `no-cache` (ревалидация по ETag/Last-Modified) | |
| API `/api/*` | `no-store` по умолчанию; кэш — только явно для публичных справочников | персональные данные, Bearer |
| zip-бандлы по неизменяемому ключу/версии | `public, max-age=31536000, immutable` | содержимое версии не меняется |

- `no-cache` ≠ «не кэшировать»: браузер хранит, но ревалидирует (`304 Not Modified`).
  `http.FileServer` сам ставит `Last-Modified` и отвечает 304 — ETag не обязателен.
- Правило в коде: immutable — **только** для файлов, у которых хеш/версия в имени. Префикс
  `/_nuxt/` целиком помечать immutable нельзя из-за `builds/latest.json`.
- После деплоя ничего чистить не нужно: новый `index.html` ссылается на новые хеши.
- Старые чанки исчезают из образа сразу; у пользователя с открытой вкладкой lazy-импорт старого
  чанка даст 404 — Nuxt ловит это (`app:chunkError`) и перезагружает страницу. Не отключать.

## 5. Прочие заголовки
- `X-Content-Type-Options: nosniff` — на всё (уже в `withHeaders`).
- Листинга каталогов нет: несуществующий путь и каталог → `index.html` (SPA-фолбэк).
- Таймауты сервера: `ReadHeaderTimeout` обязателен.

## Проверка
```bash
make build-web && ls apps/<name>/.output/public/_nuxt/*.br | head
curl -sI -H 'Accept-Encoding: br' http://localhost:$WEB_HTTP_PORT/_nuxt/<file>.js   # Content-Encoding: br, immutable
curl -sI http://localhost:$WEB_HTTP_PORT/                                         # no-cache
curl -sI http://localhost:$WEB_HTTP_PORT/_nuxt/builds/latest.json                  # no-cache
curl -sI http://localhost:$WEB_HTTP_PORT/config.js                                 # no-store
```
Тест на хендлер — `httptest` + testify: для каждого ряда таблицы выше проверить `Cache-Control`,
`Content-Encoding` и `Vary`.
