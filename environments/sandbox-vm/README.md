# sandbox-vm

サンドボックスVM（sbx）の元になるテンプレート `sandbox-vm-base:latest` の構成。

## 全体構成

![sandbox-vm 全体構成図](assets/architecture.svg)

## 処理フロー

![sandbox-vm 処理フロー図](assets/flow.svg)

## VM作成後の初回設定

テンプレートから VM を作った直後は、認証情報と Git 作者設定が入っていないため、VM 内で次の手順を 1 回行う。

1. **Claude Code**：`claude` を起動してログインする。
2. **Antigravity CLI**：`agy` を起動してログインし、データ提供とモデル利用規約の画面に同意する。
3. **GitHub と Git のコミット作者**：VM 作成直後の `~/.gitconfig` には `user.name`・`user.email` が無く、未設定のままコミットすると `agent <agent@dev.dev.docker.internal>` になる。`gh auth login` に続けて設定する。

```bash
gh auth login
git config --global user.name "$(gh api user --jq '.login')"
git config --global user.email "$(gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"')"
```

## VM内にデフォルトで用意する道具

| 種類 | 内容 |
|---|---|
| 言語・実行環境 | Bun、Node.js（LTS）、Rust（rustfmt・clippy）、Go |
| 一般の道具 | build-essential、ffmpeg、zip、sqlite3、git-lfs |
| ブラウザ操作 | agent-browser |
| Claude Code | 本体、システムプロンプト、スキル、`claude/settings.json`、`claude` のラッパー |
| Antigravity CLI | `agy` 本体、スキル、`agy/settings.json`、`agy/hooks.json`、システムプロンプトの指示ファイル、`agy` のラッパー |
| atto | ローカルの受け口（MCP）、エージェントのアイコン |

- システムプロンプトは、`global/system-prompt.md` に `environment-prompt.md` を続けたもの。
- システムプロンプト・スキル・フック・設定は `~/.local/share/harness-settings` のクローンから反映する。会話途中のプロンプトキャッシュ切れを防ぐため常時監視は行わず、`claude`・`agy` の起動時と会話の切れ目（Claude Code の `clear`・`compact`、`agy` の新規会話開始）でのみ `main` を取得して更新する。
- ラッパーは、起動前の設定同期と Claude Code へのシステムプロンプト指定を担う。
- 権限の確認は、`claude/settings.json` の `permissions.defaultMode` で省く。
- 質問・プランモード・予約・worktree・通知・デザイン同期など、VMで使わないツールは、同じファイルの `permissions.deny` で外す。
- 同梱のスキルのうち、VMで使わないものは `skillOverrides` で `off` にする。`verify` は、テストを走らせない方針と、リポジトリへスキルを自動で書く指示を持つため、運用と合わない。

## Antigravity CLI（agy）

Claude Code の設定に近いものを、`agy-setup.sh` で入れる。ログインは、VMごとに手で行う。

| Claude Code の設定 | agy での扱い |
|---|---|
| 権限の確認を省く | `agy/settings.json` の `toolPermission`（`always-proceed`）、`allowNonWorkspaceAccess`、`agentMode`（`accept-edits`）。起動オプション `--dangerously-skip-permissions` と同じではなく、`deny` ルールは効く |
| 質問・予約のツールを外す | `agy/hooks.json` の `PreToolUse` が `ask_question` と `schedule` を拒否する。権限ルールにはツールを指す書き方が無い |
| システムプロンプトの差し替え | 差し替える設定は無い。`~/.gemini/AGENTS.md` を `~/.claude/system-prompt.md` へのリンクにし、内蔵のプロンプトへ追加で読ませる |
| グローバルスキルの共有 | `~/.gemini/config/skills` を `~/.local/share/harness-settings/global/skills` へのリンクにし、Claude Code と同じスキル一式を読む |
| 設定・スキルの自動追従 | `agy` のラッパー起動時と `SessionStart` フックで `sync-harness-settings.sh` を実行し、会話の切れ目で最新へ追従する（`compact` や `clear` 単体のフックイベントは無い） |
| 通知や提案などの画面の余計な表示 | `showTips`、`showFeedbackSurvey` を `false` にする |
| 作業フォルダーを信頼する確認 | `trustedWorkspaces` に `~/workspace` を入れて省く |
| atto への接続 | `agy mcp add` で登録する。名前は `Gemini`、アイコンは、Gemini のページが `rel="icon"` で指す Google 配信の PNG を、作るときに取る |
| コミットなどの署名を空にする | 署名は付かないため、設定は無い |
| 自動圧縮の窓 | 該当する設定は無い。会話は上限に近づくと自動で圧縮される |
| 同梱スキルを外す | 個別に外す設定は無い。プラグイン単位でしか外せない |

- データ提供の同意と、モデルの利用規約への同意は、最初のログインのときに、画面で選ぶ。テンプレートには含めない。
- 常駐の `agy remote-control start` は、VMに systemd のユーザーバスが無く、使えない。Remote Control は `agy --remote-control` を tmux の窓で動かす。

## ファイル

| ファイル | 役割 |
|---|---|
| `template-create.sh` | ホストで動き、テンプレートを作る。 |
| `template-setup.sh` | VMの中で1回動き、上の道具を入れる。 |
| `agy-setup.sh` | `template-setup.sh` から呼ばれ、`agy` を入れて設定する。単独でも動く。 |
| `sync-harness-settings.sh` | 起動時や会話の切れ目に `harness-settings` の `main` を取得し、プロンプト・スキル・設定・フックを両ハーネスへ反映する。 |
| `environment-prompt.md` | 実行環境の説明。システムプロンプトに入る。 |
| `guard-command.sh` | `cloudflared` と `pkill -f` を実行前に拒否する共通の `PreToolUse` フック。 |
| `claude/settings.json` | VMの `~/.claude/settings.json` になる設定。 |
| `agy/` | `agy` の設定とフック。 |
