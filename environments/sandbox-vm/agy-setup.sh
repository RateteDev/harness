#!/bin/bash
set -euo pipefail
repo="$(cd "$(dirname "$0")/../.." && pwd)"
target="$HOME/.local/share/harness"
atto=https://atto.ratete.dev
hakoniwa=https://hakoniwa.ratete.dev

if [ "$repo" != "$target" ] && [ ! -d "$target/.git" ]; then
  mkdir -p "$(dirname "$target")"
  rm -rf "$target"
  cp -a "$repo" "$target"
fi

curl -fsSL https://antigravity.google/cli/install.sh | bash
agy="$HOME/.local/bin/agy"
mkdir -p "$HOME/.gemini/antigravity-cli" "$HOME/.gemini/config" "$HOME/.local/share/sandbox-vm/bin" "$HOME/.local/share/sandbox-vm/hooks"
cp "$target/environments/sandbox-vm/agy/settings.json" "$HOME/.gemini/antigravity-cli/settings.json"
ln -sfn "$target/environments/sandbox-vm/agy/hooks.json" "$HOME/.gemini/config/hooks.json"
ln -sfn "$HOME/.claude/system-prompt.md" "$HOME/.gemini/AGENTS.md"
ln -sfn "$target/global/skills" "$HOME/.gemini/config/skills"
chmod +x "$target/environments/sandbox-vm/guard-command.sh" "$target/environments/sandbox-vm/sync-harness.sh" "$target/environments/sandbox-vm/agy-launch" "$target/environments/sandbox-vm/agy-wrapper" "$target/environments/sandbox-vm/agy-claude" "$target/environments/sandbox-vm/vm-sessions.sh"
ln -sfn "$target/environments/sandbox-vm/agy-launch" "$HOME/.local/share/sandbox-vm/bin/agy-launch"
ln -sfn "$target/environments/sandbox-vm/agy-wrapper" "$HOME/.local/share/sandbox-vm/bin/agy"
ln -sfn "$target/environments/sandbox-vm/agy-claude" "$HOME/.local/share/sandbox-vm/bin/agy-claude"
ln -sfn "$target/environments/sandbox-vm/vm-sessions.sh" "$HOME/.local/share/sandbox-vm/bin/vm-sessions"
ln -sfn "$target/environments/sandbox-vm/guard-command.sh" "$HOME/.local/share/sandbox-vm/hooks/guard-command.sh"
ln -sfn "$target/environments/sandbox-vm/sync-harness.sh" "$HOME/.local/share/sandbox-vm/hooks/sync-harness.sh"

icon="$HOME/.gemini/antigravity-cli/atto-icon.png"
curl -fsSL -A 'Mozilla/5.0' -o "$icon" https://www.gstatic.com/lamda/images/gemini_sparkle_4g_512_lt_f94943af3be039176192d.png
if ! head -c 8 "$icon" | cmp -s - <(printf '\211PNG\r\n\032\n'); then
  echo "アイコンがPNGではありません: $icon" >&2
  exit 1
fi

"$agy" mcp add \
  -e ATTO_URL="$atto" \
  -e ATTO_NAME=Gemini \
  -e ATTO_ICON="$icon" \
  atto -- bash -c 'ATTO_API_KEY="$ATTO_TOKEN" exec "$HOME/.bun/bin/bun" "$HOME/.local/share/atto/agents/mcp/local.ts"'

"$agy" mcp add \
  -e HAKONIWA_URL="$hakoniwa" \
  hakoniwa -- bash -c 'HAKONIWA_API_KEY="$HAKONIWA_TOKEN" exec "$HOME/.bun/bin/bun" "$HOME/.local/share/hakoniwa/apps/mcp/src/index.ts"'
