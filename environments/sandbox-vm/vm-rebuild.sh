#!/bin/bash
# 古い VM とテンプレートキャッシュを掃除し、最新テンプレートから dev VM を作り直す。
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
name="dev"
template="sandbox-vm-base:latest"
auth_dir="${XDG_CACHE_HOME:-$HOME/.cache}/sandbox-vm-auth"
skip_template=0
cleanup_only=0
run_gh_auth=0

while [ "$#" -gt 0 ]; do
  case "$1" in
    --name)
      name="${2:?--name に値が必要です}"
      shift 2
      ;;
    --template)
      template="${2:?--template に値が必要です}"
      shift 2
      ;;
    --auth-dir)
      auth_dir="${2:?--auth-dir に値が必要です}"
      shift 2
      ;;
    --skip-template)
      skip_template=1
      shift
      ;;
    --cleanup-only)
      cleanup_only=1
      shift
      ;;
    --gh-auth)
      run_gh_auth=1
      shift
      ;;
    *)
      echo "不明なオプションです: $1" >&2
      exit 1
      ;;
  esac
done

# sbx はカレントディレクトリを VM にマウントするため、一時ディレクトリから実行する。
cd "${TMPDIR:-/tmp}"

sandbox_exists() {
  sbx ls --json 2>/dev/null | jq -e --arg name "$name" '.[]? | select(.name == $name)' >/dev/null 2>&1
}

backup_agy_auth() {
  sandbox_exists || return 0
  mkdir -p "$auth_dir"
  chmod 700 "$auth_dir"

  local profiles=("gemini:/home/agent/.agy-homes/gemini" "base:/home/agent" "minto:/home/agent/.agy-homes/minto" "work:/home/agent/.agy-homes/work" "claude:/home/agent/.agy-homes/claude" "legacy-claude:/home/agent/.agy-claude-home")
  local entry prof home_path dst file copied
  for entry in "${profiles[@]}"; do
    prof="${entry%%:*}"
    home_path="${entry#*:}"
    dst="$auth_dir/$prof"
    copied=0
    for file in antigravity-oauth-token installation_id jetski_state.pbtxt; do
      mkdir -p "$dst"
      chmod 700 "$dst"
      if sbx cp "$name:$home_path/.gemini/antigravity-cli/$file" "$dst/$file" >/dev/null 2>&1; then
        copied=1
      else
        rm -f "$dst/$file"
      fi
    done
    if [ "$copied" -eq 0 ]; then
      rmdir "$dst" 2>/dev/null || true
    fi
  done

  # agy-launch 用の汎用フォールバックとして gemini を base へ補完しておく
  if [ ! -f "$auth_dir/base/antigravity-oauth-token" ] && [ -f "$auth_dir/gemini/antigravity-oauth-token" ]; then
    mkdir -p "$auth_dir/base"
    chmod 700 "$auth_dir/base"
    cp -a "$auth_dir/gemini/." "$auth_dir/base/"
  fi
}

restore_agy_auth() {
  [ -d "$auth_dir" ] || return 0
  local targets=("base:/home/agent" "gemini:/home/agent/.agy-homes/gemini" "minto:/home/agent/.agy-homes/minto" "work:/home/agent/.agy-homes/work" "claude:/home/agent/.agy-homes/claude")
  local entry prof dst_home src_dir file
  for entry in "${targets[@]}"; do
    prof="${entry%%:*}"
    dst_home="${entry#*:}"
    src_dir="$auth_dir/$prof"
    if [ ! -f "$src_dir/antigravity-oauth-token" ]; then
      if [ "$prof" = "claude" ] && [ -f "$auth_dir/legacy-claude/antigravity-oauth-token" ]; then
        src_dir="$auth_dir/legacy-claude"
      elif [ -f "$auth_dir/base/antigravity-oauth-token" ]; then
        src_dir="$auth_dir/base"
      elif [ -f "$auth_dir/gemini/antigravity-oauth-token" ]; then
        src_dir="$auth_dir/gemini"
      else
        continue
      fi
    fi
    sbx exec "$name" mkdir -p "$dst_home/.gemini/antigravity-cli"
    for file in antigravity-oauth-token installation_id jetski_state.pbtxt; do
      if [ -f "$src_dir/$file" ]; then
        sbx cp "$src_dir/$file" "$name:$dst_home/.gemini/antigravity-cli/$file" >/dev/null
      fi
    done
  done
}

prune_assembled_templates() {
  local refs
  refs="$(sbx template ls --json 2>/dev/null | jq -r '.[]? | select(.repository == "docker.io/library/sandbox-kit-assembled") | "\(.repository):\(.tag)"')" || return 0
  local ref
  while IFS= read -r ref; do
    [ -n "$ref" ] || continue
    sbx template rm --force "$ref" >/dev/null 2>&1 || true
  done <<< "$refs"
}

backup_agy_auth

if [ "$name" = "dev" ] && systemctl --user is-active --quiet dev.service 2>/dev/null; then
  systemctl --user stop dev.service
fi

sbx rm --force "$name" >/dev/null 2>&1 || true
prune_assembled_templates

if [ "$cleanup_only" -eq 1 ]; then
  echo "旧 VM とキャッシュを削除しました（認証バックアップ: $auth_dir）。"
  exit 0
fi

if [ "$skip_template" -eq 0 ]; then
  bash "$here/template-create.sh"
fi

sbx create --name "$name" -t "$template" shell
sbx policy allow network --sandbox "$name" '**'
restore_agy_auth

if [ "$run_gh_auth" -eq 1 ]; then
  bash "$here/vm-gh-auth.sh" "$name"
else
  echo "GitHub 認証は未設定です。次で PAT を入力してください:"
  echo "  bash $here/vm-gh-auth.sh $name"
fi

if [ "$name" = "dev" ] && systemctl --user cat dev.service >/dev/null 2>&1; then
  systemctl --user start dev.service
fi
