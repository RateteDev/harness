#!/bin/bash
set -euo pipefail
repo="$(cd "$(dirname "$0")/../.." && pwd)"
src="$repo/environments/sandbox-vm/agy"
itoguchi=https://itoguchi.ratete.dev

curl -fsSL https://antigravity.google/cli/install.sh | bash
agy=$HOME/.local/bin/agy
mkdir -p "$HOME/.gemini/antigravity-cli" "$HOME/.gemini/config"
cp "$src/settings.json" "$HOME/.gemini/antigravity-cli/settings.json"
cp "$src/hooks.json" "$HOME/.gemini/config/hooks.json"
icon=$HOME/.gemini/antigravity-cli/itoguchi-icon.png
curl -fsSL -A 'Mozilla/5.0' -o "$icon" https://www.gstatic.com/lamda/images/gemini_sparkle_4g_512_lt_f94943af3be039176192d.png
if ! head -c 8 "$icon" | cmp -s - <(printf '\211PNG\r\n\032\n'); then
  echo "アイコンがPNGではありません: $icon" >&2
  exit 1
fi
ln -sfn "$HOME/.claude/system-prompt.md" "$HOME/.gemini/AGENTS.md"
# shellcheck disable=SC2016
"$agy" mcp add \
  -e ITOGUCHI_URL="$itoguchi" \
  -e ITOGUCHI_NAME=Gemini \
  -e ITOGUCHI_ICON="$icon" \
  itoguchi -- bash -c 'ITOGUCHI_API_KEY="$ITOGUCHI_TOKEN" exec "$HOME/.bun/bin/bun" "$HOME/.local/share/itoguchi/apps/mcp/local.ts"'
