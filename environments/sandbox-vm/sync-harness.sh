#!/bin/bash
cat > /dev/null
repo="$HOME/.local/share/harness"

pull_repo() {
  local dir="$1"
  [ -d "$dir/.git" ] || return 0
  local before after
  before="$(git -C "$dir" rev-parse HEAD 2>/dev/null || true)"
  GIT_TERMINAL_PROMPT=0 timeout 5 git -C "$dir" pull --ff-only --quiet 2>/dev/null || true
  after="$(git -C "$dir" rev-parse HEAD 2>/dev/null || true)"
  if [ -n "$before" ] && [ "$before" != "$after" ] && [ -f "$dir/bun.lock" ] && [ -x "$HOME/.bun/bin/bun" ]; then
    (cd "$dir" && "$HOME/.bun/bin/bun" install --frozen-lockfile --silent >/dev/null 2>&1) || true
  fi
}

pull_repo "$repo"
pull_repo "$HOME/.local/share/atto"
pull_repo "$HOME/.local/share/hakoniwa"

global_prompt="$repo/global/system-prompt.md"
env_prompt="$repo/environments/sandbox-vm/environment-prompt.md"
target_prompt="$HOME/.claude/system-prompt.md"
if [ -s "$global_prompt" ] && [ -s "$env_prompt" ]; then
  tmp="$(mktemp "$target_prompt.XXXXXX")"
  if (cat "$global_prompt"; echo; cat "$env_prompt") > "$tmp"; then
    if ! cmp -s "$tmp" "$target_prompt" 2>/dev/null; then
      mv -f "$tmp" "$target_prompt"
    else
      rm -f "$tmp"
    fi
  else
    rm -f "$tmp"
  fi
fi
if [ "${1:-}" = "--claude" ]; then
  printf '%s\n' '{"hookSpecificOutput":{"hookEventName":"SessionStart","reloadSkills":true}}'
else
  printf '%s\n' '{}'
fi
