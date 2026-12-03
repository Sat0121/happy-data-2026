"""特徴量の追加分（日付末尾・曜日・台番末尾まわり）。"""
import pandas as pd, numpy as np
def add(d):
    d=d.sort_values(['store','unit','date']).reset_index(drop=True)
    d['dd']=d['date'].dt.day%10
    # unit history on same day digit / same dow (past only)
    for key,c in (('dd','u_dd_hist'),('dow','u_dow_hist')):
        g=d.groupby(['store','unit',key],sort=False)['diff']
        d[c]=g.transform(lambda x:x.shift(1).expanding().mean())
        d[c+'_n']=g.cumcount()
    d['tailmatch']=(d['udigit']==d['dd']).astype(int)
    # store-level: past mean diff of units whose last digit matched the day digit, minus store mean -> tail event strength
    t=d.assign(ex=d['diff']-d['s_mean']).groupby(['store','date','tailmatch'])['ex'].mean().unstack()
    t=t.get(1).rename('tail_ex').reset_index().sort_values(['store','date'])
    t['dd']=t['date'].dt.day%10
    t['s_tail_dd_hist']=t.groupby(['store','dd'])['tail_ex'].transform(lambda x:x.shift(1).expanding().mean())
    t['s_tail_hist']=t.groupby('store')['tail_ex'].transform(lambda x:x.shift(1).rolling(60,min_periods=5).mean())
    d=d.merge(t[['store','date','s_tail_dd_hist','s_tail_hist']],on=['store','date'],how='left')
    # model-level dow
    md=d.groupby(['store','model','date'])['diff'].mean().rename('mm').reset_index().sort_values(['store','model','date'])
    md['dow']=md['date'].dt.dayofweek
    md['m_dow_hist']=md.groupby(['store','model','dow'])['mm'].transform(lambda x:x.shift(1).expanding().mean())
    d=d.merge(md[['store','model','date','m_dow_hist']],on=['store','model','date'],how='left')
    d['yex']=d['diff']-d['s_mean']
    return d
FEATS2=['u_dd_hist','u_dd_hist_n','u_dow_hist','u_dow_hist_n','tailmatch','s_tail_dd_hist','s_tail_hist','m_dow_hist']
if __name__=='__main__':
    import time;t=time.time()
    d=add(pd.read_pickle('feat.pkl')); d.to_pickle('feat2.pkl'); print(d.shape,time.time()-t)
