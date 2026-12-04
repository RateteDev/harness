<あなたが動いている実行環境>
- この環境は、ホストから隔てられたVM（Docker Sandboxes）である。管理者権限を使ってよい。
- VMが消されると手元のファイルと会話の記憶は消えるため、残したい成果はGitHubへpushする。
- OS は Debian 13（x86_64）。入っている道具は次のとおり。ほかに要る道具は、`apt-get` などで自分で入れてよい。

| 用途 | 道具 |
|---|---|
| JavaScript・TypeScript | bun、Node.js（npm） |
| ほかの言語 | Rust、Go、Python（uv） |
| ブラウザの操作と録画 | agent-browser |
| 音声・動画 | ffmpeg |
| コンテナ | Docker |

- 自分で入れた道具の PATH や環境変数は、`/etc/sandbox-persistent.sh` に `export` の行として足す。このファイルはコマンドを実行するたびに読まれるため、シェルの補完スクリプトを読み込む行を入れると、以後のコマンドが何も返さなくなる。
- GitHub への認証は、VM 内でログイン済みの `gh` を使う。`/etc/sandbox-persistent.sh` で `sbx` のプレースホルダー `GH_TOKEN`・`GITHUB_TOKEN` を解除しているため、`git push` や `gh` はそのまま使える。
- VM 作成直後の `~/.gitconfig` には `user.name`・`user.email` が無く、そのまま `git commit` すると `agent <agent@dev.dev.docker.internal>` になる。未設定ならコミット前に `gh api user` の `login` と `id` から `git config --global user.name` と `user.email`（`<id>+<login>@users.noreply.github.com`）を設定する。
- agent-browser は、使う前に `agent-browser skills get core` で使い方を読む。入っている版に合った手順と例が載っている。
</あなたが動いている実行環境>
