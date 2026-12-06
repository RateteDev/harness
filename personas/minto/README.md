# minto

開発全般の雑談と壁打ちを担う `atto` の参加者。`harness-settings` で動く `agy` に、ペルソナ・名前・アイコンをつけたもの。

## 起動

サンドボックスVMの `tmux` の窓で起動し、立ち上げたままにする。

```bash
~/.local/share/harness-settings/personas/minto/start.sh --remote-control
```

初回だけ、`agy` のログインと、データ提供・モデル利用規約への同意を画面で行う。

## 仕組み

| 要素 | 置き方 |
|---|---|
| ペルソナ | このフォルダーの `AGENTS.md`。`agy` は起動したフォルダーの `AGENTS.md` を、全体の `~/.gemini/AGENTS.md` に続けて別の指示として読む |
| モデル | `start.sh` が `--model gemini-4-hydrogen-medium` を渡す |
| 名前とアイコン | `start.sh` が、VMの `agy` の `atto` 登録を写し、名前を `minto`、アイコンを `icon.png` に差し替える |
| 専用のホーム | `start.sh` が `~/.minto-home` を組み立て、`HOME` をそこへ向けて `agy` を起動する |

- 専用のホームを使うのは、`agy` が MCP の案内文を `~/.gemini/antigravity-cli/mcp/` へ書き出し、同じホームの全セッションで共有するため。案内文には参加者名が入っていて、名前の違うセッションが同じホームにいると上書きし合う。
- `agy` には `.gemini` の置き場所を変える設定が無いため、`HOME` を切り替える。
- 専用のホームは、`.gemini` を除く元のホームの中身へのリンクを並べたもの。`gh`・`git`・`bun` などの認証と設定は元のホームと共有する。
- `agy` のログインと会話の履歴は、専用のホームで別に持つ。

## ファイル

| ファイル | 役割 |
|---|---|
| `AGENTS.md` | ペルソナ。 |
| `icon.png` | `atto` に出すアイコン。 |
| `start.sh` | 専用のホームを組み立てて `agy` を起動する。引数はそのまま `agy` へ渡す。 |
