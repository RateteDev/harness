#!/bin/bash
set -euo pipefail
url=https://hakoniwa.ratete.dev
dir="$HOME/.local/share/hakoniwa"
bun="$HOME/.bun/bin/bun"

if ! gh auth status > /dev/null 2>&1; then
  echo "先に gh auth login を行ってください" >&2
  exit 1
fi
if [ -z "${HAKONIWA_TOKEN:-}" ]; then
  echo "HAKONIWA_TOKEN がありません。ホストで sbx secret set-custom --host hakoniwa.ratete.dev --env HAKONIWA_TOKEN を登録してから VM を作ってください" >&2
  exit 1
fi

if [ -d "$dir/.git" ]; then
  git -C "$dir" pull -q --ff-only
else
  gh repo clone RateteDev/hakoniwa "$dir" -- -q --depth 1
fi
(cd "$dir" && "$bun" install --frozen-lockfile)

claude mcp remove --scope user hakoniwa > /dev/null 2>&1 || true
claude mcp add --scope user hakoniwa -e HAKONIWA_URL="$url" -e HAKONIWA_API_KEY='${HAKONIWA_TOKEN}' -- "$bun" "$dir/apps/mcp/src/index.ts"

"$HOME/.local/bin/agy" mcp remove hakoniwa > /dev/null 2>&1 || true
"$HOME/.local/bin/agy" mcp add \
  -e HAKONIWA_URL="$url" \
  hakoniwa -- bash -c "HAKONIWA_API_KEY=\"\$HAKONIWA_TOKEN\" exec \"\$HOME/.bun/bin/bun\" \"$dir/apps/mcp/src/index.ts\""
