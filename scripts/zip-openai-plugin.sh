#!/usr/bin/env bash
# The ZIP for OpenAI's plugin portal (platform.openai.com/plugins → Create plugin → With MCP): plugins/openai, with the
# manifest at the ZIP's root. Writes build/flinger-openai-plugin.zip.
set -euo pipefail
cd "$(dirname "$0")/.."
out="$PWD/build/flinger-openai-plugin.zip"
mkdir -p build && rm -f "$out"
(cd plugins/openai && zip -qr "$out" . -x '.*' -x '*/.*' -x '*__pycache__*' -x '*.pyc')
unzip -l "$out" | tail -1
echo "$out"
