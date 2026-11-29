# hako

サンドボックスVM（sbx）の元になるテンプレート `hako-base:latest` を作る。
道具（Bun・Rust・Node.js・Go・agent-browser など）、Claude Code、システムプロンプト、スキル、Itoguchi のローカルの受け口（MCP）を入れる。

## テンプレートを作る

ホストで次を実行する。
GitHub の `main` にある `install.sh` を、使い捨てのVMで動かして保存するため、変更は先に push しておく。

```sh
cd ~/own/harness-settings && bun environments/hako/hako.ts template
```

## VMを作る

```sh
sbx create --name <名前> -t hako-base:latest shell
sbx policy allow network --sandbox <名前> '**'
```

VMの中では、`claude` を引数なしで起動すればよい。
ラッパー（`~/.local/share/hako/bin/claude`）が、毎回 `--permission-mode bypassPermissions` と `--system-prompt-file ~/.claude/system-prompt.md` を足して、本物の `~/.local/bin/claude` を呼ぶ。
このVMはサンドボックスなので、権限の確認を省く起動にそろえている。

## ファイル

| ファイル | 役割 |
|---|---|
| `hako.ts` | テンプレートを作る入口。 |
| `install.sh` | VMの中で1回動き、道具・設定・`claude` のラッパーを入れる。 |
| `environment.md` | 実行環境の説明。`global/system-prompt.md` に続けて `~/.claude/system-prompt.md` に入る。 |

Itoguchi のアイコンはリポジトリに置かず、`install.sh` が `https://claude.ai/apple-touch-icon.png` から取る。
取れないとき、または PNG でないときは、テンプレートの作成が失敗する。
