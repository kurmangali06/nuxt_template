---
name: service-architecture
description: Архитектура сервисов Mechta (Go + фронт в монорепе) — слои Clean Architecture/DDD, правило зависимостей, композиционный корень app.go, раскладка репозитория, где живёт фронт (apps/ в репе с Go или отдельная репа). Использовать при создании нового сервиса/домена/usecase/сервиса, при вопросах «куда положить код», «можно ли handler'у звать repo», «фронт в монорепу или отдельно», при ревью архитектуры.
---

# Архитектура сервиса (шаблон для всех проектов)

> **Приоритет.** Для проектов Mechta этот скилл и `CLAUDE.md` проекта главнее глобальных скиллов
> rendau/go-service-skill. Где они совпадают (`crud` — CRUD-стек сущности, `golang-service` —
> модули `internal/service`), можно пользоваться ими; `golang-frontend` у нас не применяется.

Детали конкретного проекта — в его `CLAUDE.md`; этот скилл — общий стандарт. При расхождении
прав `CLAUDE.md` проекта.

## Раскладка репозитория (монорепа «superapp-shell»)

```
cmd/main.go                 entrypoint → internal/app.App
internal/app/               композиционный корень: app.go, серверы, миграции, метрики, web-сервер
internal/config/            env-конфиг (единый config.Conf)
internal/handler/grpc/      транспорт: gRPC handlers + dto/ (proto ↔ domain)
internal/handler/http/      транспорт: то, что не ложится на grpc-gateway (multipart, файлы)
internal/usecase/<x>/       валидация + оркестрация; interfaces.go — свои интерфейсы зависимостей
internal/domain/<x>/        model/ (без тегов сериализации), service/, repo/
internal/service/<x>/       интеграции, фоновые процессы; крупный — <x>/{model,service}
internal/errs/              коды ошибок (errs.Err, errs.ErrFull)
api/proto/                  исходные .proto     pkg/proto/  — генерат, руками не править
migrations/                 NNNNNN_<name>.{up,down}.sql (down — DROP ... CASCADE)
apps/<name>/                фронты (Nuxt), собираются отдельно и раздаются Go-сервисом
```

## Правило зависимостей

```
handler → usecase → domain service → repo
             └────→ service ──→ service / domain service
```
- Обратные зависимости запрещены. `repo` вызывает только `domain service`.
- Handler держит `*usecase.Usecase` напрямую; usecase принимает зависимости **через интерфейсы
  из своего `interfaces.go`** (суффикс `I`: `ServiceI`, `StorageI`).
- Usecase не зовёт соседние usecase. Proto-DTO не проникают дальше handler.
- Валидация входа и проверка доступа — в usecase; инварианты сущности — в domain service.

## Композиционный корень `internal/app/app.go`

- Поля `App` — только то, чем управляют после `Init`: серверы, фоновые задачи, pgx pool,
  трассировщик, `ctx/ctxCancel`, `exitCode`. Звенья графа — локальные переменные `Init`.
- Фазы: `Init → PreStartHook → Start → Listen → Stop → WaitJobs → Exit`.
- `Init` сверху вниз: инфраструктура → домены → сервисы → серверы; блоки с меткой
  `// <имя>` в нижнем регистре, изолированные — в `{ ... }`.
- Цепочка блока: `repo := …New()` → `svc := …New(repo)` → `uc := …New(svc)` → `h := …New(uc)`.
- Ошибки сборки — `errCheck(err, msg)` (фатально), один `var err error` на весь `Init`.
- Импорты-конструкторы с алиасом полного пути + `P`: `internal/service/s3/service` → `serviceS3ServiceP`.
- Порядок компонентов одинаков в `Start`, `Stop`, `WaitJobs`.
- Опциональное — по конфигу (`if config.Conf.X != ""`) с фолбэком на no-op через интерфейс.

## Порты и серверы

| Порт | Что |
|---|---|
| `GRPC_PORT` | gRPC |
| `HTTP_PORT` | grpc-gateway (REST, JSON) + доп. HTTP-ручки |
| `WEB_HTTP_PORT` | фронт из `./web` + `/config.js` + прокси `/api/*` → `HTTP_PORT` |
| `3003` | системный: `/healthcheck`, `/docs/*`, `/metrics` |

## API-конвенции
- REST-пути в единственном числе: `/app`, `/app/{id}`. Update — `PUT`. Пагинация с `page=0`.
- Таблицы Postgres в единственном числе (`usr`, `app`); то же — в `TableName` репозитория.
- Ошибки: отказ по делу — `errs.Err`/`errs.ErrFull` (лог info, свой `code` в метрике);
  всё прочее — сбой `service_not_available`. Оборачивать: `fmt.Errorf("svc.List: %w", err)`.

## Фронт: в монорепе или отдельная репа

**По умолчанию — в монорепе**, `apps/<name>/` рядом с Go. Go-сервис раздаёт собранную статику
на `WEB_HTTP_PORT`, проксирует `/api/*` на свой `HTTP_PORT`, отдаёт `/config.js` с рантайм-настройками.

Почему так:
- изменение API (proto + usecase + UI) — один PR, одно ревью, нет рассинхрона версий;
- один образ, один CI (`make && make build-web`), один деплой и откат;
- same-origin: нет CORS, адрес API не вшивается в сборку, один и тот же билд на dev и prod;
- `.env` общий, `make dev` поднимает бэк и фронт вместе.

**Отдельная репа** — только если выполняется хотя бы одно:
- фронт ходит в **несколько** бэкендов и не принадлежит ни одному из них (BFF/портал);
- отдельная команда со своим релизным циклом, деплоить фронт без бэка надо часто;
- публичный сайт с SSR/SEO (нужен Node-рантайм) или деплой на CDN/S3 отдельно от сервиса;
- фронт — библиотека/виджет, который подключают другие проекты (npm-пакет).

Админки, кабинеты и внутренние инструменты сервиса — всегда в монорепе.
Про сборку, чанки, сжатие и кэш — скилл `web-delivery`; про стек фронта — `frontend-stack`.

## Чек-лист нового домена
1. Миграция `up/down` (таблица в ед. числе, `CASCADE` в down).
2. `domain/<x>/model` → `repo` → `service` (+ `interfaces.go`).
3. `usecase/<x>` (+ `interfaces.go`, валидация, доступ, тесты на testify).
4. `.proto` → `make generate-proto` → `handler/grpc/<x>.go` + `dto/`.
5. Связать в `app.go`. Проверка: `make generate-proto → gofmt → go test ./... → go run ./cmd/.`
