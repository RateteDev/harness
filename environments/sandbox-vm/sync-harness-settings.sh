#!/bin/bash
set -euo pipefail

main() {
  local mode="${1:-}"
  local remote="https://github.com/RateteDev/harness-settings.git"
  local repo="$HOME/.local/share/harness-settings"
  local state_dir="$HOME/.local/share/sandbox-vm"

  if [ "$mode" = "--claude-hook" ] || [ "$mode" = "--agy-hook" ]; then
    cat > /dev/null || true
  fi

  mkdir -p "$state_dir/bin" "$state_dir/hooks"

  if [ "$mode" = "--apply-only" ]; then
    apply_repo "$repo" "$state_dir"
    return 0
  fi

  (
    exec 9>"$state_dir/sync.lock"
    flock -w 5 9 || exit 0

    local now last=0
    now="$(date +%s)"
    if [ -f "$state_dir/last-fetch" ]; then
      last="$(cat "$state_dir/last-fetch" 2>/dev/null || printf '0')"
    fi

    if [ ! -d "$repo/.git" ]; then
      rm -rf "$repo"
      GIT_TERMINAL_PROMPT=0 timeout 10 git clone --quiet --depth 1 "$remote" "$repo" || exit 0
      printf '%s\n' "$now" > "$state_dir/last-fetch"
    elif [ $((now - last)) -ge 5 ]; then
      if GIT_TERMINAL_PROMPT=0 timeout 8 git -C "$repo" fetch --quiet --depth 1 origin main; then
        printf '%s\n' "$now" > "$state_dir/last-fetch"
        local cur fetched
        cur="$(git -C "$repo" rev-parse HEAD)"
        fetched="$(git -C "$repo" rev-parse FETCH_HEAD)"
        if [ "$cur" != "$fetched" ]; then
          git -C "$repo" reset --hard --quiet FETCH_HEAD
        fi
      fi
    fi

    apply_repo "$repo" "$state_dir"
  ) >/dev/null 2>&1 || true

  if [ "$mode" = "--claude-hook" ]; then
    printf '%s\n' '{"hookSpecificOutput":{"hookEventName":"SessionStart","reloadSkills":true}}'
  elif [ "$mode" = "--agy-hook" ]; then
    printf '%s\n' '{}'
  fi
}

apply_repo() {
  local repo="$1"
  local state_dir="$2"
  [ -d "$repo/global/skills" ] || return 0

  local head applied=""
  head="$(git -C "$repo" rev-parse HEAD 2>/dev/null || printf 'local')"
  if [ -f "$state_dir/applied-commit" ]; then
    applied="$(cat "$state_dir/applied-commit" 2>/dev/null || true)"
  fi

  if [ "$head" = "$applied" ] \
    && [ -L "$HOME/.claude/skills" ] \
    && [ -L "$HOME/.gemini/config/skills" ] \
    && [ -s "$HOME/.claude/system-prompt.md" ] \
    && [ -L "$HOME/.gemini/AGENTS.md" ] \
    && [ -s "$HOME/.gemini/config/hooks.json" ] \
    && [ -x "$state_dir/hooks/guard-command.sh" ] \
    && [ -x "$state_dir/hooks/sync-harness-settings.sh" ]; then
    return 0
  fi

  mkdir -p "$HOME/.claude" "$HOME/.gemini/antigravity-cli" "$HOME/.gemini/config" "$state_dir/hooks"

  local tmp_guard tmp_sync tmp_hooks
  tmp_guard="$(mktemp "$state_dir/hooks/guard-command.sh.XXXXXX")"
  cp "$repo/environments/sandbox-vm/guard-command.sh" "$tmp_guard"
  chmod +x "$tmp_guard"
  mv -f "$tmp_guard" "$state_dir/hooks/guard-command.sh"

  tmp_sync="$(mktemp "$state_dir/hooks/sync-harness-settings.sh.XXXXXX")"
  cp "$repo/environments/sandbox-vm/sync-harness-settings.sh" "$tmp_sync"
  chmod +x "$tmp_sync"
  mv -f "$tmp_sync" "$state_dir/hooks/sync-harness-settings.sh"

  local tmp_prompt
  tmp_prompt="$(mktemp "$HOME/.claude/system-prompt.md.XXXXXX")"
  {
    cat "$repo/global/system-prompt.md"
    echo
    cat "$repo/environments/sandbox-vm/environment-prompt.md"
  } > "$tmp_prompt"
  mv -f "$tmp_prompt" "$HOME/.claude/system-prompt.md"
  ln -sfn "$HOME/.claude/system-prompt.md" "$HOME/.gemini/AGENTS.md"

  local link
  for link in "$HOME/.claude/skills" "$HOME/.gemini/config/skills"; do
    if [ -d "$link" ] && [ ! -L "$link" ]; then
      rm -rf "$link"
    fi
    ln -sfn "$repo/global/skills" "$link"
  done

  local tmp_claude
  tmp_claude="$(mktemp "$HOME/.claude/settings.json.XXXXXX")"
  if [ -s "$HOME/.claude/settings.json" ]; then
    jq -s '.[0] + .[1]' "$HOME/.claude/settings.json" "$repo/environments/sandbox-vm/claude/settings.json" > "$tmp_claude"
  else
    cp "$repo/environments/sandbox-vm/claude/settings.json" "$tmp_claude"
  fi
  mv -f "$tmp_claude" "$HOME/.claude/settings.json"

  local tmp_agy
  tmp_agy="$(mktemp "$HOME/.gemini/antigravity-cli/settings.json.XXXXXX")"
  if [ -s "$HOME/.gemini/antigravity-cli/settings.json" ]; then
    jq -s '.[0] + .[1]' "$HOME/.gemini/antigravity-cli/settings.json" "$repo/environments/sandbox-vm/agy/settings.json" > "$tmp_agy"
  else
    cp "$repo/environments/sandbox-vm/agy/settings.json" "$tmp_agy"
  fi
  mv -f "$tmp_agy" "$HOME/.gemini/antigravity-cli/settings.json"

  tmp_hooks="$(mktemp "$HOME/.gemini/config/hooks.json.XXXXXX")"
  cp "$repo/environments/sandbox-vm/agy/hooks.json" "$tmp_hooks"
  mv -f "$tmp_hooks" "$HOME/.gemini/config/hooks.json"

  printf '%s\n' "$head" > "$state_dir/applied-commit"
}

main "$@"
exit 0
