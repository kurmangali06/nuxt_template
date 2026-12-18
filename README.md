# Фронтенд-стандарт Mechta для ИИ-агентов

`AGENTS.md` — стандарт фронтенда Mechta одним файлом: стек, где живёт фронт, структура проекта
(маленький / FSD), запросы к API, конфигурация, сборка и кэш, стиль, проверка при коммите.

`AGENTS.md` читают Codex, Cursor, GitHub Copilot и другие агенты. Claude Code ищет `CLAUDE.md`,
поэтому рядом лежит `CLAUDE.md` с одной строкой `@AGENTS.md` — он подключает тот же файл.
Правила пишутся только в `AGENTS.md`.

Подключить в проект — скопировать оба файла в корень и дописать раздел «Особенности проекта»
в `AGENTS.md`:

```bash
curl -fsSL https://raw.githubusercontent.com/kurmangali06/nuxt_template/main/AGENTS.md -o AGENTS.md
curl -fsSL https://raw.githubusercontent.com/kurmangali06/nuxt_template/main/CLAUDE.md -o CLAUDE.md
```

Если у агента нет поддержки `AGENTS.md`, укажите ему этот файл в настройках (например, Gemini CLI:
`"context": { "fileName": ["AGENTS.md"] }` в `.gemini/settings.json`).

Приоритет: `AGENTS.md` проекта главнее глобальных скиллов rendau/go-service-skill;
`golang-frontend` в проектах Mechta не применяется.
