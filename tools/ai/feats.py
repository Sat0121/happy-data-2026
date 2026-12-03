"""台ごとの特徴量（その日より前のデータだけを使う）。ai.py から使う。"""
import pandas as pd, numpy as np, re
OKI=re.compile('沖ドキ|ハナハナ|ホウオウ|チバリヨ|ヤバチバ|ゲッターマウス|ハイパーラッシュ|南国育ち|島娘|てぃだどんどん|モグモグ風林火山|バーニングエクスプレス|クランキー|シオサイ|トロピカ|沖スロ|30Φ|パルサー|マタドール|ハーレムエース')
def kind(m):
    m=str(m); s=('スマスロ' in m) or m.startswith('L'); o=bool(OKI.search(m)); j='ジャグラー' in m
    return s,o,j
def build(d):
    d=d.sort_values(['store','unit','date']).reset_index(drop=True)
    d['store_c']=d['store'].astype('category'); d['model_c']=d['model'].astype('category')
    k=d['model'].map(lambda m: kind(m)); d['smart']=k.map(lambda x:x[0]).astype(int); d['oki']=k.map(lambda x:x[1]).astype(int); d['jug']=k.map(lambda x:x[2]).astype(int)
    # per-day store & model aggregates (known after the day)
    sd=d.groupby(['store','date']).agg(s_mean=('diff','mean'),s_g=('g','mean'),s_n=('unit','size')).reset_index()
    md=d.groupby(['store','model','date']).agg(m_mean=('diff','mean'),m_g=('g','mean'),m_n=('unit','size')).reset_index()
    d=d.merge(sd,on=['store','date']).merge(md,on=['store','model','date'])
    d=d.sort_values(['store','unit','date']).reset_index(drop=True)
    d['rel']=d['diff']-d['m_mean']   # unit vs same-model that day
    g=d.groupby(['store','unit'],sort=False)
    same=(g['model'].shift(1)==d['model'])&((d['date']-g['date'].shift(1)).dt.days<=3)
    # lagged unit features: value of previous rows (only meaningful if same model)
    for L in range(1,8):
        for c in ['diff','g']:
            d[f'{c}{L}']=g[c].shift(L)
    # run id: reset history when model changes at the unit
    brk=(~same).astype(int); d['run']=brk.groupby([d['store'],d['unit']]).cumsum()
    gr=d.groupby(['store','unit','run'],sort=False)
    d['age']=gr.cumcount()  # days of history for this unit+model
    for L in range(1,8):
        m=d['age']>=L
        d.loc[~m,[f'diff{L}',f'g{L}']]=np.nan
    sh=gr['diff'].shift(1); shg=gr['g'].shift(1); shr=gr['rel'].shift(1)
    for w in (3,7,14,30):
        d[f'dsum{w}']=sh.groupby([d['store'],d['unit'],d['run']]).transform(lambda x:x.rolling(w,min_periods=1).sum())
        d[f'gmean{w}']=shg.groupby([d['store'],d['unit'],d['run']]).transform(lambda x:x.rolling(w,min_periods=1).mean())
    d['rel30']=shr.groupby([d['store'],d['unit'],d['run']]).transform(lambda x:x.rolling(30,min_periods=5).mean())
    d['relall']=shr.groupby([d['store'],d['unit'],d['run']]).transform(lambda x:x.expanding(5).mean())
    # streaks
    def streak(x,sign):
        out=np.zeros(len(x)); c=0; v=x.values
        for i in range(len(v)):
            out[i]=c
            c=c+1 if (not np.isnan(v[i]) and v[i]*sign>0) else 0
        return pd.Series(out,index=x.index)
    d['minus_streak']=gr['diff'].transform(lambda x:streak(x,-1))
    d['plus_streak']=gr['diff'].transform(lambda x:streak(x,1))
    # previous-day store/model context
    sd=sd.sort_values(['store','date']); gs=sd.groupby('store')
    sd['s_mean1']=gs['s_mean'].shift(1); sd['s_mean7']=gs['s_mean'].transform(lambda x:x.shift(1).rolling(7,min_periods=1).mean())
    sd['s_g1']=gs['s_g'].shift(1)
    # store day-of-month-digit effect from past only (expanding mean of s_mean over same last digit)
    sd['dd']=sd['date'].dt.day%10
    sd['s_dd_hist']=sd.groupby(['store','dd'])['s_mean'].transform(lambda x:x.shift(1).expanding().mean())
    sd['dom']=sd['date'].dt.day
    sd['s_dom_hist']=sd.groupby(['store','dom'])['s_mean'].transform(lambda x:x.shift(1).expanding().mean())
    sd['dow']=sd['date'].dt.dayofweek
    sd['s_dow_hist']=sd.groupby(['store','dow'])['s_mean'].transform(lambda x:x.shift(1).expanding().mean())
    d=d.merge(sd[['store','date','s_mean1','s_mean7','s_g1','s_dd_hist','s_dom_hist','s_dow_hist']],on=['store','date'])
    md=md.sort_values(['store','model','date']); gm=md.groupby(['store','model'])
    md['m_mean1']=gm['m_mean'].shift(1); md['m_mean7']=gm['m_mean'].transform(lambda x:x.shift(1).rolling(7,min_periods=1).mean())
    md['m_mean30']=gm['m_mean'].transform(lambda x:x.shift(1).rolling(30,min_periods=3).mean())
    md['m_g7']=gm['m_g'].transform(lambda x:x.shift(1).rolling(7,min_periods=1).mean())
    md['m_n1']=gm['m_n'].shift(1)
    # model-day-digit effect within store (past only)
    md['dd']=md['date'].dt.day%10
    md['m_dd_hist']=md.groupby(['store','model','dd'])['m_mean'].transform(lambda x:x.shift(1).expanding().mean())
    d=d.merge(md[['store','model','date','m_mean1','m_mean7','m_mean30','m_g7','m_n1','m_dd_hist']],on=['store','model','date'])
    d['dom']=d['date'].dt.day; d['dd']=d['dom']%10; d['dow']=d['date'].dt.dayofweek; d['zoro']=d['dom'].isin([11,22]).astype(int)
    d['udigit']=d['unit']%10
    d['rank1']=d.groupby(['store','model','date'])['diff1'].rank(pct=True)  # yesterday rank within model island
    d['grank7']=d.groupby(['store','model','date'])['gmean7'].rank(pct=True)
    d['rel1']=d['diff1']-d['m_mean1']
    return d
FEATS=['store_c','model_c','smart','oki','jug']+[f'{c}{L}' for L in range(1,8) for c in ['diff','g']]+\
 [f'dsum{w}' for w in (3,7,14,30)]+[f'gmean{w}' for w in (3,7,14,30)]+['rel30','relall','minus_streak','plus_streak','age',
 's_mean1','s_mean7','s_g1','s_dd_hist','s_dom_hist','s_dow_hist','m_mean1','m_mean7','m_mean30','m_g7','m_n1','m_dd_hist',
 'dom','dd','dow','zoro','udigit','rank1','grank7','rel1']
if __name__=='__main__':
    import time; t=time.time()
    d=pd.read_pickle('all.pkl'); d=build(d); d.to_pickle('feat.pkl'); print(d.shape, time.time()-t)
    print(d[FEATS].isna().mean().round(3).to_string())
