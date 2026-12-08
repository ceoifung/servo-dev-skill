#!/bin/sh
# 把本仓库链接到各个 agent 的技能目录。重复执行只会校正链接。
set -eu
repo=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
for home in \
  "$HOME/.cursor/skills" \
  "$HOME/.claude/skills" \
  "$HOME/.codex/skills" \
  "$HOME/.agents/skills"
do
  mkdir -p "$home"
  link="$home/servo-dev-skill"
  if [ -L "$link" ]; then
    rm "$link"
  elif [ -e "$link" ]; then
    echo "跳过 $link ：那里已有真实目录"
    continue
  fi
  ln -s "$repo" "$link"
  echo "已链接 $link"
done
