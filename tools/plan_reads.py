"""店ごとに、スプレッドシートのどの範囲を読めばよいかを出す。
読む範囲はわざと前の約3000行と重ねてある（重なりは ingest.py が捨てる）。
こうすると読み出し結果がいつも大きくなり、会話には載らずファイルに保存される。"""
# 終わりは大きめ（約1か月分）。まだ無い行は返らないので、休んだ日があっても1回で追いつく。
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
st = json.load(open(os.path.join(ROOT, "sync_state.json"), encoding="utf-8"))
for name, s in st.items():
    start = max(2, s["next_row"] - 3000)
    print(f'{name}\t{s["sheet"]}\tA{start}:F{s["next_row"] + 30000}\tincoming/{name}@{start}.json')
