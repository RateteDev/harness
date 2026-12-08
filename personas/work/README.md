# work

仕事に関する技術相談・設計壁打ち・調査整理を担当する `atto` エージェント。
個人開発や雑談とコンテキストを分離するため、専用の `AGENTS.md`・参加者名・アイコンで動かす。

## 起動

サンドボックス VM の tmux ウィンドウ内で起動して常駐させる。

```sh
# 専用ホームを構築して Remote Control 付きで @work を起動する
~/.local/share/harness/personas/work/start.sh --remote-control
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
| モデル | `agy-launch` が `settings.json` 未設定時のみ既定モデル `Claude Opus 5.5 (High)` を設定する（UI や `/model` から変更可能） |
| 名前とアイコン | `agy-launch` が VM 側の MCP 設定を複製して `atto` の名前を `work`・アイコンを `icon.png` へ書き換える |
| 専用ホーム | `start.sh` が共通ランチャー `agy-launch` を呼び `~/.agy-homes/work` へ `HOME` を切り替えて `agy` を起動する |

- このリポジトリは公開されているため、仕事の中身・案件名・社外秘情報は `AGENTS.md` や `<memory>` に含めない。

## ファイル

| ファイル | 役割 |
|---|---|
| `AGENTS.md` | ペルソナ定義 |
| `icon.png` | `atto` 上で使うアイコン画像 |
| `start.sh` | 共通ランチャー `agy-launch` 経由で `@work` を起動するスクリプト（引数はそのまま `agy` へ渡す） |
