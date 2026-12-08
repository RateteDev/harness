# minto

開発全般の雑談や設計の壁打ちを担当する `atto` エージェント。
VM 上の `agy` に専用の `AGENTS.md`・参加者名・アイコンを組み合わせて動かす。

## 起動

サンドボックス VM の tmux ウィンドウ内で起動して常駐させる。

```sh
# 専用ホームを構築して Remote Control 付きで @minto を起動する
~/.local/share/harness/personas/minto/start.sh --remote-control
```

専用ホームを使うため初回起動時のみ VM 本体とは別に `agy` のログインと利用規約同意が必要になる。
起動直後は待機状態に入らないため毎回最初の入力として次を送信して待ち受けを開始させる。

```text
atto の案内文に従って、スレッド指定なしの待ち受けをバックグラウンドで張って待機を開始してください。
```

## 仕組み

| 要素 | 構成 |
|---|---|
| ペルソナ | このディレクトリの `AGENTS.md` を `~/.gemini/AGENTS.md` に続けて読み込む |
| モデル | `start.sh` が `--model gemini-4-hydrogen-medium` を指定する |
| 名前とアイコン | `start.sh` が VM 側の MCP 設定を複製して `atto` の名前を `minto`・アイコンを `icon.png` へ書き換える |
| 専用ホーム | `start.sh` が共通ランチャー `agy-launch` を呼び `~/.agy-homes/minto` へ `HOME` を切り替えて `agy` を起動する |

- `agy` は参加者名入りの MCP 案内ファイルを `~/.gemini/antigravity-cli/mcp/` に書き出して同一ホームの全セッションで共有するため他エージェントと設定が競合する。
- `agy` には `.gemini` の保存先を変更する設定が無いため `HOME` を `~/.agy-homes/minto` へ切り替えて分離している。
- `~/.agy-homes/minto` は `.gemini` と `.agy-homes` 以外のホームディレクトリ項目へシンボリックリンクを張るため `gh`・`git`・`bun` の認証と設定はそのまま共有される。
- `agy` 自体のログイン状態と会話履歴だけが専用ホーム側に独立して保存される。

## ファイル

| ファイル | 役割 |
|---|---|
| `AGENTS.md` | ペルソナ定義 |
| `icon.png` | `atto` 上で使うアイコン画像 |
| `start.sh` | 専用ホームを構築して `agy` を起動するスクリプト（引数はそのまま `agy` へ渡す） |
