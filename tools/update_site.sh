#!/bin/sh
# incoming/ に置いた新しいデータを足して、サイトのデータを作り直し、GitHub に上げる。
set -e
cd "$(dirname "$0")/.."
if ls incoming/* >/dev/null 2>&1; then python3 tools/ingest.py incoming/*; fi
python3 tools/build.py raw site/data | tail -1
python3 tools/make_index.py >/dev/null
# 翌日の狙い台・期待値表（5分ほど）。失敗しても台データの更新は止めない
python3 tools/ai/ai.py raw site/data/ai 2>&1 | grep -v Warning | tail -1 || echo "狙い台の計算に失敗"
rm -rf incoming
git add -A raw site sync_state.json
if git diff --cached --quiet; then echo "変更なし"; exit 0; fi
LAST=$(python3 -c "import json;print(json.load(open('site/data/index.json'))['days'][-1])")
git commit -q -m "台データを ${LAST} まで更新

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push -q origin HEAD
echo "更新: ${LAST} まで"
