#!/bin/bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
real="$HOME"
home="$real/.minto-home"
source_config="$real/.gemini/config/mcp_config.json"
source_settings="$real/.gemini/antigravity-cli/settings.json"

for required in "$source_config" "$source_settings" "$real/.gemini/AGENTS.md" "$real/.gemini/config/hooks.json" "$real/.gemini/config/skills"; do
  if [ ! -e "$required" ]; then
    echo "agy の設定が見つかりません: $required" >&2
    exit 1
  fi
done

mkdir -p "$home/.gemini/antigravity-cli" "$home/.gemini/config"
shopt -s dotglob nullglob
for entry in "$real"/*; do
  name="$(basename "$entry")"
  case "$name" in
    .gemini | .minto-home) continue ;;
  esac
  ln -sfn "$entry" "$home/$name"
done
ln -sfn "$real/.gemini/AGENTS.md" "$home/.gemini/AGENTS.md"
ln -sfn "$real/.gemini/config/hooks.json" "$home/.gemini/config/hooks.json"
ln -sfn "$real/.gemini/config/skills" "$home/.gemini/config/skills"

jq --arg icon "$here/icon.png" \
  '{mcpServers: {atto: (.mcpServers.atto | .env.ATTO_NAME = "minto" | .env.ATTO_ICON = $icon)}}' \
  "$source_config" > "$home/.gemini/config/mcp_config.json"
if [ ! -e "$home/.gemini/antigravity-cli/settings.json" ]; then
  jq --arg workspace "$here" '.trustedWorkspaces += [$workspace]' "$source_settings" \
    > "$home/.gemini/antigravity-cli/settings.json"
fi

cd "$here"
HOME="$home" exec "$real/.local/bin/agy" --model gemini-4-hydrogen-medium "$@"
