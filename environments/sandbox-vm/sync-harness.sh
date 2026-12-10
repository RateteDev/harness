#!/bin/bash
cat > /dev/null
repo="$HOME/.local/share/harness"
GIT_TERMINAL_PROMPT=0 timeout 8 git -C "$repo" pull --ff-only --quiet 2>/dev/null || true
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
