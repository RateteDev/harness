#!/bin/bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
exec "$HOME/.local/share/sandbox-vm/bin/agy-launch" \
  --home work \
  --atto-name work \
  --atto-icon "$here/icon.png" \
  --default-model "Claude Opus 5.5 (High)" \
  --chdir "$here" \
  --trusted-workspace "$here" \
  -- "$@"
