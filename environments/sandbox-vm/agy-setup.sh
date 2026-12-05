#!/bin/bash
set -euo pipefail
repo="$(cd "$(dirname "$0")/../.." && pwd)"
target="$HOME/.local/share/harness-settings"
atto=https://itoguchi.ratete.dev

if [ "$repo" != "$target" ] && [ ! -d "$target/.git" ]; then
  mkdir -p "$(dirname "$target")"
  rm -rf "$target"
  cp -a "$repo" "$target"
fi

curl -fsSL https://antigravity.google/cli/install.sh | bash
agy="$HOME/.local/bin/agy"
mkdir -p "$HOME/.gemini/antigravity-cli" "$HOME/.gemini/config" "$HOME/.local/share/sandbox-vm/bin" "$HOME/.local/share/sandbox-vm/hooks"

chmod +x "$target/environments/sandbox-vm/sync-harness-settings.sh" "$target/environments/sandbox-vm/guard-command.sh"
"$target/environments/sandbox-vm/sync-harness-settings.sh" --apply-only

cat > "$HOME/.local/share/sandbox-vm/bin/agy" <<'SH'
#!/bin/bash
case "${1:-}" in
  mcp|plugin|plugins|models|usage|help|update|install|conversations|agent|agents|--version|-v|--help|-h) ;;
  *) "$HOME/.local/share/sandbox-vm/hooks/sync-harness-settings.sh" ;;
esac
exec "$HOME/.local/bin/agy" "$@"
SH
chmod +x "$HOME/.local/share/sandbox-vm/bin/agy"
if ! grep -qF '$HOME/.local/share/sandbox-vm/bin' /etc/sandbox-persistent.sh 2>/dev/null; then
  printf '%s\n' 'export PATH="$HOME/.local/share/sandbox-vm/bin:$PATH"' | sudo tee -a /etc/sandbox-persistent.sh
fi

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
  atto -- bash -c 'ATTO_API_KEY="$ITOGUCHI_TOKEN" exec "$HOME/.bun/bin/bun" "$HOME/.local/share/atto/agents/mcp/local.ts"'
