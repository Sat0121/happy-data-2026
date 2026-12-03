# Happy 2026 台データ

ハッピー札幌市内19店舗の2026年1月1日からの台データ（G数・差枚）を見るサイト。
全店・店舗・機種・台ごとに、選んだ日までの10日分の推移を見られる。「条件で探す」はカバネリツールと同じ組み立て方（条件A〜D、AND/OR/XOR/NAND/式）。

- データ元: みんレポ（G数はみんレポの基準。10/7・10/8は全店、西町は11/4〜11/17が欠け。当別は対象外）
- `raw/<店名>.csv.gz` … 店ごとの元データ（店舗,機種,日付,台番号,G数,差枚）
- `tools/build.py` … raw から `site/data/*.json` を作る
- `tools/make_index.py` … `site/app.html` から単体で開ける `site/index.html` を作る
- `site/` … サイト本体。`cd site && python3 -m http.server` で手元で見られる

データを足したら:

```
python3 tools/build.py && python3 tools/make_index.py
```

## 毎日の更新

スプレッドシート（ドライブ「Happy札幌市内」/過去データ）の続きの行を読み、`raw/` に足してページを作り直す。
手順は `tools/ROUTINE.md`。`sync_state.json` に店ごとのシートIDと、次に読む行が入っている。

```
python3 tools/plan_reads.py      # 店ごとに読む範囲を出す
# → 読み出し結果を incoming/<店名>@<行>.json に置く（毎日のCSVをそのまま置いてもよい）
sh tools/update_site.sh          # 足して、作り直して、push
```
