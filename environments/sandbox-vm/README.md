# sandbox-vm

Docker Sandboxes（`sbx`）向けベーステンプレート `sandbox-vm-base:latest` の構成。

## 全体構成

![sandbox-vm 全体構成図](assets/architecture.svg)

## 処理フロー

![sandbox-vm 処理フロー図](assets/flow.svg)

## 初回設定

テンプレートから VM を作成した直後は認証情報と Git のユーザー設定が入っていない。
VM 内で次の手順を 1 回実行する。

1. **Claude Code**：`claude` を起動してログインする。
2. **Antigravity CLI**：`agy` を起動してログインしデータ提供とモデル利用規約の画面に同意する。
3. **GitHub と Git**：未設定のままコミットすると `agent <agent@dev.dev.docker.internal>` になるため `gh auth login` に続けて設定する。

```sh
# GitHub CLI でログインする
gh auth login
# Git のコミット作者名を設定する
git config --global user.name "$(gh api user --jq '.login')"
# Git の noreply メールアドレスを設定する
git config --global user.email "$(gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"')"
```

## 同梱ツール

| 種類 | 内容 |
|---|---|
| 言語・実行環境 | Bun・Node.js（LTS）・Rust（`rustfmt` / `clippy`）・Go |
| 一般ツール | `build-essential`・`ffmpeg`・`zip`・`sqlite3`・`git-lfs` |
| ブラウザ操作 | `agent-browser` |
| Claude Code | 本体・システムプロンプト・スキル・`claude/settings.json`・ラッパー |
| Antigravity CLI | `agy` 本体・スキル・`agy/settings.json`・`agy/hooks.json`・指示ファイル |
| atto | ローカル MCP サーバー・エージェント用アイコン |
| hakoniwa | ローカル MCP サーバー |

API キーは VM 内に保存しない。
ホスト側で `sbx secret set-custom` を実行して `ATTO_TOKEN`（宛先 `atto.ratete.dev`）と `HAKONIWA_TOKEN`（宛先 `hakoniwa.ratete.dev`）を登録しておく。
VM にはダミーの環境変数だけが渡され通信経路上のプロキシが本物のキーへ差し替える。
環境変数は VM 作成時に固定されるため秘密情報を追加・変更したときは VM を作り直す。

- システムプロンプトは `global/system-prompt.md` の末尾に `environment-prompt.md` を結合して生成する。
- スキルとフックは `~/.local/share/harness` へのシンボリックリンクとして共有する。
- `SessionStart` フック（Claude Code の `startup` / `clear` / `compact` と `agy` のセッション開始）が `git pull` で最新設定へ追従する。
- Claude Code にはシステムプロンプトを差し替える設定項目が無いためラッパー経由で起動オプションを渡す。
- 権限確認のスキップは `claude/settings.json` の `permissions.defaultMode` で設定する。
- 質問・プランモード・スケジュール実行・worktree・通知・デザイン同期など VM で使わないツールは `permissions.deny` で無効化する。
- 同梱スキルのうち不要なものは `skillOverrides` で `off` にする。
- `verify` はテスト実行やリポジトリへのスキル自動生成を前提とするため運用方針と合わない。

## Antigravity CLI（agy）

Claude Code に近い挙動となるよう `agy-setup.sh` で設定する。
ログインは VM ごとに手動で行う。

| Claude Code の設定 | agy での扱い |
|---|---|
| 権限確認 | `agy/settings.json` の `toolPermission`（`always-proceed`）・`allowNonWorkspaceAccess`・`agentMode`（`accept-edits`）で設定する（`deny` ルールは有効） |
| ツール制限 | `agy/hooks.json` の `PreToolUse` で `ask_question` と `schedule` を拒否する（権限ルールにツール単位の指定が無いため） |
| プロンプト | `~/.gemini/AGENTS.md` を `~/.claude/system-prompt.md` へのシンボリックリンクにして追加指示として読み込ませる |
| スキル共有 | `~/.gemini/config/skills` を `~/.local/share/harness/global/skills` へのシンボリックリンクにして共有する |
| 自動同期 | `agy/hooks.json` の `SessionStart` で `sync-harness.sh` を実行して最新へ同期する |
| 画面表示 | `showTips` と `showFeedbackSurvey` を `false` に設定する |
| 信頼設定 | `trustedWorkspaces` に `/home/agent/workspace` を登録して確認を省く |
| atto 接続 | `agy mcp add` で MCP 名を `Gemini` として登録しテンプレート作成時に Google 公式 PNG アイコンを取得する |
| 署名設定 | 標準で署名が付かないため設定不要 |
| 自動コンテキスト圧縮の上限 | 該当する設定項目は無いため上限到達時に自動圧縮される |
| 内蔵スキル | 個別無効化の設定は無いためプラグイン単位で無効化する |

- データ提供とモデル利用規約への同意は初回ログイン時に画面で選択するためテンプレートに含めない。
- 常駐型の `agy remote-control start` は VM に systemd のユーザーバスが無いため使えない。
- Remote Control を使う場合は tmux のウィンドウ内で `agy --remote-control` を起動する。
- `agy` の各エージェントは共通ランチャー `agy-launch` により `~/.agy-homes/<name>` へホームを分離して起動する（`agy` は `gemini`、`agy-claude` は `claude`、各ペルソナは専用名）。
- `agy` で Claude モデルを `@Claude` として使う場合は `agy-claude`（例：`agy-claude --remote-control`）を起動する。`ATTO_NAME=Claude` と既定モデル `Claude Opus 5.5 (High)`（UI や `/model` から変更可能）を設定する。

## ファイル

| ファイル | 役割 |
|---|---|
| `template-create.sh` | ホスト側でベーステンプレートを作成 |
| `template-setup.sh` | VM 内で 1 回実行してツール群を導入 |
| `agy-setup.sh` | `agy` を導入・設定（単体実行も可能） |
| `agy-launch` | `~/.agy-homes/<name>` へホームを分離して `agy` を起動する共通ランチャー |
| `agy-wrapper` | `@Gemini` 用に `~/.agy-homes/gemini` 経由で `agy` を起動するラッパー |
| `agy-claude` | `@Claude` 用に `~/.agy-homes/claude` 経由で `agy` を起動（既定モデル `Claude Opus 5.5 (High)`） |
| `sync-harness.sh` | `SessionStart` で `git pull` 同期 |
| `environment-prompt.md` | プロンプト末尾へ結合する実行環境定義 |
| `guard-command.sh` | `cloudflared`・`pkill -f` を拒否するフック |
| `claude/settings.json` | VM 内の `~/.claude/settings.json` 設定 |
| `agy/` | `agy` の設定ファイルとフック定義 |
