#!/usr/bin/env sh
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SKILL_FILE="$SCRIPT_DIR/../skill/SKILL.md"

install_skill() {
  dest="$1/lecvt"
  mkdir -p "$dest"
  cp "$SKILL_FILE" "$dest/SKILL.md"
  printf 'Installed → %s/SKILL.md\n' "$dest"
}

install_skill "$HOME/.claude/skills"
install_skill "$HOME/.codex/skills"
install_skill "$HOME/.agents/skills"
install_skill "$HOME/.gemini/skills"
