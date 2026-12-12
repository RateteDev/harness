#!/bin/bash
# VM 内で tmux セッション rc を立ち上げ、必要な agy エージェントを一括起動する。
set -euo pipefail

session="rc"
workdir="${HOME}/workspace"
with_agy_claude=0
restart=0
wait_prompt="atto の案内文に従って、スレッド指定なし（全スレッド対象）の待ち受けをバックグラウンドで開始し、メンションが来るまで待機してください。起動時点で未読のメンションがあれば先に確認して各スレッドへ返信し、読み取り後はすぐに待ち受けを張り直してください。以降はメンション通知で起きるたびに、該当スレッドを読んで返信し、必ず全スレッド待ち受けを張り直してから短くターンを終えてください。"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --session)
      session="${2:?--session に値が必要です}"
      shift 2
      ;;
    --with-agy-claude)
      with_agy_claude=1
      shift
      ;;
    --restart)
      restart=1
      shift
      ;;
    *)
      echo "不明なオプションです: $1" >&2
      exit 1
      ;;
  esac
done

mkdir -p "$workdir"
export PATH="$HOME/.local/share/sandbox-vm/bin:$HOME/.bun/bin:$HOME/.cargo/bin:/usr/local/go/bin:$HOME/.local/bin:$PATH"

if [ "$restart" -eq 1 ] && tmux has-session -t "$session" 2>/dev/null; then
  tmux kill-session -t "$session"
fi

if tmux has-session -t "$session" 2>/dev/null; then
  echo "tmux セッション '$session' は既に起動しています。"
  tmux list-windows -t "$session"
  exit 0
fi

bin="$HOME/.local/share/sandbox-vm/bin"
personas="$HOME/.local/share/harness/personas"

tmux new-session -d -s "$session" -n agy -x 200 -y 50 -c "$workdir" \
  "$bin/agy --remote-control"

tmux new-window -t "$session" -n minto -c "$personas/minto" \
  "$personas/minto/start.sh --remote-control -i $(printf %q "$wait_prompt")"

tmux new-window -t "$session" -n work -c "$personas/work" \
  "$personas/work/start.sh --remote-control -i $(printf %q "$wait_prompt")"

if [ "$with_agy_claude" -eq 1 ]; then
  tmux new-window -t "$session" -n agy-claude -c "$workdir" \
    "$bin/agy-claude --remote-control"
fi

tmux select-window -t "$session:0"
tmux list-windows -t "$session"
