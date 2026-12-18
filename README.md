# nuxt_template — фронтенд-стандарт Nuxt для ИИ-агентов

Стандарт фронтенда на Nuxt 4 + Vue 3 + TypeScript, разложенный как у
[`rendau/gotemplate`](https://github.com/rendau/gotemplate) + [`rendau/go-service-skill`](https://github.com/rendau/go-service-skill):
правила, которые действуют всегда, — в `AGENTS.md`, подробности под задачу — в скиллах.

## Состав

| Файл | Что | Куда |
|---|---|---|
| `AGENTS.md` | архитектура и правила, которые действуют всегда: стек, где живёт фронт, структура (маленький / FSD, Pinia), главное о запросах, конфиг, стиль кода; в конце — «Особенности проекта» | корень проекта |
| `CLAUDE.md` | одна строка `@AGENTS.md` — Claude Code читает только `CLAUDE.md` | корень проекта |
| `.claude/settings.json` | запрет агенту читать `.env*` (кроме `.env.example`) и ключи | корень проекта |
| `.aiignore` | что агенту не индексировать: секреты, `node_modules`, `.nuxt`, `.output` | корень проекта |
| `skills/` | скиллы под задачу, подгружаются по описанию | `~/.claude/skills` через `install.sh` |

## Скиллы

| Скилл | Про что |
|---|---|
| [`nuxt-api`](skills/nuxt-api/SKILL.md) | Запросы: цепочка компонент → composable → `useLazyAsyncData` / `useExecutor` → репозиторий → `$api`; ключ и `watch`, `await` только в `setup`, ошибки. Код плагина fetch и composables — в `references/` |
| [`nuxt-delivery`](skills/nuxt-delivery/SKILL.md) | Сборка и доставка: чанки, sourcemaps, вес бандла, gzip/brotli, Cache-Control, `chunkError` |
| [`nuxt-commit-checks`](skills/nuxt-commit-checks/SKILL.md) | husky + lint-staged + commitlint + ESLint (`@antfu/eslint-config`) |
| [`nuxt-new-project`](skills/nuxt-new-project/SKILL.md) | Новый фронт по шагам и перевод существующего на стандарт |

## Подключить к проекту

```bash
base=https://raw.githubusercontent.com/kurmangali06/nuxt_template/main
curl -fsSL $base/AGENTS.md -o AGENTS.md
curl -fsSL $base/CLAUDE.md -o CLAUDE.md
curl -fsSL $base/.aiignore -o .aiignore
mkdir -p .claude && curl -fsSL $base/.claude/settings.json -o .claude/settings.json
```

Затем заполнить в `AGENTS.md` раздел «Особенности проекта». Правила пишутся только в
`AGENTS.md`, `CLAUDE.md` не редактируется.

## Установить скиллы

```bash
git clone https://github.com/kurmangali06/nuxt_template.git ~/projects/nuxt_template
~/projects/nuxt_template/install.sh
```

`install.sh` подключает `skills/*` симлинками в `~/.claude/skills` — они доступны во всех
проектах и обновляются через `git pull`. Повторный запуск безопасен: чужие папки с тем же именем
не трогает, симлинки на удалённые скиллы убирает. Другой каталог (другой агент):

```bash
SKILLS_DIR=~/.codex/skills ~/projects/nuxt_template/install.sh
```

Агент без поддержки скиллов читает нужный `SKILL.md` по ссылке из таблицы в `AGENTS.md`.

## Приоритет

`AGENTS.md` проекта → скиллы этого репозитория → глобальные скиллы rendau/go-service-skill там,
где не противоречат. Скилл `golang-frontend` (один чанк, фронт в `web/`, токен в куке) с этим
стандартом не совместим и не применяется.
