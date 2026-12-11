---
name: code-style
description: Обязательные правила стиля кода Mechta для Go и Nuxt/Vue/TypeScript. Использовать при написании и ОБЯЗАТЕЛЬНО при ревью любого кода в internal/ и apps/ — каждое нарушение указывать как замечание.
---

# Стиль кода — обязательные правила

## Go
- MUST: `gofmt -l .` пустой. Импорты — три группы (stdlib / внешние / свои) через пустую строку.
- MUST: каждая возвращаемая чужая ошибка обёрнута: `fmt.Errorf("<вызов>: %w", err)`.
- NEVER: сравнение ошибок `==`, type assertion `err.(*T)` — только `errors.Is`, `errors.AsType`, `errs.AsErr`.
- NEVER: одновременно логировать и возвращать одну ошибку.
- NEVER: `panic` вне `Init`; `log.Fatal` вне `errCheck`.
- MUST: отказ по делу — `errs.Err`/`errs.ErrFull` с кодом `snake_case`; иначе это сбой.
- MUST: `ctx context.Context` первым параметром у всего, что делает I/O.
- NEVER: `sync.WaitGroup` + ручные каналы для пула — только `errgroup`.
- MUST: логирование — `log/slog` со структурными атрибутами; NEVER `fmt.Println`/`log.Printf`.
- MUST: интерфейсы зависимостей с суффиксом `I` объявлены у потребителя.
- MUST: тесты на testify (`require` — фатальные проверки, `assert` — остальные).
- NEVER: закомментированный код, `TODO` без ссылки на задачу.

## TypeScript / Vue
- MUST: `<script setup lang="ts">`; NEVER Options API.
- NEVER: `any`, `// @ts-ignore`; используем `unknown` + сужение.
- NEVER: `$fetch`/`fetch` и URL API в компонентах. Запросы — по цепочке скилла `nuxt-frontend`:
  `компонент → composable → useExecutor → repository → $api`. В проектах со старым слоем
  (`useApi()`, как в админке OTA) — через него, не смешивая два слоя в одном проекте.
- MUST: каждая асинхронная операция UI обрабатывает `loading` и ошибку (через `useExecutor`/`useLoading`).
- MUST: коды ошибок бэка переводятся в русский текст в одном месте проекта; новый код — новая строка там.
- MUST: формат — по линтеру проекта (mechta-site: с `;`, порядок `template → script`); в новых
  проектах — как superapp-shell: 2 пробела, одинарные кавычки, без `;`, trailing comma.
- NEVER: тексты UI на английском; NEVER секреты в `runtimeConfig.public`.

## Перед коммитом (все должны пройти)
```bash
gofmt -l . && go vet ./... && go test ./...
cd apps/<name> && pnpm typecheck && pnpm build
```
Генерат (`pkg/proto`, swagger) — в одном коммите с `.proto`.
