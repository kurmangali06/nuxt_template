#!/usr/bin/env bash
# Ставит скиллы фронтенд-стандарта (skills/*) симлинками в каталог скиллов агента — по умолчанию
# ~/.claude/skills. Обновление — git pull в этом репозитории, переустанавливать не нужно.
# Повторный запуск безопасен: свои симлинки обновляются, чужие папки с тем же именем не трогаются,
# симлинки на удалённые из репозитория скиллы убираются.
#   SKILLS_DIR=~/.codex/skills ./install.sh   — в другой каталог (другой агент)
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_DIR="${SKILLS_DIR:-${CLAUDE_SKILLS_DIR:-$HOME/.claude/skills}}"
mkdir -p "$TARGET_DIR"
failed=0

for src in "$REPO_DIR"/skills/*/; do
  src="${src%/}"; name="$(basename "$src")"; link="$TARGET_DIR/$name"
  if [ -e "$link" ] && [ ! -L "$link" ]; then
    echo "!!  $name: $link — не симлинк, пропускаю. Удалите или переименуйте и запустите снова."
    failed=1; continue
  fi
  ln -sfn "$src" "$link"; echo "ok  $name -> $src"
done

# симлинки на скиллы, которых в репозитории больше нет
for link in "$TARGET_DIR"/*; do
  [ -L "$link" ] || continue
  target="$(readlink "$link")"
  case "$target" in "$REPO_DIR"/skills/*) [ -e "$target" ] || { rm "$link"; echo "rm  $(basename "$link") (удалён из репозитория)"; } ;; esac
done

exit "$failed"
