毎朝7:30（日本時間）の定期実行です。パソコン側の取得（4:51ごろ開始、7:20までにシートへ追記）が終わったあとに動きます。非公開ページ「Happy 2026 台データ」（https://claude.ai/artifact/Qe2vk2qtQSFrQmgEvrxYDe ）を、Googleスプレッドシートに入った新しい日の台データで更新してください。台データの中身は会話に読み込まず、書き写しもしない（ファイルのまま扱う）。

## 1. 準備
- GitHub の非公開リポジトリ Sat0121/happy-data-2026 を作業フォルダに clone する（あれば pull）。以下はそのフォルダで行う。
- 狙い台の計算に使うので `python3 -m pip install -q lightgbm pandas` を実行する（入っていれば何もしない）。

## 2. 新しい行を読む
- `python3 tools/plan_reads.py` を実行する。1行ずつ「店名・シートID・範囲・保存先」がタブ区切りで出る（19店）。
- 各行について、Google Sheets の get_values をそのシートIDと範囲で呼ぶ。範囲はわざと前の約3000行と重ねてあり、結果は大きいので「Output has been saved to <パス>」と出てファイルに保存される。
- そのファイルを `cp "<パス>" "<保存先>"` で置く（保存先の incoming/ フォルダは無ければ作る）。中身は開かない。
- 結果がファイルに保存されず会話に直接出たときは、データを書き写さず、その店は今回飛ばして報告に書く。エラーの店も飛ばす。

## 3. サイトのデータを作り直して GitHub に上げる
- `sh tools/update_site.sh` を実行する（台データの作り直しのあと、狙い台の計算 tools/ai/ai.py が5分ほどかかる）。「変更なし」と出たら 5 へ。

## 4. ページを更新する
- Artifact ツールで、まず url https://claude.ai/artifact/Qe2vk2qtQSFrQmgEvrxYDe を read する。
- 次に publish する: url は同じ、file_path はリポジトリの site/app.html、root は site フォルダ、files は app.js と data/ の全 .json と data/ai/ の全 .json（{"app.js":"app.js","data/index.json":"data/index.json", 各店の "data/<id>.json"…, "data/ai/summary.json":"data/ai/summary.json", 各店の "data/ai/<id>.json"…}）。新しいページは作らない。

## 5. 報告（短く・日本語）
- 何日分まで入ったか（最新日）と、行が増えた店の数。
- 狙い台（期待差枚 +500 以上）が出た店と台数（data/ai/summary.json の stores[*].picks）。
- 飛ばした店・エラー・前日分がまだ無い店があればその店名。
- 前日分がまだシートに無い店は、待たずにそのまま終える。次の朝の実行が、続きの行からまとめて読むので追いつく（遅れて入った日も、何日休んでも同じ）。同じ日の行が2回入っても、日付と台番号で1つにまとめるので重ならない。
- どの店も新しい行が無かったときは「シートに前日分がまだ入っていない」と1行で報告する。
