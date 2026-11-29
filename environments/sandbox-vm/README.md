# sandbox-vm

サンドボックスVM（sbx）の元になるテンプレート `sandbox-vm-base:latest` を作る。
道具（Bun・Rust・Node.js・Go・agent-browser など）、Claude Code、システムプロンプト、スキル、Itoguchi のローカルの受け口（MCP）を入れる。

## テンプレートを作る

ホストで次を実行する。
GitHub の `main` にある `template-setup.sh` を、使い捨てのVMで動かして保存するため、変更は先に push しておく。

```sh
cd ~/own/harness-settings && bun environments/sandbox-vm/sandbox-vm.ts template
```

## VMを作る

```sh
sbx create --name <名前> -t sandbox-vm-base:latest shell
sbx policy allow network --sandbox <名前> '**'
```

VMの中では、`claude` を引数なしで起動すればよい。
ラッパー（`~/.local/share/sandbox-vm/bin/claude`）が、毎回 `--system-prompt-file ~/.claude/system-prompt.md` を足して、本物の `~/.local/bin/claude` を呼ぶ。
システムプロンプトを差し替える設定項目は無いため、起動オプションで渡している。
権限の確認は、`settings.json` の `permissions.defaultMode` で省く。このVMはサンドボックスだからである。

## ファイル

| ファイル | 役割 |
|---|---|
| `sandbox-vm.ts` | テンプレートを作る入口。 |
| `claude/settings.json` | VMの `~/.claude/settings.json` になる設定。 |
| `template-setup.sh` | VMの中で1回動き、道具・設定・`claude` のラッパーを入れる。 |
| `environment-prompt.md` | 実行環境の説明。`global/system-prompt.md` に続けて `~/.claude/system-prompt.md` に入る。 |

Itoguchi のアイコンはリポジトリに置かず、`template-setup.sh` が `https://claude.ai/apple-touch-icon.png` から取る。
取れないとき、または PNG でないときは、テンプレートの作成が失敗する。
