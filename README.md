<p align="center">
  <br>
  <br>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/logo-light.svg">
    <img src="assets/logo-light.svg" alt="harness-settings のロゴ" width="288">
  </picture>
  <br>
</p>
<p align="center">
  <a href="#構成"><img src="https://img.shields.io/badge/harness-Claude%20Code%20%2F%20agy-4f46e5" alt="対象ハーネス: Claude Code / agy"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2EA44F" alt="ライセンス: MIT"></a>
</p>
<p align="center">
  日本語 ・ <a href="docs/readme/README.en.md">English</a>
</p>
<br/>

# harness-settings

Claude Code と Antigravity CLI（`agy`）で共通の行動規範・スキル・環境設定・安全フックを重複なく合成して運用する設定リポジトリ。

- 🧩 `global/`・`environments/`・`personas/` の3層で共通ルールと環境・役割ごとの差分を分離
- 🔗 シンボリックリンクと `SessionStart` フック（`git pull`）で複数ハーネスの設定を最新へ同期
- 🛡️ `PreToolUse` フックとツール制限で危険なコマンドや不要な対話機能を遮断
- 🔐 API キー等の秘密情報はリポジトリに置かずホスト側の `sbx secret` から注入

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/overview-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/overview-light.svg">
  <img src="assets/overview-light.svg" alt="global・environments・personas の3層設定をシンボリックリンクと SessionStart フックで Claude Code と Antigravity CLI（agy）へ合成・同期する全体構成図。秘密鍵はリポジトリ外の sbx secret へ分離する。">
</picture>

## 構成

| ディレクトリ | 内容 |
|---|---|
| [`global/`](global/system-prompt.md) | 共通システムプロンプトと16個の規約・開発スキル |
| [`environments/`](environments/sandbox-vm/README.md) | 環境別のプロンプト・設定・安全ガード（[sandbox-vm](environments/sandbox-vm/README.md) ・ [windows](environments/windows/environment-prompt.md)） |
| [`personas/`](personas/minto/README.md) | 役割別のペルソナ定義と起動スクリプト（[`@minto`](personas/minto/README.md) ・ [`@win`](personas/win/AGENTS.md)） |

## 使い方

VM テンプレートの構築手順は [sandbox-vm](environments/sandbox-vm/README.md) にまとめている。
壁打ち用ペルソナの起動手順は [minto](personas/minto/README.md) にまとめている。

```sh
# ホストでリポジトリを取得する（初回のみ）
git clone --depth 1 https://github.com/RateteDev/harness-settings
# サンドボックス VM のベーステンプレートを作成する
bash harness-settings/environments/sandbox-vm/template-create.sh
# VM 内で @minto ペルソナを Remote Control 付きで起動する
~/.local/share/harness-settings/personas/minto/start.sh --remote-control
```

## 注意点

- API キーやトークンはリポジトリに含めずホスト側の `sbx secret` で注入する。
- `environments/windows/` は公開前提で端末固有パスやセットアップスクリプトを置かず `environment-prompt.md` のみを管理する。
- `SessionStart` フックは `git pull --ff-only` で最新へ追従するためローカルに未コミットの変更があると同期をスキップする。
- サンドボックス VM を破棄すると手元のファイルと会話履歴は消えるため残したい成果は GitHub へ push する。

## ライセンス

[MIT License](LICENSE)
