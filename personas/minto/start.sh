#!/bin/bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
exec "$HOME/.local/share/sandbox-vm/bin/agy-launch" \
  --home minto \
  --atto-name minto \
  --atto-icon "$here/icon.png" \
  --chdir "$here" \
  --trusted-workspace "$here" \
  -- --model gemini-4-hydrogen-medium "$@"
