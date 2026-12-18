# nuxt_template — cookiecutter-шаблон фронта на Nuxt 4

Шаблон фронта на Nuxt 4 (SPA) + Nuxt UI 4 + TypeScript, устроенный как
[`rendau/gotemplate`](https://github.com/rendau/gotemplate): генерирует готовый проект со
стандартной структурой Nuxt, слоем репозиториев, клиентом API, входом по OIDC, проверкой при
коммите и `AGENTS.md`, где описано устройство проекта для ИИ-агентов. В этом же репозитории —
скиллы под задачи (как [`rendau/go-service-skill`](https://github.com/rendau/go-service-skill)).

## Требования

- [Cookiecutter](https://cookiecutter.readthedocs.io/): `pipx install cookiecutter` (или `brew install cookiecutter`)
- Node 24, pnpm 10 (`corepack enable`)

## Генерация нового проекта

```bash
cookiecutter gh:kurmangali06/nuxt_template
# или из локальной копии
cookiecutter /path/to/nuxt_template
```

| Переменная | По умолчанию | Что задаёт |
|---|---|---|
| `project_name` | `Admin` | название: заголовок страницы, `app.config.ts`, `AGENTS.md` |
| `project_slug` | из `project_name` | папка проекта и `name` в `package.json` |
| `description` | `Админка на Nuxt 4` | описание |
| `api_base` | `/api` | адрес API (`runtimeConfig.public.apiBase`) и путь dev-прокси |
| `dev_api_target` | `http://localhost:8080` | куда `pnpm dev` проксирует API |

После генерации:

```bash
cd <project_slug>
git init && pnpm install      # ставит husky
cp .env.example .env          # DEV_API_TARGET, NUXT_PUBLIC_OIDC_* (пустой issuer — без входа)
pnpm dev
```

Дальше — заполнить в `AGENTS.md` раздел «Особенности проекта» и заменить пример `item` своими
сущностями.

## Что внутри проекта

| Путь | Что |
|---|---|
| `app/` | стандартная структура Nuxt 4 + `repositories/`, `plugins/fetch/` (`$api`), `plugins/01.auth.client.ts` (OIDC), `useExecutor`/`useLoading`, пример `item` (список, карточка) |
| `nuxt.config.ts` | SPA, Nuxt UI, `runtimeConfig.public`, `/config.js`, `.br/.gz` при сборке, dev-прокси |
| `public/config.js` | настройки стенда (на сервере его отдаёт бэкенд) |
| `eslint.config.js`, `lint-staged.config.mjs`, `commitlint.config.js`, `.husky/` | `pre-commit`: ESLint + `nuxt typecheck`; `commit-msg`: Conventional Commits |
| `AGENTS.md` + `CLAUDE.md` | устройство проекта и правила для агентов (`CLAUDE.md` = `@AGENTS.md`) |
| `.claude/settings.json`, `.aiignore` | агенту нельзя читать `.env*` и ключи; что не индексировать |

Сгенерированный проект проверен: `pnpm install`, `pnpm lint`, `pnpm type-check`, `pnpm build` и
хуки коммита проходят.

## Скиллы

| Скилл | Про что |
|---|---|
| [`nuxt-api`](skills/nuxt-api/SKILL.md) | Запросы: цепочка компонент → composable → `useLazyAsyncData` / `useExecutor` → репозиторий → `$api`; ключ и `watch`, `await` только в `setup`, ошибки; код плагина fetch и composables в `references/` |
| [`nuxt-delivery`](skills/nuxt-delivery/SKILL.md) | Сборка и доставка: чанки, sourcemaps, вес бандла, gzip/brotli, Cache-Control, `chunkError` |
| [`nuxt-commit-checks`](skills/nuxt-commit-checks/SKILL.md) | husky + lint-staged + commitlint + ESLint (`@antfu/eslint-config`) |
| [`nuxt-new-project`](skills/nuxt-new-project/SKILL.md) | Где держать фронт, генерация из шаблона, первые шаги, перевод старого проекта |

```bash
git clone https://github.com/kurmangali06/nuxt_template.git ~/projects/nuxt_template
~/projects/nuxt_template/install.sh                              # симлинки в ~/.claude/skills
SKILLS_DIR=~/.codex/skills ~/projects/nuxt_template/install.sh   # другой агент
```

Повторный запуск безопасен: чужие папки с тем же именем не трогает, симлинки на удалённые скиллы
убирает. Агент без поддержки скиллов читает нужный `SKILL.md` по ссылке из `AGENTS.md` проекта.

## Приоритет

`AGENTS.md` проекта → скиллы этого репозитория → глобальные скиллы rendau/go-service-skill там,
где не противоречат. Скилл `golang-frontend` (один чанк, фронт в `web/`, токен в куке) с этим
стандартом не совместим и не применяется.
