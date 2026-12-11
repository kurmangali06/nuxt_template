# CLAUDE.md

Руководство для Claude Code по работе с проектами Mechta. Go-сервис на Clean Architecture + DDD
(gRPC/grpc-gateway, Postgres/pgx, proto-генерация через Makefile) и фронт на Nuxt 4 в `apps/`.
Файл — общий стандарт: копируется в корень проекта как есть, специфика сервиса дописывается
в конец, в раздел «Особенности проекта».

**Приоритет:** этот файл → скиллы Mechta (`kurmangali06/nuxt_template`, `install.sh`) →
глобальные скиллы rendau/go-service-skill (`crud`, `mobone`, `golang-service`, `golang-samber-lo`)
там, где они не противоречат. Скилл `golang-frontend` в проектах Mechta **не применяется**: у нас
Nuxt с чанками по страницам, фронт в `apps/<name>` на `WEB_HTTP_PORT` и Bearer через
`@mechta-dev/auth-js`, а не один JS-чанк в `web/` и токен в куке.

Общее: код и идентификаторы — на английском; **комментарии, доки, тексты UI — на русском**.
Комментарий объясняет «почему» и контракт, а не пересказывает код.

---

## Структура проекта

### Верхний уровень
- Монорепа как `superapp-shell`: Go-сервис в корне, фронты в `apps/<name>/`.
- `cmd/main.go` — entrypoint, поднимает `internal/app.App`.
- `internal/` — бизнес-логика и инфраструктура (закрытые пакеты).
- `api/proto/` — исходные `.proto` сервиса; `pkg/proto/` — сгенерированный код (**не редактировать**).
- `migrations/` — SQL миграции Postgres.
- `docs/` — swagger JSON и статические доки, выдаются через `/docs/*`.
- `vendor-proto/` — внешние `.proto` зависимости (`make refresh-vendor-proto`).
- `apps/<name>/` — фронт (Nuxt 4 SPA). Собранный (`make build-web`) его отдаёт сам сервис на
  `WEB_HTTP_PORT` вместе с `/config.js` и прокси `/api/*` → `HTTP_PORT`
  (`internal/app/web_http_server.go`).
- `Dockerfile`, `Makefile`, `.env.example`, `.migrate_scripts.example`.

### Внутренние пакеты (`internal/`)
- `internal/app/` — композиционный корень: `app.go`, серверы, миграции, метрики, трассировка, web-сервер.
- `internal/config/` — конфигурация через env (единый `config.Conf`).
- `internal/handler/grpc/` — gRPC handlers; `grpc/dto/` — protobuf ↔ domain (`dto/common.go`:
  `DecodeListParams`, `JsonObjToGrpcStruct`, `GrpcStructToJsonObj`).
- `internal/handler/http/` — то, что не ложится на grpc-gateway (multipart, файлы).
- `internal/usecase/<x>/` — валидация, доступ, оркестрация; `interfaces.go` — свои интерфейсы зависимостей.
- `internal/domain/<x>/` — `model/` (entity), `service/` (инварианты), `repo/` (хранилища);
  `common/` — общие модели и базовый PG-репозиторий.
- `internal/service/<x>/` — фоновые процессы, интеграции, переиспользуемая логика.
  - Маленький сервис — плоский пакет `internal/service/<name>/`.
  - Крупный — как домен: структуры в `<name>/model/` (теги сериализации допустимы — это DTO
    внешних систем), логика в `<name>/service/` (напр. `internal/service/s3/{model,service}`).
- `internal/errs/` — коды ошибок; `internal/constant/` — константы (`Version`, `Commit`, `BuiltAt`
  из ldflags).

---

## Архитектура: слои и зависимости

### Правило зависимостей
```
handler        → usecase
usecase        → domain service
usecase        → service
service        → service
service        → domain service
domain service → repo
```
- Обратные зависимости **запрещены**. К `repo` — только из `domain service`.
- **Handler** работает только с protobuf DTO и держит `*usecase.Usecase` напрямую, без интерфейса
  (тонкий, отдельно не тестируется). В repo и сервисы не ходит.
- **Usecase** — вход от транспорта: валидация параметров и проверка доступа, оркестрация.
  Вход/выход — доменные модели. Зависимости — через интерфейсы из своего `interfaces.go`
  (суффикс `I`: `ServiceI`, `AccessI`). Соседние usecase не зовёт.
- **Domain**: `model/` — **без тегов сериализации** (`json:`, `yaml:`…); `service/` — инварианты,
  использует только repo; `repo/` — доступ к хранилищам (подпапки по типам, моки).
- **Service** (`internal/service/*`) — может звать другие сервисы и доменные сервисы, но не usecase.
- gRPC DTO не протекают дальше handler.

### Хранилища и миграции
- Postgres — все доменные entities. **Таблицы в единственном числе**: `usr`, `app`, `item`;
  то же — в `TableName` репозитория.
- Миграции `migrations/NNNNNN_<name>.{up,down}.sql` (golang-migrate). В `down` во всех `DROP` —
  `CASCADE`, объекты удаляются в порядке, обратном `up`.

### API
- gRPC: `api/proto/<pkg>/*`; HTTP — grpc-gateway + swagger (`docs/api.swagger.json`).
- **REST-пути в единственном числе**: `/item`, `/item/{id}` (не `/items`).
- **Пагинация: `page` с `0`** во всех `list`.
- **Update — `PUT`** (не `PATCH`): `put: "/<entity>/{id}"`.

### Ошибки
- Отказ по делу (не найдено, неверный запрос, неверный код) — `errs.Err` / `errs.ErrFull{Err, Desc,
  Fields}`: лог info, свой `code` в метрике `request_total`. Новый код — `Err("snake_case")` в
  `internal/errs` или пакете домена. Всё прочее — сбой `service_not_available` (лог error).
- Всегда оборачивать с именем вызова: `fmt.Errorf("svc.Create: %w", err)`.
- Проверка — `errors.Is`, `errors.AsType[T]`, `errs.AsErr`. **Никаких `==` и `err.(*T)` на ошибках.**
- Ошибку либо возвращают, либо логируют — не то и другое. `panic` — только в `Init`.

---

## Композиционный корень (`internal/app/app.go`)

Единственная точка композиции: граф `repo → service → usecase → handler` и жизненный цикл.
Бизнес-логики нет.

- **Поля `App`** — только то, чем управляют после `Init`: серверы, фоновые задачи, pgx pool,
  трассировщик, `ctx`/`ctxCancel`, `exitCode`. Звенья графа — локальные переменные `Init`.
- **Импорты** — три группы (stdlib → внешние → свои). Пакеты-конструкторы — с алиасом полного
  пути в camelCase + `P`: `internal/service/mdm` → `serviceMdmP`, `internal/handler/grpc` →
  `handlerGrpcP`, `internal/service/2gis/service` → `service2gisServiceP`.
- **Фазы**: `Init` → `PreStartHook` → `Start` → `Listen` (SIGINT/SIGTERM) → `Stop` → `WaitJobs` → `Exit`.
- **`Init`** сверху вниз: инфраструктура (логгер, трассировка, pgx pool, кэш, миграции) → домены →
  сервисы → серверы. Блок — с меткой `// <имя>` в нижнем регистре; независимые блоки — в `{ ... }`.
  Цепочка: `repo := …New()` → `svc := …New(repo)` → `uc := …New(svc)` → `h := …New(uc)`.
- Ошибки сборки — `errCheck(err, msg)` (лог + `os.Exit(1)`), один `var err error` на весь `Init`.
- Порядок компонентов одинаков в `Start`, `Stop`, `WaitJobs`.
- Конфиг — `config.Conf.*` в месте использования; опциональное — `if config.Conf.X != ""` с
  фолбэком на no-op через общий интерфейс.

---

## Runtime и конфигурация

| Порт | Что |
|---|---|
| `GRPC_PORT` | gRPC |
| `HTTP_PORT` | grpc-gateway (REST, JSON) + доп. HTTP-ручки |
| `WEB_HTTP_PORT` | фронт из `./web` + `/config.js` + прокси `/api/*` → `HTTP_PORT` |
| `3003` | системный: `/healthcheck`, `/docs/*`, `/metrics` |

- На старте: autoload `.env` → логгер/метрики/трейсинг → pgx pool → миграции → серверы.
- Переменные окружения — `internal/config/config.go`, примеры — `.env.example`.
- Метрики (`WITH_METRICS=true`) — `metrics.Registry`, не `promhttp.Handler()`.
  `request_total{protocol, method, status, code}` — лейблы не убирать: по `code` сбои отличаются
  от отказов.
- Трейсинг Jaeger — `WITH_TRACING=true` + `JAEGER_ADDRESS`.
- Интеграция с pulse — **только по просьбе разработчика** (`github.com/rendau/pulse`,
  `docs/service-manifest.md`, сначала раздел «Для агента»).
- `make build` → `cmd/build/svc` (версия, коммит, время — в ldflags). Dockerfile копирует бинарник,
  `docs/`, `migrations/` и `COPY ./apps/<name>/.output/public ./web`.

---

## Go: стиль

- `gofmt` обязателен; `go vet` чистый.
- Конструктор — `New(...)`, возвращает конкретный тип (`*Usecase`, `*Service`, `*Repo`).
- Аббревиатуры как слово: `AppId`, `ApiBase`, `HttpPort`, `OidcClientId`.
- Модели домена: `Main` (чтение), `Edit` (create/update, поля-указатели = «не менять»), `ListReq`
  (фильтры + `ListParams`). `Get(ctx, id, errNE bool) (*model.Main, bool, error)`.
- Логи — `log/slog` со структурными полями, сообщение коротко, в нижнем регистре, без точки.
  Не `fmt.Println`/`log.Printf`.
- `ctx context.Context` — первым параметром у всего, что делает I/O.
- Параллельность — `errgroup`, не `sync.WaitGroup` + каналы. Таймауты HTTP-серверов
  (`ReadHeaderTimeout`) обязательны.
- `samber/lo` — где короче цикла и не хуже читается.
- Тесты — `testify`: `require` для фатальных проверок, `assert` для остального; табличные с
  `t.Run`; usecase — на моках своих интерфейсов; `*_test.go` рядом с кодом.
- Без закомментированного кода и `TODO` без ссылки на задачу.

### Генерация
- `pkg/proto` и `docs/api.swagger.json` — только через Makefile, локальным тулчейном из `bin/`
  (`make proto-tools`: protoc — `PROTOC_VERSION`, плагины — версий из `go.mod`). Глобальные
  protoc/плагины не использовать; версии поднимать всей командой.
- Генерат — в том же коммите, что `.proto`.

---

## Фронт: в монорепе или отдельная репа

**По умолчанию — в монорепе**, `apps/<name>/`: изменение API и UI — один PR, один образ и деплой,
same-origin без CORS, один билд на все стенды. Админки, кабинеты, внутренние инструменты — всегда тут.

**Отдельная репа** — только если: фронт ходит в несколько бэкендов (портал/BFF); у него своя команда
и частые релизы без бэка; публичный сайт с SSR/SEO или деплой на CDN; это npm-библиотека/виджет.

---

## Фронт: стек

| Что | Выбор |
|---|---|
| Фреймворк | **Nuxt 4**, `ssr: false`, `nuxt generate` (SSR — только для публичного сайта) |
| UI | **Nuxt UI 4** + **Tailwind 4**, `ui: { fonts: false }` |
| Иконки | `@iconify-json/lucide`, `icon.clientBundle.scan: true` — в бандле |
| Язык | TypeScript strict, `nuxt typecheck` |
| Пакеты | **pnpm**, версия в `packageManager`, `--frozen-lockfile`, lockfile в репе |
| Auth | `@mechta-dev/auth-js` (OIDC Code + PKCE S256) → `Authorization: Bearer` |
| Node | 24 |

Не добавлять без причины: Pinia (хватает `useState`/composables), axios (есть ofetch), другой
UI-кит, CSS-препроцессоры, moment/lodash.

### Конфигурация: один билд на все окружения
- `runtimeConfig.public` — только явные публичные ключи (`apiBase`, `oidcIssuer`, `oidcClientId`,
  `oidcScope`); значения сборки — из `NUXT_PUBLIC_*`.
- Go на старте собирает `/config.js` (`window.__APP_CONFIG__`) из своих env; плагин
  `00.app-config.client.ts` (`enforce: 'pre'`) кладёт непустые значения поверх. `config.js`
  подключается в `app.head.script` до бандла, `public/config.js` — пустой плейсхолдер для dev.
- **Новый ключ — в трёх местах**: `runtimeConfig.public` в `nuxt.config.ts`, `webConfigJs()` в
  `web_http_server.go`, env в `config.go`.
- Секретов во фронте нет: всё из `runtimeConfig.public` видит пользователь.
- `apiBase` по умолчанию `/api`; в dev — `nitro.devProxy['/api']` на бэк, `make dev` поднимает оба.

---

## Фронт: структура по размеру проекта

| Признак | Маленький | Большой |
|---|---|---|
| Что это | админка, кабинет, мини-приложение | сайт/магазин, много разделов |
| Сущностей / страниц | до ~7 / до ~20 | больше, растёт |
| Образец | `superapp-shell/apps/shell` | `mechta-site` |
| Структура | папки Nuxt + `repositories/` + `plugins/fetch/` | FSD |

Не уверен — **маленький**; переход на большой механический, обратно — нет. Промежуточных структур
не выдумывать, FSD в админку не тащить.

### Маленький
```
app/
  app.vue  app.config.ts  error.vue  assets/css/main.css  layouts/default.vue
  pages/                      тонкие: разметка + вызов composable
  components/                 PascalCase с префиксом сущности: ItemCard.vue, ItemForm.vue
  composables/                useExecutor.ts, useLoading.ts, useItems.ts (по одному на сущность)
  repositories/               base.repository.ts, item.repository.ts (по одному на ресурс)
  plugins/
    00.app-config.client.ts
    fetch/index.ts            $fetch.create → provide('api')
    fetch/interceptors/       auth.ts, error.ts, types.ts
  middleware/auth.global.ts
  types/api.ts                ApiError, ApiErrorBody, ListRep, DTO
  utils/                      чистые функции без Nuxt
```
- Компонент не импортирует репозиторий — только composable. Общее состояние — `useState('<entity>.<field>')`.
- Репозитории импортировать явно (`~/repositories/...`).
- Рост (>7 сущностей или параллельная работа): `repositories/x` → `entities/x/api/`,
  `composables/useX` → `entities/x/model/x.service.ts`, компоненты → `entities/x/ui/`.

### Большой (FSD)
```
app/
  pages/  layouts/  middleware/  plugins/fetch/
  widgets/<area>/<Widget>/      крупные блоки страницы
  features/<area>/<feature>/    действие пользователя: ui/ + model/
  entities/<entity>/            api/<entity>.repository.ts, model/<entity>.dto.ts,
                                model/<entity>.service.ts, ui/, index.ts (публичный API)
  shared/                       api/base.repository.ts, api/useExecutor.ts, lib/, model/, ui/, types/
```
- **Импорты только вниз**: `pages → widgets → features → entities → shared`. Снаружи сущности —
  только из `~/entities/<x>` (index.ts). Entity не импортирует другую entity напрямую.
- Несколько API — по инстансу в `plugins/fetch/index.ts` (`provide: { api, apiSeo, … }`) и по
  базовому классу репозитория на каждый.
- SSR: на сервере не держать кэш в модульной переменной без привязки к запросу (данные уйдут
  другому пользователю); данные первого рендера — `useAsyncData` через сервис сущности.

---

## Фронт: запросы к API

```
компонент/страница → composable (useXxx) → useExecutor → repository → $api (plugins/fetch) → API
```
- **URL API — только в репозиториях.** В компонентах, страницах, composables нет `$fetch`,
  `fetch`, `useFetch` с URL.
- **`$api` — один `$fetch.create`** в `plugins/fetch/index.ts`: `baseURL` из
  `runtimeConfig.public.apiBase`, `Accept: application/json`, таймаут 30 с, `retry: 0`.
- Хуки ofetch **заменяют** друг друга, а не складываются → один `onResponseError`, внутри по
  очереди `errorInterceptor` и `authErrorInterceptor`.
- `nuxtApp` захватывается в плагине и передаётся в перехватчики: `useNuxtApp()` после `await`
  недоступен; тосты после `await` — через `nuxtApp.runWithContext`.
- Авторизация: токен — `$auth.getToken()`; на 401 — одно обновление токена и один повтор, затем вход.
- **Репозиторий** — класс от `BaseRepository` (`resource` в конструкторе), синглтон
  `export const itemRepository = new ItemRepository()`; методы `async`, с типом ответа; без
  состояния, UI и тостов.
- **`useExecutor`** — лоадер, `onResult`/`onError`/`onComplete`, тост при `showError`, ошибку
  пробрасывает. **`useLoading(key?)`** — счётчик; с `key` общий через `useState`.
- Ошибка — `FetchError` ofetch, тип `ApiError` в `types/api.ts`, текст — `apiErrorMessage(err)`.
  Коды ошибок бэка → русский текст в одном месте. В проде тело ошибки в консоль не писать.
- Типы ответов — в `snake_case`, как JSON gateway. Пагинация — `page` с 0, `page_size`.
- Старые проекты со слоем `useApi()` (админка OTA) — продолжают через него; два слоя не смешивать.

```ts
// app/repositories/item.repository.ts
export class ItemRepository extends BaseRepository {
  constructor() { super('item') }
  async list(params: ListParams) {
    return await this.$fetch<ListRep<Item>>(`/${this.resource}`, { method: 'GET', query: params })
  }
}
export const itemRepository = new ItemRepository()

// app/composables/useItems.ts
export function useItems() {
  const items = useState<Item[]>('items.list', () => [])
  const loading = useLoading('items')
  async function load() {
    await useExecutor({
      request: () => itemRepository.list({ page: 0, page_size: 50 }),
      loadingState: loading,
      showError: true,
      onResult: rep => { items.value = rep.results },
    }).catch(() => {})
  }
  return { items, isLoading: loading.isLoading, load }
}
```
Готовые файлы (плагин fetch, перехватчики, репозитории, `useExecutor`, `useLoading`, `types/api.ts`)
— `skills/nuxt-frontend/templates/` шаблона.

---

## Фронт: стиль

- Только `<script setup lang="ts">`, Composition API. `any`, `// @ts-ignore` — нельзя (`unknown` + сужение).
- Формат — по линтеру проекта (mechta-site: с `;`, порядок `template → script`); в новых проектах —
  как superapp-shell: 2 пробела, одинарные кавычки, без `;`, trailing comma, ширина ~120.
- Имена: компоненты `PascalCase.vue`, composables `useXxx.ts`, утилиты `camelCase.ts`, страницы —
  kebab/`[id]`. `ref` — для примитивов и списков, `reactive` — для форм.
- Каждая асинхронная операция UI показывает загрузку и ошибку. Тексты UI — по-русски.
- JSDoc `/** … */` по-русски над экспортами и неочевидными константами.

---

## Доставка фронта: минификация, чанки, сжатие, кэш

Схема: `nuxt generate` → `.output/public` → в образе `./web` → Go раздаёт на `WEB_HTTP_PORT`.
Отдельного nginx нет.

- **Минификация** — Vite сам (esbuild), ничего не добавлять. Клиентские sourcemaps в прод не класть
  (`sourcemap: { client: false }` или `'hidden'` с загрузкой в Sentry отдельно).
- **Чанки не склеивать в один**: entry + vendor + чанк на страницу, имена с хешем — после деплоя
  перекачиваются только изменённые. Тяжёлое — динамический импорт / `Lazy`-компоненты. Один файл —
  только для встраиваемого виджета (`vite build --lib`). Проверка веса — `npx nuxi analyze`
  (админка: entry+vendor ≲ 300 КБ br).
- **Сжатие — при сборке**: `nitro: { compressPublicAssets: { gzip: true, brotli: true } }`.
  Go отдаёт `name.br`/`name.gz` по `Accept-Encoding` (br → gzip → как есть, `q=0` учитывается),
  `Content-Type` — по исходному расширению, `Vary: Accept-Encoding` — всегда. Образец —
  `serveCompressed`/`acceptsEncoding` в `mechta-ota/internal/app/web_http_server.go`.
- API — gzip на лету только для JSON > ~1 КБ. **Не сжимать повторно** zip, картинки, видео, `.br/.gz`.
  Zip-бандлы — `http.ServeContent` (Content-Length, Range).

| Ресурс | Cache-Control |
|---|---|
| `/_nuxt/*` с хешем в имени, `/_nuxt/builds/meta/<id>.json` | `public, max-age=31536000, immutable` |
| `/_nuxt/builds/latest.json` | `no-cache` — без хеша, по нему Nuxt узнаёт о деплое |
| `index.html`, SPA-фолбэк, прочее из `public/` | `no-cache` (304 по Last-Modified) |
| `/config.js` | `no-store` |
| `/api/*` | `no-store` по умолчанию |
| zip по неизменяемой версии | `public, max-age=31536000, immutable` |

- immutable — **только** для файлов с хешем или версией в имени; весь `/_nuxt/` им метить нельзя.
- Несуществующий путь и каталог → `index.html` (листинга нет). `X-Content-Type-Options: nosniff` — на всё.
- `app:chunkError` (перезагрузка при 404 старого чанка) не отключать.
- Тест хендлера — `httptest` + testify: на каждую строку таблицы проверить `Cache-Control`,
  `Content-Encoding`, `Vary`.

---

## Коммиты и проверка изменений

- Коммит — императив, одна логическая правка, язык единый в рамках репы.
- Перед коммитом/PR:
```bash
make generate-proto && gofmt -l . && go vet ./... && go test ./...
cd apps/<name> && pnpm typecheck && pnpm build
```
- Flow: `make generate-proto → gofmt → go test ./... → go run ./cmd/.`

---

## Особенности проекта

<!-- Дописать: назначение сервиса, домены, фронты в apps/, нестандартные порты и env. -->
