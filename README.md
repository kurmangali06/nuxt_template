# Скиллы Claude Code для сервисов Mechta

Общий стандарт для всех проектов Mechta (Go-сервис + фронт в `apps/` или отдельная фронт-репа).

| Скилл | О чём | Вариант |
|---|---|---|
| `service-architecture` | слои, правило зависимостей, `app.go`, раскладка репы, фронт в монорепе или отдельно | подробный |
| `code-style` | стиль Go и TypeScript/Vue, ошибки, тесты, коммиты; MUST/NEVER + чек перед коммитом | строгий |
| `frontend-stack` | Nuxt 4 SPA, Nuxt UI 4, Tailwind 4, pnpm, auth, `/config.js` | подробный |
| `nuxt-frontend` | чистый фронт: структура по размеру проекта (маленький — папки Nuxt + `repositories/` + `plugins/fetch`, большой — FSD), шаблоны кода | подробный |
| `web-delivery` | минификация, чанки, gzip/brotli, Cache-Control, сжатие API и zip | подробный |

## CLAUDE.md — всё одним файлом

`CLAUDE.md` в корне — фронтенд-стандарт Mechta (стек, структура, запросы, конфиг, сборка, стиль),
сжатый из `skills/` в один файл по образцу `rendau/gotemplate`. Скопировать в корень проекта и дописать раздел «Особенности проекта»:

```bash
curl -fsSL https://raw.githubusercontent.com/kurmangali06/nuxt_template/main/CLAUDE.md -o CLAUDE.md
```

Скиллы ниже дают то же самое по частям (подгружаются по теме) плюс готовые файлы `templates/`.

## Установка скиллов

Во все проекты сразу (глобально, симлинками — обновление через `git pull`):

```bash
git clone https://github.com/kurmangali06/nuxt_template ~/mechta-skills
~/mechta-skills/install.sh
```

В один проект — скопировать нужные папки из `skills/` в `.claude/skills/` проекта
(так сделано в `mechta-market/mechta-ota`). Правки вносить сюда, а в проекты — копировать.

## Состав

- `skills/<имя>/SKILL.md` — сам скилл.
- `skills/nuxt-frontend/small.md`, `large.md` — структура маленького и большого проекта.
- `skills/nuxt-frontend/templates/` — плагин fetch, перехватчики, репозитории, `useExecutor`,
  `useLoading`, `useItems`, `types/api.ts` (проверено `nuxt typecheck`).

## Приоритет

1. `CLAUDE.md` проекта — специфика конкретного сервиса.
2. Эти скиллы — общий стандарт Mechta.
3. Глобальные скиллы rendau/go-service-skill (`crud`, `golang-service`, `mobone`,
   `golang-samber-lo`) — там, где не противоречат пунктам 1–2.

`golang-frontend` из rendau/go-service-skill в проектах Mechta **не применяется**: он требует один
JS-чанк, фронт в `web/` на порту API и токен в HttpOnly-куке, а у нас — Nuxt с чанками по
страницам, `apps/<name>` на `WEB_HTTP_PORT` и Bearer через `@mechta-dev/auth-js`.
