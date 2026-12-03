"""翌営業日の狙い台を出す。

使い方: python3 tools/ai/ai.py raw site/data/ai
  1. raw/<店名>.csv.gz を全部読み、最終日の翌日の行（中身は空）を足す
  2. 特徴量を作る（その日より前のデータだけ）
  3. 全店モデルと店ごとモデル（LightGBM、目的: その日の店平均との差枚）を学習し、翌日を予測する
  4. 2つの順位の平均で並べ、予測値を calib.json（過去の答え合わせから作った換算表）で期待差枚にする
  5. 店ごとに <id>.json（台ごとの期待差枚・期待値表・答え合わせ）と summary.json を書く

狙い台の選び方（サイト側でも同じ）: 総合順位の高い順に1機種5台まで・1店10台まで取り、
そのうち期待差枚 +500 以上の台。成績は bt.json（7〜9月で決めた設定を10/1〜12/2で答え合わせ）。
"""
import sys, os, json, glob, datetime
import numpy as np, pandas as pd, lightgbm as lgb
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.dirname(HERE))
from feats import build, FEATS, kind
from feats2 import add, FEATS2
from build import STORES

TH = 500
F = FEATS + FEATS2
BASE = dict(verbose=-1, num_threads=os.cpu_count() or 4, bagging_freq=1, feature_fraction=0.7, bagging_fraction=0.7, lambda_l2=10, objective='regression')
P_GLOBAL = dict(BASE, learning_rate=0.05, num_leaves=63, min_data_in_leaf=500)
P_STORE = dict(BASE, learning_rate=0.03, num_leaves=31, min_data_in_leaf=200)


def load(raw):
    fs = []
    for f in sorted(glob.glob(os.path.join(raw, '*.csv.gz')) + glob.glob(os.path.join(raw, '*.csv'))):
        fs.append(pd.read_csv(f, dtype=str))
    d = pd.concat(fs, ignore_index=True)
    d = d[d['台番号'].str.fullmatch(r'\d+', na=False)].copy()
    d['date'] = pd.to_datetime(d['日付'])
    d['unit'] = d['台番号'].astype(int)
    d['g'] = pd.to_numeric(d['G数'], errors='coerce')
    d['diff'] = pd.to_numeric(d['差枚'].str.replace('+', '', regex=False), errors='coerce')
    d = d.rename(columns={'店舗': 'store', '機種': 'model'})[['store', 'model', 'date', 'unit', 'g', 'diff']]
    return d.dropna(subset=['diff', 'g', 'model'])


def add_next_day(d):
    last = d['date'].max(); nxt = last + pd.Timedelta(days=1)
    # 店ごとに、その店の最終日に並んでいた台を翌日の候補にする（前日分が遅れている店もある）
    sl = d.groupby('store')['date'].transform('max')
    y = d[d['date'] == sl][['store', 'model', 'unit']].copy()
    y['date'] = nxt; y['g'] = np.nan; y['diff'] = np.nan
    return pd.concat([d, y], ignore_index=True), last, nxt


def calibrate(raw):
    c = json.load(open(os.path.join(HERE, 'calib.json')))
    return np.interp(raw, c['x'], c['y'])


def kikai(g, d):
    g3 = 3 * g.sum()
    return round(float((g3 + d.sum()) / g3 * 100), 1) if g3 > 0 else None


def table(x):
    """期待値表: 条件ごとの、その日の成績（直近90日）。"""
    rows = []
    def row(group, name, m):
        s = x[m]
        if len(s) < 30:
            return
        rows.append([group, name, int(len(s)), round(float(s['diff'].mean())), kikai(s['g'], s['diff']), round(float((s['diff'] > 0).mean() * 100), 1)])
    row('全体', '全台', np.ones(len(x), bool))
    for lo, hi, nm in [(-1e9, -5001, '−5001以下'), (-5000, -2001, '−5000〜−2001'), (-2000, -1, '−2000〜−1'), (0, 2000, '0〜+2000'), (2001, 5000, '+2001〜+5000'), (5001, 1e9, '+5001以上')]:
        row('前日の差枚', nm, (x['diff1'] >= lo) & (x['diff1'] <= hi))
    for k in range(1, 6):
        row('連続マイナス', f'{k}日' + ('以上' if k == 5 else ''), (x['minus_streak'] >= k) if k == 5 else (x['minus_streak'] == k))
    for k in range(1, 6):
        row('連続プラス', f'{k}日' + ('以上' if k == 5 else ''), (x['plus_streak'] >= k) if k == 5 else (x['plus_streak'] == k))
    for lo, hi, nm in [(0, 1000, '〜1000G'), (1001, 3000, '1001〜3000G'), (3001, 5000, '3001〜5000G'), (5001, 8000, '5001〜8000G'), (8001, 1e9, '8001G〜')]:
        row('前日のG数', nm, (x['g1'] >= lo) & (x['g1'] <= hi))
    for lo, hi, nm in [(0, 1500, '〜1500G'), (1501, 3000, '1501〜3000G'), (3001, 5000, '3001〜5000G'), (5001, 1e9, '5001G〜')]:
        row('直近7日の平均G', nm, (x['gmean7'] >= lo) & (x['gmean7'] <= hi))
    row('台番末尾', '日付の末尾と同じ', x['udigit'] == x['dd'])
    row('台番末尾', '日付の末尾と違う', x['udigit'] != x['dd'])
    for k in range(10):
        row('日付の末尾（店全体）', f'{k}のつく日', x['dd'] == k)
    for k, w in enumerate('月火水木金土日'):
        row('曜日（店全体）', w + '曜', x['dow'] == k)
    row('機種タイプ', 'スマスロ', x['smart'] == 1)
    row('機種タイプ', '沖スロ', x['oki'] == 1)
    row('機種タイプ', 'ジャグラー', x['jug'] == 1)
    row('機種タイプ', 'それ以外', (x['smart'] == 0) & (x['oki'] == 0) & (x['jug'] == 0))
    return rows


def main(raw, out):
    os.makedirs(out, exist_ok=True)
    t0 = datetime.datetime.now()
    d = load(raw)
    d, last, nxt = add_next_day(d)
    d = add(build(d))
    d = d[d['date'] >= '2026-01-15']
    tr = d[d['date'] <= last]; te = d[d['date'] == nxt].copy()
    print('特徴量', len(d), '行', (datetime.datetime.now() - t0).seconds, '秒', flush=True)
    m = lgb.train(P_GLOBAL, lgb.Dataset(tr[F], tr['yex'], categorical_feature=['store_c', 'model_c']), num_boost_round=400)
    te['GY'] = m.predict(te[F])
    Fs = [f for f in F if f != 'store_c']
    te['SY'] = np.nan
    for st, s in tr.groupby('store'):
        ms = lgb.train(P_STORE, lgb.Dataset(s[Fs], s['yex'], categorical_feature=['model_c']), num_boost_round=300)
        k = te['store'] == st
        if k.any():
            te.loc[k, 'SY'] = ms.predict(te.loc[k, Fs])
    print('学習', (datetime.datetime.now() - t0).seconds, '秒', flush=True)
    te['score'] = te.groupby('store')['GY'].rank(pct=True) * .5 + te.groupby('store')['SY'].rank(pct=True) * .5
    te['exp'] = calibrate((te['GY'] + te['SY']) / 2)
    bt = json.load(open(os.path.join(HERE, 'bt.json')))
    hist = d[(d['date'] <= last) & (d['date'] > last - pd.Timedelta(days=90))]
    name2id = {n: i for i, n in STORES}
    summary = {'base': str(last.date()), 'target': str(nxt.date()), 'built': datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).isoformat(timespec='minutes'),
               'th': TH, 'bt_period': bt['period'], 'bt_tune': bt['tune'], 'chain_bt': bt['chain'], 'stores': {}}
    for st, x in te.groupby('store'):
        sid = name2id.get(st)
        if not sid:
            continue
        x = x.sort_values('score', ascending=False)
        models = sorted(x['model'].unique()); mi = {v: i for i, v in enumerate(models)}
        units = []
        for r in x.itertuples():
            nz = lambda v: None if pd.isna(v) else int(round(v))
            units.append([str(r.unit), mi[r.model], int(round(r.exp)), round(float(r.score), 4), int(r.smart), int(r.oki),
                          nz(r.diff1), nz(r.g1), int(r.minus_streak), int(r.plus_streak), nz(r.dsum7), nz(r.gmean7)])
        # その日の狙い台（フィルターなし）の数と上位
        # 答え合わせと同じ順: 総合順位の上から1機種5台・1店10台まで取り、そのうち期待差枚 +500 以上
        ok = x[x.groupby('model').cumcount() < 5].head(10); ok = ok[ok['exp'] >= TH]
        sb = bt['stores'].get(st, {})
        sbase = str(tr.loc[tr['store'] == st, 'date'].max().date())
        js = {'id': sid, 'name': st, 'base': sbase, 'target': str(nxt.date()), 'th': TH, 'models': models,
              'cols': ['台番', '機種', '期待差枚', '総合', 'スマスロ', '沖スロ', '前日差枚', '前日G', '連続マイナス', '連続プラス', '7日差枚', '7日平均G'],
              'units': units, 'table': table(hist[hist['store'] == st]), 'bt': sb, 'bt_period': bt['period'], 'bt_tune': bt['tune']}
        with open(os.path.join(out, sid + '.json'), 'w', encoding='utf-8') as f:
            json.dump(js, f, ensure_ascii=False, separators=(',', ':'))
        summary['stores'][sid] = {'base': sbase, 'picks': int(len(ok)), 'top': int(round(ok['exp'].max())) if len(ok) else int(round(x['exp'].max())),
                                  'bt': (sb.get('all') or None)}
    with open(os.path.join(out, 'summary.json'), 'w', encoding='utf-8') as f:
        json.dump(summary, f, ensure_ascii=False, separators=(',', ':'))
    print('狙い台', nxt.date(), {k: v['picks'] for k, v in summary['stores'].items()}, (datetime.datetime.now() - t0).seconds, '秒')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
