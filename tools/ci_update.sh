#!/bin/sh
# GitHub Actions 用の毎朝の更新: シートの続きの行を読む → 新しい行があればサイトのデータと狙い台を作り直して push。
set -e
cd "$(dirname "$0")/.."
rm -rf incoming
python3 tools/fetch_sheets.py
python3 tools/ingest.py incoming/*
rm -rf incoming
if git diff --quiet -- raw; then
  echo "新しい行なし（シートに前日分がまだ入っていない）"
  git checkout -- sync_state.json 2>/dev/null || true
  exit 0
fi
python3 tools/build.py raw site/data | tail -1
python3 tools/make_index.py >/dev/null
# 翌日の狙い台・期待値表（数分）。失敗しても台データの更新は止めない
python3 tools/ai/ai.py raw site/data/ai 2>&1 | grep -v Warning | tail -1 || echo "狙い台の計算に失敗"
git add -A raw site sync_state.json
LAST=$(python3 -c "import json;print(json.load(open('site/data/index.json'))['days'][-1])")
git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
  commit -q -m "台データを ${LAST} まで更新（自動）"
git push -q origin HEAD
echo "更新: ${LAST} まで"
python3 - <<'PY' || true
import json, sys
sys.path.insert(0, 'tools')
from build import STORES
s = json.load(open('site/data/ai/summary.json'))['stores']
print('狙い台:', ' '.join(f"{n}{s[i]['picks']}台" for i, n in STORES if s.get(i, {}).get('picks')) or 'なし')
PY
