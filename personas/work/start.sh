#!/bin/bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
exec "$HOME/.local/share/sandbox-vm/bin/agy-launch" \
  --home work \
  --atto-name work \
  --atto-icon "$here/icon.png" \
  --default-model "Gemini 4 Neon (Medium)" \
  --chdir "$here" \
  --trusted-workspace "$here" \
  -- "$@"
