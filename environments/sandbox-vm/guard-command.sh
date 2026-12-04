#!/bin/bash
set -euo pipefail

payload=$(cat)
if jq -e '.toolCall' >/dev/null 2>&1 <<<"$payload"; then
  harness="agy"
  cmd=$(jq -r '.toolCall.args.CommandLine // ""' <<<"$payload")
else
  harness="claude"
  cmd=$(jq -r '.tool_input.command // ""' <<<"$payload")
fi

reason=""
if grep -qE '(^|[;&|[:space:]])cloudflared([[:space:]]|$)' <<<"$cmd"; then
  reason="VMからcloudflared(7844番ポート)は遮断されるため使えません。VM内の開発サーバーをホストから開くときはホスト側で sbx ports を使ってください。"
elif grep -qE '(^|[;&|[:space:]])pkill([[:space:]]+[^;&|]*)?[[:space:]]+-[a-zA-Z]*f' <<<"$cmd"; then
  reason="pkill -f は他の待ち受け通信や自身を巻き込んで落とすため禁止です。止める対象は PID で指定してください。"
fi

if [ -n "$reason" ]; then
  if [ "$harness" = "agy" ]; then
    jq -nc --arg reason "$reason" '{decision:"deny",reason:$reason}'
  else
    jq -nc --arg reason "$reason" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$reason}}'
  fi
elif [ "$harness" = "agy" ]; then
  printf '%s' '{"decision":"allow"}'
fi
