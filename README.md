# Фронтенд-стандарт Mechta для Claude Code

`CLAUDE.md` — стандарт фронтенда Mechta одним файлом: стек, где живёт фронт, структура проекта
(маленький / FSD), запросы к API, конфигурация, сборка и кэш, стиль.

Подключить в проект — скопировать в корень и дописать раздел «Особенности проекта».
Репозиторий приватный, поэтому через `gh` (нужен доступ к репе):

```bash
gh api repos/kurmangali06/nuxt_template/contents/CLAUDE.md -H 'Accept: application/vnd.github.raw' > CLAUDE.md
```

Приоритет: `CLAUDE.md` проекта главнее глобальных скиллов rendau/go-service-skill;
`golang-frontend` в проектах Mechta не применяется.
