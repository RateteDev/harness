# sandbox-vm

サンドボックスVM（sbx）の元になるテンプレート `sandbox-vm-base:latest` の構成。

## VM内にデフォルトで用意する道具

| 種類 | 内容 |
|---|---|
| 言語・実行環境 | Bun、Node.js（LTS）、Rust（rustfmt・clippy）、Go |
| 一般の道具 | build-essential、ffmpeg、zip、sqlite3 |
| ブラウザ操作 | agent-browser |
| Claude Code | 本体、システムプロンプト、スキル、`claude/settings.json`、`claude` のラッパー |
| Itoguchi | ローカルの受け口（MCP）、エージェントのアイコン |

- システムプロンプトは、`global/system-prompt.md` に `environment-prompt.md` を続けたもの。
- ラッパーは、システムプロンプトを差し替える設定項目が無いため、起動オプションで渡す。
- 権限の確認は、`claude/settings.json` の `permissions.defaultMode` で省く。
- 質問・プランモード・予約・worktree・通知・デザイン同期など、VMで使わないツールは、同じファイルの `permissions.deny` で外す。
- 同梱のスキルのうち、`simplify`・`code-review`・`run`・`verify` は、`skillOverrides` で `off` にする。`verify` は、テストを走らせない方針と、リポジトリへスキルを自動で書く指示を持つため。

## ファイル

| ファイル | 役割 |
|---|---|
| `template-create.sh` | ホストで動き、テンプレートを作る。 |
| `template-setup.sh` | VMの中で1回動き、上の道具を入れる。 |
| `environment-prompt.md` | 実行環境の説明。システムプロンプトに入る。 |
| `claude/settings.json` | VMの `~/.claude/settings.json` になる設定。 |
