#!/bin/bash
cat > /dev/null
repo="$HOME/.local/share/harness-settings"
old="$(git -C "$repo" rev-parse HEAD 2>/dev/null || true)"
if GIT_TERMINAL_PROMPT=0 timeout 8 git -C "$repo" pull --ff-only --quiet 2>/dev/null; then
  if [ "$(git -C "$repo" rev-parse HEAD 2>/dev/null)" != "$old" ]; then
    tmp="$(mktemp "$HOME/.claude/system-prompt.md.XXXXXX")"
    (cat "$repo/global/system-prompt.md"; echo; cat "$repo/environments/sandbox-vm/environment-prompt.md") > "$tmp"
    mv -f "$tmp" "$HOME/.claude/system-prompt.md"
  fi
fi
if [ "${1:-}" = "--claude" ]; then
  printf '%s\n' '{"hookSpecificOutput":{"hookEventName":"SessionStart","reloadSkills":true}}'
else
  printf '%s\n' '{}'
fi
