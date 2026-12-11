#!/usr/bin/env bash
# Ставит скиллы Mechta в ~/.claude/skills симлинками на папки этого репозитория:
# обновление — git pull, переустанавливать не нужно. Повторный запуск безопасен:
# свои симлинки обновляются, чужие папки с тем же именем не трогаются.
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_DIR="${CLAUDE_SKILLS_DIR:-$HOME/.claude/skills}"

mkdir -p "$TARGET_DIR"
failed=0

for src in "$REPO_DIR"/skills/*/; do
  src="${src%/}"
  name="$(basename "$src")"
  link="$TARGET_DIR/$name"

  if [ -e "$link" ] && [ ! -L "$link" ]; then
    echo "!!  $name: $link существует и не является симлинком — пропускаю."
    echo "    Удалите или переименуйте его и запустите скрипт снова."
    failed=1
    continue
  fi

  ln -sfn "$src" "$link"
  echo "ok  $name -> $src"
done

exit "$failed"
