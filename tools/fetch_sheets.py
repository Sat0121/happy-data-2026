"""GitHub Actions 用: 19店のスプレッドシートから続きの行を読み、incoming/<店名>@<行番号>.json に置く。

本人の Apps Script ウェブアプリ（受け口）の action:'read' を呼ぶ。
URL と合言葉は環境変数 GAS_URL・GAS_TOKEN（GitHub の Secrets）から読み、どこにも書き出さない。
読む範囲はわざと前の約3000行と重ねてある（重なりは ingest.py が捨てる）。
"""
import json, os, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAS_NAME = {"屯田": "屯田四条"}  # 受け口側の店名

def call(url, body, tries=3):
    data = json.dumps(body).encode()
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=data, method="POST")
            with urllib.request.urlopen(req, timeout=300) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # 一時的な失敗は少し待ってやり直す
            err = e
            time.sleep(10 * (i + 1))
    return {"ok": False, "error": type(err).__name__}

def main():
    url, token = os.environ.get("GAS_URL"), os.environ.get("GAS_TOKEN")
    if not url or not token:
        sys.exit("GAS_URL か GAS_TOKEN が設定されていません（GitHub の Settings → Secrets and variables → Actions）")
    state = json.load(open(os.path.join(ROOT, "sync_state.json"), encoding="utf-8"))
    os.makedirs(os.path.join(ROOT, "incoming"), exist_ok=True)
    bad = []
    for name, s in state.items():
        start = max(2, s["next_row"] - 3000)
        res = call(url, {"token": token, "action": "read", "store": GAS_NAME.get(name, name), "from": start})
        if not res.get("ok"):
            bad.append(name); print(f"{name}: 読めなかった（{res.get('error')}）"); continue
        vals = res.get("values") or []
        with open(os.path.join(ROOT, "incoming", f"{name}@{start}.json"), "w", encoding="utf-8") as f:
            json.dump({"values": vals}, f, ensure_ascii=False)
        print(f"{name}: {start}行目から {len(vals)}行")
    if len(bad) == len(state):
        sys.exit("どの店も読めませんでした（受け口の read が使えないか、合言葉が違う）")

if __name__ == "__main__":
    main()
