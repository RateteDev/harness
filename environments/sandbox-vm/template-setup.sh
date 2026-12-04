#!/bin/bash
# テンプレートを作るときに、VMの中で1回動く。道具とClaude Codeを入れ、システムプロンプト・スキル・MCPサーバーを設定する。
set -euo pipefail
repo="$(cd "$(dirname "$0")/../.." && pwd)"
atto=https://itoguchi.ratete.dev

sudo apt-get update -qq
sudo apt-get install -y -qq build-essential ffmpeg zip sqlite3 git-lfs
git lfs install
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
# 既定のシステムプロンプトの代わりに渡すファイル。下のラッパーが --system-prompt-file で指す。
(cat "$repo/global/system-prompt.md"; echo; cat "$repo/environments/sandbox-vm/environment-prompt.md") > ~/.claude/system-prompt.md
cp -r "$repo/global/skills" ~/.claude/skills
# このVMはサンドボックスなので、権限の確認は設定で省く。
cp "$repo/environments/sandbox-vm/claude/settings.json" ~/.claude/settings.json
# システムプロンプトを既定のものから差し替える設定項目は無く、起動オプションでしか指定できない。
# 本物の claude は更新で差し替わるため置き換えず、PATH の先頭に置くラッパーが、毎回オプションを足して呼ぶ。
# サブコマンドの前に置いても受け付けられるので、claude mcp などにもそのまま通る。
# 呼ばれるのは bash だけで、絶対パスで本物を呼べばこの指定は外れる。
mkdir -p ~/.local/share/sandbox-vm/bin ~/.local/share/sandbox-vm/hooks
cp "$repo/environments/sandbox-vm/guard-command.sh" ~/.local/share/sandbox-vm/hooks/guard-command.sh
chmod +x ~/.local/share/sandbox-vm/hooks/guard-command.sh
cat > ~/.local/share/sandbox-vm/bin/claude <<'SH'
#!/bin/bash
exec "$HOME/.local/bin/claude" --system-prompt-file "$HOME/.claude/system-prompt.md" "$@"
SH
chmod +x ~/.local/share/sandbox-vm/bin/claude
# shellcheck disable=SC2016
echo 'export PATH="$HOME/.local/share/sandbox-vm/bin:$PATH"' | sudo tee -a /etc/sandbox-persistent.sh
# sbx は、GitHub の秘密情報の有無にかかわらず、GH_TOKEN に固定のプレースホルダーを入れる。入れない設定は見つからなかった。
# gh は GH_TOKEN を保存済みのログインより優先するため、VMの中で gh auth login したトークンが使われなくなる。そこで最初に外す。
echo 'unset GH_TOKEN GITHUB_TOKEN' | sudo tee -a /etc/sandbox-persistent.sh
# atto へは、手元で動くローカルの受け口（標準入出力のMCP）で繋ぐ。
git clone --depth 1 -q https://github.com/RateteDev/atto ~/.local/share/atto
(cd ~/.local/share/atto && ~/.bun/bin/bun install --frozen-lockfile)
# エージェントのアイコン。リポジトリには置かず、作るときに取る。
icon=$HOME/.local/share/atto/icon.png
curl -fsSL -A 'Mozilla/5.0' -o "$icon" https://claude.ai/apple-touch-icon.png
if ! head -c 8 "$icon" | cmp -s - <(printf '\211PNG\r\n\032\n'); then
  echo "アイコンがPNGではありません: $icon" >&2
  exit 1
fi
# ${ITOGUCHI_TOKEN} は、sbx の秘密情報の名前で、展開せずに書く。接続のときに代わりの値が入り、sbx の中継が本物に差し替える。
# shellcheck disable=SC2016
claude mcp add --scope user atto -e ATTO_API_KEY='${ITOGUCHI_TOKEN}' -e ATTO_URL="$atto" -e ATTO_NAME=Claude -e ATTO_ICON="$icon" -- ~/.bun/bin/bun ~/.local/share/atto/agents/mcp/local.ts
"$repo/environments/sandbox-vm/agy-setup.sh"
