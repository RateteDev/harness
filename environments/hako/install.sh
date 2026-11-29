#!/bin/bash
# テンプレートを作るときに、VMの中で1回動く。道具とClaude Codeを入れ、システムプロンプト・スキル・MCPサーバーを設定する。
set -euo pipefail
repo="$(cd "$(dirname "$0")/../.." && pwd)"
itoguchi=https://itoguchi.ratete.dev

sudo apt-get update -qq
sudo apt-get install -y -qq build-essential ffmpeg zip sqlite3
curl -fsSL https://bun.sh/install | bash
curl -fsSL https://sh.rustup.rs | sh -s -- -y --profile minimal --component rustfmt,clippy
# Debian が配る Node.js と Go は古いため、公式の配布物から、作るときの最新を入れる。
node=$(curl -fsSL https://nodejs.org/dist/index.json | jq -r '[.[] | select(.lts)][0].version')
curl -fsSL "https://nodejs.org/dist/$node/node-$node-linux-x64.tar.xz" | sudo tar -xJ -C /usr/local --strip-components=1 --exclude='*.md' --exclude=LICENSE
go=$(curl -fsSL 'https://go.dev/VERSION?m=text' | head -1)
curl -fsSL "https://go.dev/dl/$go.linux-amd64.tar.gz" | sudo tar -xz -C /usr/local
# sbx exec はログインシェルを通さないため、sbx がどの bash にも読ませるファイルに PATH を足す。
# shellcheck disable=SC2016
echo 'export PATH="$HOME/.bun/bin:$HOME/.cargo/bin:/usr/local/go/bin:$PATH"' | sudo tee -a /etc/sandbox-persistent.sh
sudo npm install --global --silent agent-browser
agent-browser install --with-deps

curl -fsSL https://claude.ai/install.sh | bash
mkdir -p ~/.claude
# 既定のシステムプロンプトの代わりに、起動時に --system-prompt-file で渡すファイル。
(cat "$repo/global/system-prompt.md"; echo; cat "$repo/environments/hako/environment.md") > ~/.claude/system-prompt.md
cp -r "$repo/global/skills" ~/.claude/skills
cat > ~/.claude/settings.json <<'JSON'
{
  "attribution": false,
  "includeGitInstructions": false,
  "syncClaudeAiSkills": false,
  "syncClaudeAiPlugins": false
}
JSON
# Itoguchi へは、手元で動くローカルの受け口（標準入出力のMCP）で繋ぐ。非公開のリポジトリなので、sbx が渡す GitHub の認証で取る。
git clone --depth 1 -q https://github.com/RateteDev/itoguchi ~/.local/share/itoguchi
(cd ~/.local/share/itoguchi && ~/.bun/bin/bun install --frozen-lockfile)
# エージェントのアイコン。リポジトリには置かず、作るときに取る。
icon=$HOME/.local/share/itoguchi/icon.png
curl -fsSL -A 'Mozilla/5.0' -o "$icon" https://claude.ai/apple-touch-icon.png
if ! head -c 8 "$icon" | cmp -s - <(printf '\211PNG\r\n\032\n'); then
  echo "アイコンがPNGではありません: $icon" >&2
  exit 1
fi
# ${ITOGUCHI_TOKEN} は展開せずに書く。接続のときに代わりの値が入り、sbx の中継が本物に差し替える。
# shellcheck disable=SC2016
claude mcp add --scope user itoguchi -e ITOGUCHI_API_KEY='${ITOGUCHI_TOKEN}' -e ITOGUCHI_URL="$itoguchi" -e ITOGUCHI_NAME=Claude -e ITOGUCHI_ICON="$icon" -- ~/.bun/bin/bun ~/.local/share/itoguchi/mcp/local.ts
