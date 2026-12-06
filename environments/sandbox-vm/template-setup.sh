#!/bin/bash
set -euo pipefail
repo="$(cd "$(dirname "$0")/../.." && pwd)"
target="$HOME/.local/share/harness-settings"
atto=https://atto.ratete.dev
hakoniwa=https://hakoniwa.ratete.dev

if [ "$repo" != "$target" ]; then
  mkdir -p "$(dirname "$target")"
  rm -rf "$target"
  cp -a "$repo" "$target"
fi

sudo apt-get update -qq
sudo apt-get install -y -qq build-essential ffmpeg zip sqlite3 git-lfs
git lfs install
curl -fsSL https://bun.sh/install | bash
curl -fsSL https://sh.rustup.rs | sh -s -- -y --profile minimal --component rustfmt,clippy
node=$(curl -fsSL https://nodejs.org/dist/index.json | jq -r '[.[] | select(.lts)][0].version')
curl -fsSL "https://nodejs.org/dist/$node/node-$node-linux-x64.tar.xz" | sudo tar -xJ -C /usr/local --strip-components=1 --exclude='*.md' --exclude=LICENSE
go=$(curl -fsSL 'https://go.dev/VERSION?m=text' | head -1)
curl -fsSL "https://go.dev/dl/$go.linux-amd64.tar.gz" | sudo tar -xz -C /usr/local
printf '%s\n' 'export PATH="$HOME/.bun/bin:$HOME/.cargo/bin:/usr/local/go/bin:$PATH"' | sudo tee -a /etc/sandbox-persistent.sh
sudo npm install --global --silent agent-browser
agent-browser install --with-deps

curl -fsSL https://claude.ai/install.sh | bash
mkdir -p "$HOME/.claude" "$HOME/.local/share/sandbox-vm/bin" "$HOME/.local/share/sandbox-vm/hooks"
(cat "$target/global/system-prompt.md"; echo; cat "$target/environments/sandbox-vm/environment-prompt.md") > "$HOME/.claude/system-prompt.md"
ln -sfn "$target/global/skills" "$HOME/.claude/skills"
cp "$target/environments/sandbox-vm/claude/settings.json" "$HOME/.claude/settings.json"
chmod +x "$target/environments/sandbox-vm/guard-command.sh" "$target/environments/sandbox-vm/sync-harness-settings.sh"
ln -sfn "$target/environments/sandbox-vm/guard-command.sh" "$HOME/.local/share/sandbox-vm/hooks/guard-command.sh"
ln -sfn "$target/environments/sandbox-vm/sync-harness-settings.sh" "$HOME/.local/share/sandbox-vm/hooks/sync-harness-settings.sh"

cat > "$HOME/.local/share/sandbox-vm/bin/claude" <<'SH'
#!/bin/bash
exec "$HOME/.local/bin/claude" --system-prompt-file "$HOME/.claude/system-prompt.md" "$@"
SH
chmod +x "$HOME/.local/share/sandbox-vm/bin/claude"
printf '%s\n' 'export PATH="$HOME/.local/share/sandbox-vm/bin:$PATH"' | sudo tee -a /etc/sandbox-persistent.sh
printf '%s\n' 'unset GH_TOKEN GITHUB_TOKEN' | sudo tee -a /etc/sandbox-persistent.sh

git clone --depth 1 -q https://github.com/RateteDev/atto "$HOME/.local/share/atto"
(cd "$HOME/.local/share/atto" && "$HOME/.bun/bin/bun" install --frozen-lockfile)
icon="$HOME/.local/share/atto/icon.png"
curl -fsSL -A 'Mozilla/5.0' -o "$icon" https://claude.ai/apple-touch-icon.png
if ! head -c 8 "$icon" | cmp -s - <(printf '\211PNG\r\n\032\n'); then
  echo "アイコンがPNGではありません: $icon" >&2
  exit 1
fi
claude mcp add --scope user atto -e ATTO_API_KEY='${ATTO_TOKEN}' -e ATTO_URL="$atto" -e ATTO_NAME=Claude -e ATTO_ICON="$icon" -- "$HOME/.bun/bin/bun" "$HOME/.local/share/atto/agents/mcp/local.ts"
git clone --depth 1 -q https://github.com/RateteDev/hakoniwa "$HOME/.local/share/hakoniwa"
(cd "$HOME/.local/share/hakoniwa" && "$HOME/.bun/bin/bun" install --frozen-lockfile)
claude mcp add --scope user hakoniwa -e HAKONIWA_API_KEY='${HAKONIWA_TOKEN}' -e HAKONIWA_URL="$hakoniwa" -- "$HOME/.bun/bin/bun" "$HOME/.local/share/hakoniwa/apps/mcp/src/index.ts"
"$target/environments/sandbox-vm/agy-setup.sh"
