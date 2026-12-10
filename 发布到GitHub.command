#!/bin/zsh
set -e
source "$HOME/.zprofile"
cd "${0:A:h}"
if ! gh auth status >/dev/null 2>&1; then
  gh auth login --hostname github.com --git-protocol https --web
  gh auth setup-git
fi
python3 scripts/publish-github.py AndrewDRIF/shinian
read -r '?发布完成，按回车关闭窗口。'
