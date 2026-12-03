"""みんレポの店舗別CSV(店舗,機種,日付,台番号,G数,差枚)から、サイト用のJSONを作る。

使い方: python3 tools/build.py raw/ site/data/
raw/ には <店名>.csv または <店名>.csv.gz を置く。
"""
import csv, gzip, io, json, os, sys, datetime

STORES = [  # (id, 店名) 表示順
    ("asabu", "麻生"), ("minami6", "南6条"), ("n24", "二十四軒"), ("teine", "手稲前田"),
    ("higashinaebo", "東苗穂"), ("chitose", "千歳駅前"), ("shiroishi", "白石"), ("chikko", "築港"),
    ("sakaemachi", "栄町"), ("sanko", "三光"), ("hachiken", "八軒"), ("atsubetsu", "厚別"),
    ("atsubetsudori", "厚別通"), ("otaru", "小樽駅前"), ("tonden", "屯田"), ("hondori", "本通"),
    ("moiwa", "藻岩"), ("nishinomiya", "西宮の沢"), ("nishimachi", "西町"),
]

def read_rows(raw, name):
    for ext, op in ((".csv", open), (".csv.gz", gzip.open)):
        p = os.path.join(raw, name + ext)
        if os.path.exists(p):
            with op(p, "rt", encoding="utf-8-sig", newline="") as f:
                r = csv.reader(f); next(r)
                for row in r:
                    if len(row) < 6 or row[3] == "台番":  # 表の見出し行が混じっているので外す
                        continue
                    try:
                        g, d = int(row[4]), int(row[5].replace("+", ""))
                    except ValueError:
                        continue
                    yield row[1].strip(), row[2], row[3].strip(), g, d
            return
    raise FileNotFoundError(name)

def unit_key(u):
    return (0, int(u), u) if u.isdigit() else (1, 0, u)

def main(raw, out):
    data = {sid: list(read_rows(raw, name)) for sid, name in STORES}
    days = sorted({r[1] for rows in data.values() for r in rows})
    di = {d: i for i, d in enumerate(days)}
    N = len(days)
    index = {"days": days, "built": datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).isoformat(timespec="minutes"), "stores": []}
    for sid, name in STORES:
        rows = data[sid]
        models = sorted({r[0] for r in rows})
        mi = {m: i for i, m in enumerate(models)}
        units = sorted({r[2] for r in rows}, key=unit_key)
        ui = {u: i for i, u in enumerate(units)}
        G = [[None] * N for _ in units]; D = [[None] * N for _ in units]; M = [[None] * N for _ in units]
        for m, d, u, g, s in rows:
            k, t = ui[u], di[d]
            G[k][t], D[k][t], M[k][t] = g, s, mi[m]
        # 機種は「変わった日だけ」[日, 機種] で持つ（-1 = その日はデータなし）
        MR = []
        for row in M:
            runs, last = [], "x"
            for t, v in enumerate(row):
                v = -1 if v is None else v
                if v != last:
                    runs.append([t, v]); last = v
            MR.append(runs)
        # 日ごとの店全体の集計（トップ画面用）
        day = []
        for t in range(N):
            gs = [G[k][t] for k in range(len(units)) if G[k][t] is not None]
            ds = [D[k][t] for k in range(len(units)) if D[k][t] is not None]
            if not ds:
                day.append(None); continue
            day.append([len(ds), sum(ds), sum(gs), sum(1 for x in ds if x > 0)])
        store = {"id": sid, "name": name, "models": models, "units": units, "g": G, "d": D, "m": MR}
        with open(os.path.join(out, sid + ".json"), "w", encoding="utf-8") as f:
            json.dump(store, f, ensure_ascii=False, separators=(",", ":"))
        index["stores"].append({"id": sid, "name": name, "units": len(units), "models": len(models), "day": day})
        print(sid, name, len(rows), "rows", len(units), "units", len(models), "models", os.path.getsize(os.path.join(out, sid + ".json")) // 1024, "KB")
    with open(os.path.join(out, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, separators=(",", ":"))
    print("days", N, days[0], days[-1])

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
