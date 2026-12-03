"""新しく取れた台データを raw/<店名>.csv.gz に足す（同じ 日付・台番号 は新しい方で置き換える）。

使い方:
  python3 tools/ingest.py 入力ファイル...
入力ファイルは次のどれでもよい:
  - CSV（店舗,機種,日付,台番号,G数,差枚[,出典]）。全店まとめた毎日のファイルでも、1店分でもよい
  - Google Sheets の値の読み出し結果（{"values": [[...], ...]} の JSON）
ファイル名が「<店名>@<行番号>.json」のときは、sync_state.json のその店の next_row を
「行番号 + 読んだ行数」に進める（スプレッドシートの続きの行から読むため）。
"""
import csv, gzip, io, json, os, re, sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "raw")
STATE = os.path.join(ROOT, "sync_state.json")
HEADER = ["店舗", "機種", "日付", "台番号", "G数", "差枚"]
ALIAS = {"屯田四条": "屯田", "南六条": "南6条", "二十四軒店": "二十四軒"}

def norm_store(s):
    s = s.strip().replace("プレイランドハッピー", "")
    s = re.sub(r"店$", "", s)
    return ALIAS.get(s, s)

def norm_row(row):
    """1行を [店舗,機種,日付(YYYY-MM-DD),台番号,G数,差枚] にする。使えない行は None。"""
    if len(row) < 6:
        return None
    store, model, date, unit, g, d = [str(x).strip() for x in row[:6]]
    if unit in ("台番", "台番号") or not unit:
        return None
    m = re.match(r"^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$", date)
    if not m:
        return None
    date = f"{m[1]}-{int(m[2]):02d}-{int(m[3]):02d}"
    try:
        g = int(g.replace(",", "")); d = int(d.replace(",", "").replace("+", ""))
    except ValueError:
        return None
    return [norm_store(store), model, date, unit, str(g), str(d)]

def read_input(path):
    with open(path, "rb") as f:
        raw = f.read()
    text = raw.decode("utf-8-sig")
    t = text.lstrip()
    if t.startswith("{") or t.startswith("["):
        obj = json.loads(t)
        if isinstance(obj, dict) and "values" not in obj:  # ツールの結果がさらに包まれている場合
            for v in obj.values():
                if isinstance(v, str) and '"values"' in v:
                    obj = json.loads(v); break
        vals = obj["values"] if isinstance(obj, dict) else obj
        return vals or []
    return list(csv.reader(io.StringIO(text)))

def load_raw(name):
    p = os.path.join(RAW, name + ".csv.gz")
    rows = []
    if os.path.exists(p):
        with gzip.open(p, "rt", encoding="utf-8-sig", newline="") as f:
            r = csv.reader(f); next(r, None)
            for row in r:
                n = norm_row(row)
                if n:
                    rows.append(n)
    return rows

def save_raw(name, rows):
    p = os.path.join(RAW, name + ".csv.gz")
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(HEADER); w.writerows(rows)
    with gzip.open(p + ".tmp", "wt", encoding="utf-8", newline="") as f:
        f.write(buf.getvalue())
    os.replace(p + ".tmp", p)

def main(paths):
    state = json.load(open(STATE, encoding="utf-8")) if os.path.exists(STATE) else {}
    new = defaultdict(list)
    for path in paths:
        vals = read_input(path)
        got = [n for n in (norm_row(v) for v in vals) if n]
        for n in got:
            new[n[0]].append(n)
        m = re.match(r"^(.+)@(\d+)\.json$", os.path.basename(path))
        if m:
            st = norm_store(m[1])
            state.setdefault(st, {})["next_row"] = int(m[2]) + len(vals)
        print(f"{os.path.basename(path)}: {len(vals)}行を読み、{len(got)}行が台データ")
    known = {os.path.basename(p)[:-7] for p in os.listdir(RAW) if p.endswith(".csv.gz")}
    changed = 0
    for store, rows in sorted(new.items()):
        if store not in known:
            print(f"  知らない店名なので飛ばした: {store}（{len(rows)}行）"); continue
        cur = load_raw(store)
        pos = {(r[2], r[3]): i for i, r in enumerate(cur)}
        add = rep = 0
        for r in rows:
            k = (r[2], r[3])
            if k in pos:
                if cur[pos[k]] != r:
                    cur[pos[k]] = r; rep += 1
            else:
                pos[k] = len(cur); cur.append(r); add += 1
        if add or rep:
            cur.sort(key=lambda r: r[2])  # 日付順（同じ日の中の並びは保つ）
            save_raw(store, cur); changed += 1
        days = sorted({r[2] for r in rows})
        print(f"  {store}: 追加{add}行・置換{rep}行（{days[0]}〜{days[-1]}）")
    with open(STATE, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=1, sort_keys=True)
    print(f"更新した店: {changed}")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
