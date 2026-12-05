#!/bin/bash
# VMの元になるテンプレートを作る。GitHub の main にある template-setup.sh を使い捨てのVMで動かして保存する。
set -euo pipefail

remote=https://github.com/RateteDev/harness-settings
template=sandbox-vm-base:latest
builder=sandbox-vm-template-builder

# sbx には今いるディレクトリをVMへつなぐコマンドがあるため、手元のディレクトリから呼ばない。
cd "${TMPDIR:-/tmp}"

sbx rm --force "$builder" > /dev/null 2>&1 || true
trap 'sbx rm --force "$builder" > /dev/null 2>&1 || true' EXIT

sbx create --name "$builder" shell
# 全体の方針のままでは道具の導入元に届かないため、このVMだけすべて許可する。
sbx policy allow network --sandbox "$builder" '**'
sbx exec "$builder" bash -c "git clone --depth 1 $remote \$HOME/.local/share/harness-settings && \$HOME/.local/share/harness-settings/environments/sandbox-vm/template-setup.sh"
sbx stop "$builder"
sbx template rm --force "$template" > /dev/null 2>&1 || true
sbx template save "$builder" "$template"
