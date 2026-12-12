#!/bin/bash
# ホストから VM 内の gh 認証と Git 作者設定を PAT（標準入力）で非対話設定する。
set -euo pipefail

name="${1:-dev}"
token=""

if [ -t 0 ]; then
  read -rsp "GitHub PAT: " token
  echo >&2
else
  IFS= read -r token || true
fi

if [ -z "$token" ]; then
  echo "PAT が空です。" >&2
  exit 1
fi

printf '%s\n' "$token" | sbx exec -i "$name" env -u GH_TOKEN -u GITHUB_TOKEN gh auth login --hostname github.com --git-protocol https --with-token
sbx exec "$name" bash -lc '
  unset GH_TOKEN GITHUB_TOKEN
  gh auth setup-git
  login="$(gh api user --jq ".login")"
  id="$(gh api user --jq ".id")"
  git config --global user.name "$login"
  git config --global user.email "${id}+${login}@users.noreply.github.com"
  gh auth status
'
