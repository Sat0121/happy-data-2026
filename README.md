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

## 毎日の更新（GitHub Actions・自動）

`.github/workflows/daily.yml` が毎朝7:35と9:30（日本時間）に動く。Claude は使わない。

1. `tools/fetch_sheets.py` … 本人の Apps Script 受け口（action:'read'、`tools/gas/read.gs`）で、19店のシートの続きの行を読む
2. `tools/ingest.py` … `raw/` に足す（同じ日付・台番号は置き換え）。新しい行が無ければここで終わる
3. `tools/build.py`・`tools/make_index.py`・`tools/ai/ai.py` … サイトのデータと翌日の狙い台を作り直す
4. push → GitHub Pages（https://sat0121.github.io/happy-data-2026/ ）が更新される

受け口の URL と合言葉は、リポジトリの Secrets（`GAS_URL`・`GAS_TOKEN`）にだけ置く。ここには書かない。
手で動かすときは Actions タブの「毎朝の台データ更新」→ Run workflow。
`sync_state.json` に店ごとのシートIDと、次に読む行が入っている。

以前の手作業の流れ（`tools/plan_reads.py`・`tools/update_site.sh`・`tools/ROUTINE.md`）も残してある。
