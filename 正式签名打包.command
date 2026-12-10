#!/bin/zsh
set -e
source "$HOME/.zprofile"
cd "${0:A:h}"
python3 scripts/release-android.py
read -r '?按回车关闭窗口。'
