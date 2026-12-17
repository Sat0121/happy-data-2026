/* Happy 2026 台データ
   data/index.json … 日付の一覧と、店ごと・日ごとの集計 [台数, 総差枚, 総G数, プラス台数]
   data/<店>.json  … 台ごと・日ごとの G数・差枚・機種（tools/build.py が作る） */
{
'use strict';
const $ = id => document.getElementById(id);
function h(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
const NS = 'http://www.w3.org/2000/svg';
function sv(tag, a) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); return e; }
function btn(cls, txt) { const b = h('button', cls, txt); b.type = 'button'; return b; }
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const jget = (k, d) => { try { const v = JSON.parse(LS.get(k, 'null')); return v == null ? d : v; } catch (e) { return d; } };
const clone = x => JSON.parse(JSON.stringify(x));
const WD = '日月火水木金土';
const nf = new Intl.NumberFormat('ja-JP');
const sgn = v => v == null || isNaN(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '±') + nf.format(Math.abs(Math.round(v)));
const num = v => v == null || isNaN(v) ? '—' : nf.format(Math.round(v));
const pct = v => v == null || isNaN(v) ? '—' : Math.round(v) + '%';
const tone = v => v == null ? '' : v > 0 ? 'pos' : v < 0 ? 'neg' : '';
const ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const ICONS = {
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  up: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  down: '<path d="M3 7l6 6 4-4 8 8"/><path d="M15 17h6v-6"/>',
  chart: '<path d="M4 4v15a1 1 0 0 0 1 1h15"/><path d="M9 16v-4M13 16V8M17 16v-6"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  flame: '<path d="M12 3c.5 3 3 4.5 4.5 7A6 6 0 1 1 6 13c0-2 1-3.2 2-4 0 2 1 3 2 3 0-3 .5-6 2-9z"/>',
  sort: '<path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5"/>'
};
const ico = (n, cls) => `<svg class="i${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
function icT(tag, cls, name, txt) { const e = h(tag, cls); e.insertAdjacentHTML('afterbegin', ico(name)); e.append(txt); return e; }
const ICON_DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

/* ---------- データ ---------- */
let DAYS = [], N = 0, STORES = [];
const SC = {}, PROM = {};
const ymd = i => DAYS[i].split('-').map(Number);
const wdOf = i => { const [y, m, d] = ymd(i); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const md = i => { if (i >= N) return nextLabel(); const [, m, d] = ymd(i); return `${m}/${d}`; };
const mdw = i => i >= N ? nextLabel(true) : `${md(i)}（${WD[wdOf(i)]}）`;
function nextLabel(w) { const [y, m, d] = ymd(N - 1), x = new Date(Date.UTC(y, m - 1, d + 1)); return `${x.getUTCMonth() + 1}/${x.getUTCDate()}` + (w ? `（${WD[x.getUTCDay()]}）` : ''); }
const win10 = t => { const a = []; for (let i = Math.max(0, t - 9); i <= t; i++) a.push(i); return a; };
const METS = { avg: ['平均差枚', 'diff'], sum: ['総差枚', 'diff'], g: ['平均G', 'g'], win: ['勝率', 'rate'] };
function val(x, met) { if (!x || !x[0]) return null; return met === 'avg' ? x[1] / x[0] : met === 'sum' ? x[1] : met === 'g' ? x[2] / x[0] : x[3] / x[0] * 100; }
const fmtMet = (v, met) => met === 'win' ? pct(v) : met === 'g' ? num(v) + 'G' : sgn(v);
function chainDay(t) { const x = [0, 0, 0, 0]; let any = false; STORES.forEach(s => { const d = s.day[t]; if (d) { any = true; for (let k = 0; k < 4; k++) x[k] += d[k]; } }); return any ? x : null; }

async function loadStore(id) {
  if (SC[id]) return SC[id];
  if (PROM[id]) return PROM[id];
  PROM[id] = (async () => {
    const r = await fetch('data/' + id + '.json');
    if (!r.ok) throw new Error('読み込めませんでした（' + r.status + '）');
    let txt;
    if (r.body && r.body.getReader) {
      const rd = r.body.getReader(), dec = new TextDecoder(); let got = 0; txt = '';
      for (;;) { const { done, value } = await rd.read(); if (done) break; got += value.length; txt += dec.decode(value, { stream: true }); const p = $('prog'); if (p) p.textContent = `${(got / 1048576).toFixed(1)}MB 受信`; }
      txt += dec.decode();
    } else txt = await r.text();
    const raw = JSON.parse(txt), si = STORES.findIndex(s => s.id === id);
    const mm = raw.m.map(runs => { const a = new Int16Array(N).fill(-1); runs.forEach((x, j) => a.fill(x[1], x[0], j + 1 < runs.length ? runs[j + 1][0] : N)); return a; });
    const S = { id, name: raw.name, models: raw.models, units: raw.units, g: raw.g, d: raw.d, mm, U: raw.units.length, avg: STORES[si].day.map(x => x ? x[1] / x[0] : null) };
    SC[id] = S; return S;
  })();
  PROM[id].catch(() => { delete PROM[id]; });
  return PROM[id];
}
function modelStats(S, t) {
  const M = new Map(); if (t < 0 || t >= N) return M;
  for (let u = 0; u < S.U; u++) {
    const m = S.mm[u][t], d = S.d[u][t]; if (m < 0 || d == null) continue;
    let x = M.get(m); if (!x) { x = [0, 0, 0, 0]; M.set(m, x); }
    x[0]++; x[1] += d; x[2] += S.g[u][t] || 0; if (d > 0) x[3]++;
  }
  return M;
}
function modelNear(S, u, e) {
  if (e < N && S.mm[u][e] >= 0) return S.mm[u][e];
  for (let i = Math.min(e, N) - 1; i >= Math.max(0, e - 14); i--) if (S.mm[u][i] >= 0) return S.mm[u][i];
  return -1;
}

/* ---------- 状態と画面の切り替え ---------- */
const st = { view: 'day', sid: LS.get('hp-sid', 'asabu'), t: 0, met: LS.get('hp-met', 'avg'), dsort: LS.get('hp-dsort', 'avg'), msort: LS.get('hp-msort', 'n'), mname: LS.get('hp-mname', ''), gmet: LS.get('hp-gmet', 'd'), qscope: LS.get('hp-qscope', 'all'), qe: 'sel', span: +LS.get('hp-span', '30'), mlimit: 30, stab: LS.get('hp-stab', 'ai'), nosmart: !!LS.get('hp-nosmart', ''), nooki: !!LS.get('hp-nooki', ''), tsort: LS.get('hp-tsort', 'aim') };
if (!['ai', 'table', 'models', 'data'].includes(st.stab)) st.stab = 'ai';
const VIEWS = ['day', 'store', 'model', 'search'];
function go(view, sid) {
  if (sid) { st.sid = sid; LS.set('hp-sid', sid); }
  st.view = view; st.mlimit = 30;
  const hash = '#' + (view === 'day' ? 'day' : view + '-' + st.sid);
  if (location.hash !== hash) location.hash = hash; else render();
  window.scrollTo(0, 0);
}
function fromHash() {
  const m = /^#(day|store|model|search)(?:-([a-z0-9]+))?$/.exec(location.hash);
  if (!m) return;
  st.view = m[1];
  if (m[2] && STORES.some(s => s.id === m[2])) { st.sid = m[2]; LS.set('hp-sid', st.sid); }
}
function setDay(t) { st.t = Math.max(0, Math.min(N - 1, t)); render(); }
function updateBar() {
  $('dPrev').disabled = st.t <= 0; $('dNext').disabled = st.t >= N - 1;
  const inp = $('dIn'); inp.min = DAYS[0]; inp.max = DAYS[N - 1]; inp.value = DAYS[st.t]; $('dTxt').textContent = md(st.t);
  const w = wdOf(st.t), el = $('dW'); el.textContent = WD[w]; el.className = 'wd' + (w === 6 ? ' sat' : w === 0 ? ' sun' : '');
  document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-current', b.dataset.v === st.view ? 'page' : 'false'));
  document.querySelector('.datectl').style.visibility = st.view === 'store' && st.stab !== 'data' ? 'hidden' : '';
}
let tok = 0;
async function render() {
  const my = ++tok; updateBar();
  const V = $('view');
  if (st.view === 'day') { V.replaceChildren(viewDay()); return; }
  if (st.view === 'store' && st.stab !== 'data') {
    let A = AIC[st.sid];
    if (!A) {
      const ld = h('div', 'loading'); const bx = h('div', 'barx'); bx.appendChild(h('i')); ld.append(bx, h('span', '', '狙い台を読み込み中')); V.replaceChildren(ld);
      try { A = await loadAI(st.sid); } catch (e) { if (my === tok) { const ew = h('div', 'wrap'); ew.append(h('div', 'empty', e.message)); V.replaceChildren(ew); } return; }
      if (my !== tok) return;
    }
    V.replaceChildren(st.stab === 'table' ? viewTable(A) : st.stab === 'models' ? viewModels(A) : viewAI(A)); return;
  }
  let S = SC[st.sid];
  if (!S) {
    const name = (STORES.find(s => s.id === st.sid) || {}).name || '';
    const ld = h('div', 'loading'); const bx = h('div', 'barx'); bx.appendChild(h('i')); const p = h('span', '', ''); p.id = 'prog';
    ld.append(bx, h('span', '', `${name}のデータを読み込み中`), p); V.replaceChildren(ld);
    try { S = await loadStore(st.sid); } catch (e) { if (my === tok) { const ew = h('div', 'wrap'); ew.append(h('div', 'empty', e.message)); V.replaceChildren(ew); } return; }
    if (my !== tok) return;
  }
  V.replaceChildren(st.view === 'store' ? viewStore(S) : st.view === 'model' ? viewModel(S) : viewSearch(S));
}

/* ---------- 部品 ---------- */
function seg(opts, cur, onPick, label) {
  const s = h('div', 'seg'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', label);
  opts.forEach(([v, t]) => { const b = btn('', t); b.setAttribute('aria-pressed', v === cur ? 'true' : 'false'); b.addEventListener('click', () => onPick(v)); s.appendChild(b); });
  return s;
}
function chips(opts, cur, onPick, label, wrap) {
  const s = h('div', wrap ? 'wchips' : 'chips'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', label);
  opts.forEach(([v, t]) => { const b = btn('chip', t); b.setAttribute('aria-pressed', v === cur ? 'true' : 'false'); b.addEventListener('click', () => onPick(v)); s.appendChild(b); });
  return s;
}
function kpi(label, value, cls, sub) { const k = h('div', 'kpi'); const b = h('b', cls || '', value); k.append(h('span', '', label), b); if (sub != null) k.append(h('small', '', sub)); return k; }
function shortV(v, kind) {
  if (v == null) return '';
  if (kind === 'rate') return Math.round(v) + '%';
  const a = Math.abs(v); let s;
  if (a >= 100000) s = Math.round(a / 10000) + '万'; else if (a >= 10000) s = (a / 10000).toFixed(1) + '万'; else s = nf.format(Math.round(a));
  return kind === 'diff' ? (v > 0 ? '+' : v < 0 ? '−' : '') + s : s;
}
/* 10日分の棒グラフ。右端が選んだ日 */
function barChart(items, kind, cls) {
  const box = h('div', 'fig' + (cls ? ' ' + cls : '')), s = sv('svg', { role: 'img', 'aria-label': '10日分の推移' }); box.appendChild(s);
  const draw = () => {
    const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
    s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.textContent = '';
    const n = items.length, L = 4, R = 4, top = 22, bot = kind === 'diff' ? 56 : 40, ih = H - top - bot, bw = (W - L - R) / n;
    const vs = items.map(x => x.v).filter(v => v != null);
    let mx = Math.max(0, ...vs), mn = kind === 'diff' ? Math.min(0, ...vs) : 0; if (mx === mn) mx = mn + 1;
    const y = v => top + (mx - v) / (mx - mn) * ih, y0 = y(0);
    const sel = items.findIndex(x => x.sel);
    if (sel >= 0) s.appendChild(sv('rect', { x: L + bw * sel + 1, y: 2, width: bw - 2, height: H - 4, rx: 10, class: 'selbg' }));
    s.appendChild(sv('line', { x1: L, x2: W - R, y1: y0, y2: y0, class: 'axis' }));
    const fs = bw < 40 ? 11 : 12;
    items.forEach((it, i) => {
      const cx = L + bw * i + bw / 2, w = Math.min(bw * .62, 40);
      if (it.v != null) {
        const y1 = y(Math.max(it.v, 0)), y2 = y(Math.min(it.v, 0));
        const c = kind === 'diff' ? (it.v >= 0 ? 'bpos' : 'bneg') : kind === 'g' ? 'bg' : 'brate';
        s.appendChild(sv('rect', { x: cx - w / 2, y: y1, width: w, height: Math.max(1.5, y2 - y1), rx: Math.min(5, w / 4), class: c + (it.sel ? ' sel' : '') }));
        const t = sv('text', { x: cx, y: it.v >= 0 ? y1 - 6 : y2 + 14, 'text-anchor': 'middle', class: 'vl', 'font-size': fs }); t.textContent = shortV(it.v, kind); s.appendChild(t);
      } else { const t = sv('text', { x: cx, y: y0 - 6, 'text-anchor': 'middle', 'font-size': fs }); t.textContent = 'なし'; s.appendChild(t); }
      const a = sv('text', { x: cx, y: H - 20, 'text-anchor': 'middle', class: 'xl' + (it.sel ? ' cur' : ''), 'font-size': fs }); a.textContent = bw < 40 ? it.lab.split('/').pop() : it.lab; s.appendChild(a);
      const b = sv('text', { x: cx, y: H - 5, 'text-anchor': 'middle', class: 'xl2' + (it.wd === 6 ? ' sat' : it.wd === 0 ? ' sun' : ''), 'font-size': fs }); b.textContent = WD[it.wd]; s.appendChild(b);
    });
  };
  const ro = new ResizeObserver(draw); ro.observe(box);
  return box;
}
const itemsFor = (t, fn) => win10(t).map(i => ({ lab: md(i), wd: wdOf(i), v: fn(i), sel: i === t }));
function spark(vals) {
  const s = sv('svg', { class: 'spk', viewBox: '0 0 110 30', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const mx = Math.max(1, ...vals.map(v => Math.abs(v || 0))), bw = 110 / Math.max(vals.length, 1);
  vals.forEach((v, i) => { if (v == null) return; const hh = Math.max(1, Math.abs(v) / mx * 14); s.appendChild(sv('rect', { x: i * bw + 1.5, y: v >= 0 ? 15 - hh : 15, width: bw - 3, height: hh, class: (v >= 0 ? 'p' : 'n') + (i === vals.length - 1 ? ' last' : '') })); });
  return s;
}
function track(v, maxAbs) {
  const tr = h('div', 'trk'), i = h('i'); if (v != null && maxAbs > 0) { const w = Math.min(50, Math.abs(v) / maxAbs * 50); i.style.width = w + '%'; i.style.left = v >= 0 ? '50%' : (50 - w) + '%'; i.style.background = v >= 0 ? 'var(--pos)' : 'var(--neg)'; }
  tr.appendChild(i); return tr;
}
function listRow(name, nameSmall, sub, v, met, sparkVals, maxAbs, onClick) {
  const r = btn('row'); const nm = h('div', 'nm', name); if (nameSmall) nm.append(h('small', '', nameSmall));
  const vv = h('div', 'val ' + (METS[met][1] === 'diff' ? tone(v) : ''), fmtMet(v, met)); vv.append(h('small', '', METS[met][0]));
  r.append(nm, h('div', 'sub', sub), spark(sparkVals), vv);
  if (METS[met][1] === 'diff') r.append(track(v, maxAbs));
  r.addEventListener('click', onClick); return r;
}
function metChart(t, met, getDay) {
  const c = h('div', 'card'), hd = h('div', 'cardhead');
  hd.append(icT('h3', 'ih', 'chart', '10日分の推移'), h('span', 'label', `${md(win10(t)[0])}〜${md(t)}`));
  c.append(hd, seg(Object.entries(METS).map(([k, v]) => [k, v[0]]), met, v => { st.met = v; LS.set('hp-met', v); render(); }, '指標'), barChart(itemsFor(t, i => val(getDay(i), met)), METS[met][1]));
  return c;
}
function prevDay(t, getDay) { for (let i = t - 1; i >= 0; i--) if (getDay(i)) return i; return -1; }
function kpis(x, px) {
  const k = h('div', 'kpis');
  const dlt = (met, f) => px ? '前日比 ' + f(val(x, met) - val(px, met)) : null;
  k.append(
    kpi('平均差枚', sgn(val(x, 'avg')), tone(val(x, 'avg')), dlt('avg', sgn)),
    kpi('総差枚', sgn(val(x, 'sum')), tone(val(x, 'sum')), dlt('sum', sgn)),
    kpi('平均G数', num(val(x, 'g')), '', dlt('g', sgn)),
    kpi('勝率', pct(val(x, 'win')), '', x ? `${num(x[3])}/${num(x[0])}台がプラス` : null));
  return k;
}
function storeBtn(S) {
  const b = btn('storebtn'); b.append(h('span', '', S.name)); b.insertAdjacentHTML('beforeend', ICON_DOWN);
  b.setAttribute('aria-label', `店舗を選ぶ（いまは${S.name}）`); b.addEventListener('click', openStorePick); return b;
}

/* ---------- トップ（全店） ---------- */
function viewDay() {
  const t = st.t, w = h('div', 'wrap'), cd = chainDay(t), pd = prevDay(t, chainDay);
  const rows = STORES.map(s => ({ s, x: s.day[t] })).filter(r => r.x);
  const hd = h('div', 'vhead'); hd.append(h('h2', 'title', `${mdw(t)}の全店`));
  const best = rows.slice().sort((a, b) => val(b.x, 'avg') - val(a.x, 'avg'))[0];
  const ld = h('p', 'lede');
  if (cd) { ld.append('全店の平均は '); ld.append(h('b', tone(val(cd, 'avg')), sgn(val(cd, 'avg')) + '枚')); if (best) { ld.append('。いちばん出たのは'); ld.append(h('b', '', best.s.name)); ld.append(`（平均${sgn(val(best.x, 'avg'))}枚）`); } }
  else ld.append('この日はどの店もデータがありません。');
  hd.append(ld);
  // データの日付と、狙い台が何日向けか
  if (SUM) {
    const tot = Object.values(SUM.stores).reduce((n, a) => n + (a.picks || 0), 0), stn = Object.values(SUM.stores).filter(a => a.picks).length;
    const fr = h('div', 'fresh');
    fr.append(icT('span', 'fchip', 'clock', `${isoMd(SUM.base)}までのデータ`), icT('span', 'fchip acc', 'target', tot ? `${isoMd(SUM.target)}の狙い台 ${stn}店・${tot}台` : `${isoMd(SUM.target)}の狙い台なし`));
    hd.append(fr);
  }
  w.append(hd);
  const cols = h('div', 'cols'), left = h('div', 'left'), right = h('div', 'left right');
  // 店舗（スマホでは一番上）
  const c = h('div', 'card'), ch = h('div', 'cardhead');
  ch.append(icT('h3', 'ih', 'target', '店を選ぶ'), h('span', 'label', `${STORES.length}店`));
  const so = st.tsort;
  c.append(ch, chips([['aim', '狙い台が多い順'], ['avg', '平均差枚順'], ['sum', '総差枚順'], ['win', '勝率順']], so, v => { st.tsort = v; LS.set('hp-tsort', v); render(); }, '並べ替え'));
  const ai = id => (SUM && SUM.stores[id]) || null;
  const list = STORES.map(s => ({ s, x: s.day[t], a: ai(s.id) }));
  const key = r => so === 'aim' ? (r.a ? r.a.picks * 1e5 + r.a.top : -1e9) : (r.x ? val(r.x, so) : -1e12);
  list.sort((p, q) => key(q) - key(p));
  const g = h('div', 'tgrid');
  list.forEach(({ s, x, a }) => {
    const b = btn(''), met = so === 'aim' ? 'avg' : so, v = x ? val(x, met) : null;
    const top = h('div', 'tt'); top.append(h('b', '', s.name));
    if (a) { const p = h('span', 'pk' + (a.picks ? ' on' : '')); p.insertAdjacentHTML('afterbegin', ico('target')); p.append(a.picks ? `${a.picks}台` : 'なし'); top.append(p); }
    b.append(top, h('span', 'v ' + (met === 'win' ? '' : tone(v)), x ? fmtMet(v, met) : 'データなし'));
    b.append(h('small', '', x ? (met === 'avg' ? `平均差枚 · 勝率${pct(val(x, 'win'))}` : met === 'win' ? `勝率 · 平均${sgn(val(x, 'avg'))}` : `${METS[met][0]} · 平均${sgn(val(x, 'avg'))}`) : ''));
    b.setAttribute('aria-label', `${s.name}を見る` + (a ? `（狙い台${a.picks}台）` : ''));
    b.addEventListener('click', () => go('store', s.id)); g.append(b);
  });
  c.append(g, h('p', 'note', SUM ? `的のマークは、${isoMdw(SUM.base)}までのデータで ${isoMdw(SUM.target)}に向けて選んだ、期待差枚 +${num(SUM.th)} 以上の台の数です。数字は${md(t)}の${METS[so === 'aim' ? 'avg' : so][0]}です。` : '狙い台のデータはまだありません。'));
  right.append(c);
  // 全店の数字（合計・前日比・累計・平均）を1枚に
  let yr = 0, mo = 0; const ym = DAYS[t].slice(0, 7);
  for (let i = 0; i <= t; i++) { const x = chainDay(i); if (!x) continue; yr += x[1]; if (DAYS[i].startsWith(ym)) mo += x[1]; }
  const hero = h('div', 'hero'), hh = h('div', 'hh');
  hh.append(h('span', '', `全店の合計差枚（${md(t)}）`));
  if (cd && pd >= 0) { const dl = cd[1] - chainDay(pd)[1], cp = h('span', 'chipn' + (dl < 0 ? ' neg' : '')); cp.insertAdjacentHTML('afterbegin', ico(dl < 0 ? 'down' : 'up')); cp.append(`前日比 ${sgn(dl)}`); hh.append(cp); }
  hero.append(hh, h('b', 'big ' + (cd ? tone(cd[1]) : ''), cd ? sgn(cd[1]) + '枚' : 'データなし'));
  if (cd) {
    const sg = h('div', 'hstats');
    [['平均差枚', sgn(val(cd, 'avg')), tone(val(cd, 'avg'))], ['平均G数', num(val(cd, 'g')), ''], ['勝率', pct(val(cd, 'win')), ''], ['台数', num(cd[0]), '']]
      .forEach(([l, v, cl]) => { const d = h('div'); d.append(h('small', '', l), h('b', cl, v)); sg.append(d); });
    hero.append(sg);
  }
  const two = h('div', 'two');
  [[`${+ym.slice(5)}月の累計`, mo], [`${DAYS[0].slice(0, 4)}年の累計`, yr]].forEach(([l, v]) => { const d = h('div'); d.append(h('small', '', l), h('b', tone(v), sgn(v) + '枚')); two.append(d); });
  hero.append(two);
  left.append(hero, metChart(t, st.met, chainDay));
  if (SUM && SUM.chain_bt && SUM.chain_bt.all) {
    const cb = SUM.chain_bt.all, bc = h('div', 'card'); bc.append(icT('h3', 'ih', 'check', '狙い台の答え合わせ（全店）'));
    const g2 = h('div', 'qbt');
    [['狙い台の平均', sgn(cb.avg), tone(cb.avg), `全台の平均 ${sgn(cb.base)}`], ['勝率', cb.win + '%', '', `延べ${num(cb.n)}台`]].forEach(([l, v, cl, sb]) => { const d = h('div'); d.append(h('span', '', l), h('b', cl, v), h('span', '', sb)); g2.append(d); });
    bc.append(g2, h('p', 'note', `${isoMd(SUM.bt_period[0])}〜${isoMd(SUM.bt_period[1])}に、毎日その日より前のデータだけで選んでいたらの成績です。店ごとの成績は各店の「狙い台」にあります。`));
    left.append(bc);
  }
  cols.append(right, left); w.append(cols);
  return w;
}

/* ---------- 店舗 ---------- */
function viewStore(S) {
  const t = st.t, si = STORES.find(s => s.id === S.id), gd = i => si.day[i], x = gd(t), pd = prevDay(t, gd);
  const w = h('div', 'wrap'), hd = h('div', 'vhead');
  hd.append(storeBtn(S), storeTabs(), h('h2', 'title', `${S.name}　${mdw(t)}`));
  const ld = h('p', 'lede');
  if (x) { ld.append(`${num(x[0])}台で平均 `); ld.append(h('b', tone(val(x, 'avg')), sgn(val(x, 'avg')) + '枚')); ld.append(`、勝率${pct(val(x, 'win'))}。`); if (pd >= 0) ld.append(`前日（${md(pd)}）は平均${sgn(val(gd(pd), 'avg'))}枚。`); }
  else ld.append('この日のデータはありません。');
  hd.append(ld); w.append(hd);
  const cols = h('div', 'cols'), left = h('div', 'left'), right = h('div', 'left');
  left.append(kpis(x, pd >= 0 ? gd(pd) : null), metChart(t, st.met, gd));
  // 台番で探す
  const fc = h('div', 'card'); fc.append(h('h3', '', '台番号で見る'));
  const f = h('form', 'search'), inp = h('input'); inp.type = 'search'; inp.inputMode = 'numeric'; inp.placeholder = '台番号（例: ' + S.units[Math.floor(S.U / 2)] + '）'; inp.id = 'unitFind'; inp.setAttribute('aria-label', '台番号');
  const fb = btn('btn fill', '見る'); fb.type = 'submit'; f.append(inp, fb);
  const msg = h('p', 'note', '');
  f.addEventListener('submit', ev => { ev.preventDefault(); const u = S.units.indexOf(inp.value.trim()); if (u < 0) { msg.textContent = `${inp.value.trim()}番は見つかりませんでした。`; return; } msg.textContent = ''; openUnit(S, u, t); });
  fc.append(f, msg); left.append(fc);
  // 機種ごと
  const days = win10(t), MS = days.map(i => modelStats(S, i)), cur = MS[MS.length - 1];
  const ms = st.msort, sortMet = ms === 'n' ? 'avg' : ms;
  const arr = [...cur.entries()].map(([m, s]) => ({ m, s })).sort((a, b) => ms === 'n' ? (b.s[0] - a.s[0] || val(b.s, 'avg') - val(a.s, 'avg')) : val(b.s, ms) - val(a.s, ms));
  const c = h('div', 'card'), ch = h('div', 'cardhead'); ch.append(h('h3', '', '機種ごとの結果'), h('span', 'label', `${arr.length}機種`));
  c.append(ch, chips([['n', '台数順'], ['avg', '平均差枚順'], ['sum', '総差枚順'], ['g', '平均G順'], ['win', '勝率順']], ms, v => { st.msort = v; LS.set('hp-msort', v); st.mlimit = 30; render(); }, '並べ替え'));
  const maxAbs = Math.max(1, ...arr.map(r => Math.abs(val(r.s, sortMet) || 0)));
  const ls = h('div', 'list');
  if (!arr.length) ls.append(h('div', 'empty', 'この日のデータはありません'));
  arr.slice(0, st.mlimit).forEach(({ m, s }) => ls.append(listRow(S.models[m], `${s[0]}台`, `平均${num(val(s, 'g'))}G · 勝率${pct(val(s, 'win'))} · 総${sgn(s[1])}`, val(s, sortMet), sortMet, MS.map(M => val(M.get(m), 'avg')), maxAbs, () => { st.mname = S.models[m]; LS.set('hp-mname', st.mname); go('model'); })));
  c.append(ls);
  if (arr.length > st.mlimit) { const mb = btn('more', `残り${arr.length - st.mlimit}機種を表示`); mb.addEventListener('click', () => { st.mlimit = 1e9; render(); }); c.append(mb); }
  right.append(c); cols.append(left, right); w.append(cols);
  return w;
}

/* ---------- 機種 ---------- */
function pickModel(S, t) {
  let m = S.models.indexOf(st.mname);
  const days = win10(t), present = new Set();
  days.forEach(i => { for (let u = 0; u < S.U; u++) if (S.mm[u][i] >= 0) present.add(S.mm[u][i]); });
  if (m < 0 || !present.has(m)) { const M = modelStats(S, t); let best = -1, bn = -1; M.forEach((s, k) => { if (s[0] > bn) { bn = s[0]; best = k; } }); m = best; }
  return m;
}
function viewModel(S) {
  const t = st.t, w = h('div', 'wrap'), m = pickModel(S, t);
  const hd = h('div', 'vhead'), bs = h('div', 'wchips'); bs.append(storeBtn(S));
  if (m < 0) { hd.append(bs, h('h2', 'title', `${S.name}　${mdw(t)}`), h('p', 'lede', 'この10日間のデータがありません。')); w.append(hd); return w; }
  const mb = btn('storebtn'); mb.append(h('span', '', '機種を選ぶ')); mb.insertAdjacentHTML('beforeend', ICON_DOWN); mb.addEventListener('click', () => openModelPick(S, t)); bs.append(mb);
  const gd = i => modelStats(S, i).get(m) || null, x = gd(t), pd = prevDay(t, gd);
  hd.append(bs, h('h2', 'title', S.models[m]));
  const ld = h('p', 'lede'); ld.append(`${S.name}・${mdw(t)}。`);
  if (x) { ld.append(`${x[0]}台で平均 `); ld.append(h('b', tone(val(x, 'avg')), sgn(val(x, 'avg')) + '枚')); ld.append(`、平均${num(val(x, 'g'))}G。`); } else ld.append('この日はこの機種のデータがありません。');
  hd.append(ld); w.append(hd);
  const cols = h('div', 'cols'), left = h('div', 'left'), right = h('div', 'left');
  left.append(kpis(x, pd >= 0 ? gd(pd) : null), metChart(t, st.met, gd));
  // 台 × 日 の表: 左に台番と選んだ日を固定し、右へスクロールすると過去の日（30日分）
  const days = []; for (let i = t; i >= Math.max(0, t - 29); i--) days.push(i);
  const units = [];
  for (let u = 0; u < S.U; u++) if (days.some(i => S.mm[u][i] === m)) units.push(u);
  const c = h('div', 'card'), ch = h('div', 'cardhead'); ch.append(h('h3', '', '台ごとの過去データ'), h('span', 'label', `${units.length}台 · ${days.length}日分`));
  const gm = st.gmet;
  c.append(ch, seg([['d', '差枚'], ['g', 'G数']], gm, v => { st.gmet = v; LS.set('hp-gmet', v); render(); }, '表の数字'));
  const wrap = h('div', 'heatwrap'), tb = h('table', 'heat pin'), th = h('thead'), tr = h('tr');
  tr.append(h('th', '', '台番'));
  days.forEach(i => { const c2 = h('th', i === t ? 'cur' : ''); c2.append(h('span', '', md(i)), h('small', wdOf(i) === 6 ? 'sat' : wdOf(i) === 0 ? 'sun' : '', WD[wdOf(i)])); tr.append(c2); });
  tr.append(h('th', 'tot', gm === 'd' ? '合計' : '平均'));
  th.append(tr); tb.append(th);
  const body = h('tbody'), colSum = days.map(() => [0, 0]);
  units.forEach(u => {
    const r = h('tr'), c0 = h('td'), ub = btn('', S.units[u]); ub.setAttribute('aria-label', `${S.units[u]}番の詳細`); ub.addEventListener('click', () => openUnit(S, u, t)); c0.append(ub); r.append(c0);
    let tot = 0, cnt = 0;
    days.forEach((i, j) => {
      const mi = S.mm[u][i], cell = h('td', i === t ? 'cur' : '');
      if (mi === m) {
        const v = gm === 'd' ? S.d[u][i] : S.g[u][i];
        if (v == null) { cell.textContent = '—'; cell.classList.add('na'); }
        else {
          cell.textContent = gm === 'd' ? sgn(v) : num(v);
          if (gm === 'd') { cell.classList.add(v >= 0 ? 'c-pos' : 'c-neg'); cell.style.setProperty('--a', Math.round(Math.min(1, Math.abs(v) / 5000) * 55 + 6) + '%'); }
          else { cell.classList.add('c-g'); cell.style.setProperty('--a', Math.round(Math.min(1, v / 10000) * 50 + 4) + '%'); }
          tot += v; cnt++; colSum[j][0] += v; colSum[j][1]++;
        }
      } else if (mi >= 0) { cell.textContent = '別機種'; cell.classList.add('oth'); cell.title = S.models[mi]; }
      else { cell.textContent = '—'; cell.classList.add('na'); }
      r.append(cell);
    });
    r.append(h('td', 'tot ' + (gm === 'd' ? tone(tot) : ''), cnt ? (gm === 'd' ? sgn(tot) : num(tot / cnt)) : '—'));
    body.append(r);
  });
  tb.append(body);
  const tf = h('tfoot'), fr = h('tr'); fr.append(h('td', '', '平均'));
  colSum.forEach(([s2, n], j) => fr.append(h('td', days[j] === t ? 'cur' : '', n ? (gm === 'd' ? sgn(s2 / n) : num(s2 / n)) : '—'))); fr.append(h('td', 'tot', ''));
  tf.append(fr); tb.append(tf); wrap.append(tb);
  c.append(wrap, h('p', 'note', `左の2列（台番と${md(t)}）は固定です。表を横にスクロールすると、過去の日にさかのぼれます。「別機種」はその日ほかの機種が入っていた台番です。台番号を押すと、その台の詳細が出ます。`));
  right.append(c); cols.append(left, right); w.append(cols);
  return w;
}

/* ---------- 狙い台（tools/ai/ai.py が毎朝作る data/ai/*.json） ----------
   選び方: 総合順位の高い順に 1機種5台・1店10台まで取り、そのうち期待差枚が +500 以上の台。
   成績: 7〜9月で決めた選び方を、10/1〜12/2 に「その日より前のデータだけ」で毎日当てはめた答え合わせ。 */
let SUM = null;
const AIC = {}, AIP = {};
const FOCUS = { minami6: ['ヴァルヴレイヴ2'], asabu: ['カバネリ'] };
const U_UNIT = 0, U_M = 1, U_EXP = 2, U_SC = 3, U_SM = 4, U_OK = 5, U_D1 = 6, U_G1 = 7, U_MI = 8, U_PL = 9, U_D7 = 10, U_G7 = 11;
function loadAI(id) {
  if (AIC[id]) return Promise.resolve(AIC[id]);
  if (!AIP[id]) {
    AIP[id] = fetch('data/ai/' + id + '.json').then(r => { if (!r.ok) throw new Error('狙い台のデータを読み込めませんでした（' + r.status + '）'); return r.json(); }).then(j => (AIC[id] = j));
    AIP[id].catch(() => { delete AIP[id]; });
  }
  return AIP[id];
}
const isoMdw = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return `${m}/${d}（${WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}）`; };
const isoMd = s => { if (!s) return ''; const [, m, d] = s.split('-').map(Number); return `${m}/${d}`; };
const aiKey = () => st.nosmart ? (st.nooki ? 'none' : 'nosmart') : (st.nooki ? 'nooki' : 'all');
const aiRows = A => A.units.filter(r => !(st.nosmart && r[U_SM]) && !(st.nooki && r[U_OK]));
function aiPick(rows, perModel, cap, th) {  // rows は総合順位の順
  const c = {}, out = [];
  for (const r of rows) { if ((c[r[U_M]] || 0) >= perModel) continue; c[r[U_M]] = (c[r[U_M]] || 0) + 1; out.push(r); if (out.length >= cap) break; }
  return th == null ? out : out.filter(r => r[U_EXP] >= th);
}
const isFocus = (sid, name) => (FOCUS[sid] || []).some(k => name.includes(k));
function filterChips() {
  const s = h('div', 'wchips'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', '機種の絞り込み');
  [['nosmart', 'スマスロを除く'], ['nooki', '沖スロを除く']].forEach(([k, t]) => {
    const b = btn('chip', t); b.setAttribute('aria-pressed', st[k] ? 'true' : 'false');
    b.addEventListener('click', () => { st[k] = !st[k]; LS.set('hp-' + k, st[k] ? '1' : ''); render(); }); s.append(b);
  });
  return s;
}
const fLabel = () => st.nosmart && st.nooki ? 'スマスロ・沖スロを除いたとき' : st.nosmart ? 'スマスロを除いたとき' : st.nooki ? '沖スロを除いたとき' : '絞り込みなし';
function storeTabs() {
  return seg([['ai', '狙い台'], ['table', '期待値表'], ['models', '機種別'], ['data', '日ごと']], st.stab, v => { st.stab = v; LS.set('hp-stab', v); st.mlimit = 30; render(); window.scrollTo(0, 0); }, '店のページ');
}
function aiHead(A, sub) {
  const hd = h('div', 'vhead'), sb = btn('storebtn'); sb.append(h('span', '', A.name)); sb.insertAdjacentHTML('beforeend', ICON_DOWN);
  sb.setAttribute('aria-label', `店舗を選ぶ（いまは${A.name}）`); sb.addEventListener('click', openStorePick);
  hd.append(sb, storeTabs(), h('h2', 'title', sub[0]), h('p', 'lede', sub[1]));
  return hd;
}
function aimRow(A, r, rank, weak) {
  const b = btn('aimrow' + (weak ? ' weak' : '')), u = h('div', 'u', r[U_UNIT] + '番');
  const tags = []; if (r[U_SM]) tags.push('スマスロ'); if (r[U_OK]) tags.push('沖スロ');
  const m = h('div', 'm', A.models[r[U_M]]); if (isFocus(A.id, A.models[r[U_M]])) { const bd = h('span', 'badge'); bd.insertAdjacentHTML('afterbegin', ico('flame')); bd.append('注目'); m.append(bd); }
  const ev = h('div', 'ev ' + (weak ? '' : 'pos'), sgn(r[U_EXP])); ev.append(h('small', '', '期待差枚'));
  const f = h('div', 'f'), fc = (txt, cls) => f.append(h('span', cls || '', txt));
  fc(r[U_D1] == null ? '前日 データなし' : `前日 ${sgn(r[U_D1])}・${num(r[U_G1])}G`, r[U_D1] == null ? '' : tone(r[U_D1]));
  if (r[U_MI]) fc(`${r[U_MI]}日連続−`, 'neg'); else if (r[U_PL]) fc(`${r[U_PL]}日連続+`, 'pos');
  if (r[U_D7] != null) fc(`7日 ${sgn(r[U_D7])}・平均${num(r[U_G7])}G`, tone(r[U_D7]));
  b.append(h('div', 'rk', rank), u, ev, m, f);
  b.setAttribute('aria-label', `${r[U_UNIT]}番 ${A.models[r[U_M]]} 期待差枚${sgn(r[U_EXP])}`);
  b.addEventListener('click', () => openUnitAI(A, r));
  return b;
}
function btCard(A, key, title) {
  const s = (A.bt || {})[key], c = h('div', 'card'), hd = h('div', 'cardhead');
  hd.append(icT('h3', 'ih', 'check', title || 'この選び方の成績'), h('span', 'label', fLabel()));
  c.append(hd, h('span', 'label', `${isoMd(A.bt_period[0])}〜${isoMd(A.bt_period[1])}に、毎日その日より前のデータだけで選んでいたら（選び方は${isoMd(A.bt_tune[0])}〜${isoMd(A.bt_tune[1])}で決めたもの）`));
  if (!s) { c.append(h('p', 'note', 'この期間、条件を満たす台は1台も出ませんでした。')); return c; }
  const g = h('div', 'qbt');
  const cell = (l, v, cls, sub) => { const d = h('div'); d.append(h('span', '', l), h('b', cls || '', v), h('span', '', sub)); g.append(d); };
  cell('狙い台の平均差枚', sgn(s.avg), tone(s.avg), `店全体の平均 ${sgn(s.base)}`);
  cell('勝率', s.win + '%', '', `延べ${num(s.n)}台`);
  cell('狙い台が出た日', `${s.days}日`, '', `1日あたり${(s.n / s.days).toFixed(1)}台`);
  cell('合計差枚', sgn(s.total), tone(s.total), `1番手だけなら平均${sgn(s.top1)}`);
  c.append(g);
  const notes = [];
  if (s.n < 30) notes.push(`延べ${s.n}台と少ないので、たまたまの差が大きい数字です。`);
  if (s.avg < 500) notes.push('この期間は平均が +500 に届いていません。');
  if (notes.length) c.append(h('p', 'note', notes.join('')));
  return c;
}
function viewAI(A) {
  const w = h('div', 'wrap'), rows = aiRows(A), picks = aiPick(rows, 5, 10, A.th);
  const lede = `${isoMdw(A.base)}までのデータで、${isoMdw(A.target)}に向けて選んだ台です。` + (A.base < SUMBASE() ? `この店は${isoMd(A.base)}の次の日のデータがまだありません。` : '');
  w.append(aiHead(A, [`${isoMdw(A.target)}の狙い台`, lede]));
  const cols = h('div', 'cols'), left = h('div', 'left'), right = h('div', 'left');
  const c = h('div', 'card'), ch = h('div', 'cardhead');
  ch.append(icT('h3', 'ih', 'target', picks.length ? `期待差枚 +${num(A.th)} 以上の台` : `期待差枚 +${num(A.th)} 以上の台はありません`), h('span', 'label', picks.length ? `${picks.length}台` : ''));
  c.append(ch, filterChips());
  const ls = h('div', 'list');
  if (picks.length) picks.forEach((r, i) => ls.append(aimRow(A, r, i + 1)));
  else {
    const ref = aiPick(rows, 5, 5);
    if (ref.length) { c.append(h('p', 'note', '参考に、総合順位の上位5台を出します（+500 未満）。')); ref.forEach((r, i) => ls.append(aimRow(A, r, i + 1, true))); }
    else ls.append(h('div', 'empty', '当てはまる台がありません'));
  }
  c.append(ls, h('p', 'note', '期待差枚は、過去の同じような台が次の日にどれだけ出たかからの目安です。当たる保証はありません。台番号を押すと、その台の10日間が出ます。'));
  left.append(c, btCard(A, aiKey()));
  // 全台の順位
  const rc = h('div', 'card'), rh = h('div', 'cardhead'); rh.append(icT('h3', 'ih', 'list', '全台の順位'), h('span', 'label', `${rows.length}台`));
  rc.append(rh); const rl = h('div', 'list');
  rows.slice(0, st.mlimit).forEach((r, i) => rl.append(aimRow(A, r, i + 1, r[U_EXP] < A.th)));
  rc.append(rl);
  if (rows.length > st.mlimit) { const mb = btn('more', `残り${rows.length - st.mlimit}台を表示`); mb.addEventListener('click', () => { st.mlimit = 1e9; render(); }); rc.append(mb); }
  right.append(rc); cols.append(left, right); w.append(cols);
  return w;
}
function viewTable(A) {
  const w = h('div', 'wrap'), T = A.table;
  const from = (() => { const [y, m, d] = A.base.split('-').map(Number), x = new Date(Date.UTC(y, m - 1, d - 89)); return `${x.getUTCMonth() + 1}/${x.getUTCDate()}`; })();
  w.append(aiHead(A, ['期待値表', `${from}〜${isoMd(A.base)}の90日間に、それぞれの条件に当てはまった台の、その日の成績です。`]));
  const c = h('div', 'card');
  if (!T.length) { c.append(h('div', 'empty', 'データが足りません')); w.append(c); return w; }
  const all = T[0], base = all[4];
  const wrap = h('div', 'xtw'), tb = h('table', 'xt'), th = h('thead'), tr = h('tr');
  ['条件', '延べ台数', '平均差枚', '機械割', '勝率'].forEach(x => tr.append(h('th', '', x))); th.append(tr); tb.append(th);
  const bd = h('tbody'); let g = null;
  T.forEach(r => {
    if (r[0] !== g) { g = r[0]; const gr = h('tr', 'grp'), td = h('td', '', g); td.colSpan = 5; gr.append(td); bd.append(gr); }
    const x = h('tr');
    x.append(h('td', '', r[1]), h('td', '', num(r[2])));
    const dv = h('td', tone(r[3]), sgn(r[3]));
    const kw = h('td', '', r[4] == null ? '—' : r[4].toFixed(1) + '%');
    if (r[4] != null && base != null && r !== all) { const dlt = r[4] - base; if (Math.abs(dlt) >= .3) { kw.classList.add(dlt > 0 ? 'hp' : 'hn'); kw.style.setProperty('--a', Math.round(Math.min(1, Math.abs(dlt) / 3) * 45 + 8) + '%'); } }
    x.append(dv, kw, h('td', '', r[5].toFixed(1) + '%'));
    bd.append(x);
  });
  tb.append(bd); wrap.append(tb);
  c.append(wrap, h('p', 'note', `機械割は G数×3枚を投入として計算した目安で、色は店全体（${base == null ? '—' : base.toFixed(1) + '%'}）より高い・低い条件です。みんレポのG数はボーナス中も数えるので、100%からの差は実際より小さめに出ます。台数が少ない条件（30台未満）は出していません。`));
  w.append(c);
  return w;
}
function viewModels(A) {
  const w = h('div', 'wrap'), rows = aiRows(A), by = new Map();
  rows.forEach(r => { if (!by.has(r[U_M])) by.set(r[U_M], []); by.get(r[U_M]).push(r); });
  const bm = (A.bt || {}).models || {};
  const arr = [...by.entries()].map(([m, rs]) => ({ m, name: A.models[m], rs, top: aiPick(rs, 5, 5), best: rs[0][U_EXP] }))
    .sort((a, b) => isFocus(A.id, b.name) - isFocus(A.id, a.name) || b.best - a.best || b.rs.length - a.rs.length);
  w.append(aiHead(A, [`機種別（${isoMdw(A.target)}）`, '機種ごとに、総合順位の高い5台までと期待差枚です。+500 以上の台に色が付きます。']));
  const c = h('div', 'card'), ch = h('div', 'cardhead'); ch.append(h('h3', '', '機種ごとの狙い台'), h('span', 'label', `${arr.length}機種`));
  c.append(ch, filterChips());
  const ml = h('div', 'mlist');
  arr.slice(0, st.mlimit).forEach(({ m, name, rs, top }) => {
    const mc = h('div', 'mcard'), t = h('h4', '', name);
    if (isFocus(A.id, name)) t.append(h('span', 'badge', '注目'));
    const ok = top.filter(r => r[U_EXP] >= A.th).length;
    if (ok) t.append(h('span', 'badge', `狙い ${ok}台`));
    mc.append(t);
    const b = bm[name];
    mc.append(h('div', 'st', `${rs.length}台` + (b ? ` · 答え合わせ: 狙い台の平均 ${sgn(b.avg)}枚（この機種の平均 ${sgn(b.base)}）、勝率${b.win}%、延べ${b.n}台` : '')));
    const us = h('div', 'us');
    top.forEach(r => { const ub = btn(r[U_EXP] >= A.th ? 'ok' : ''); ub.append(h('b', '', r[U_UNIT]), ' ' + sgn(r[U_EXP])); ub.setAttribute('aria-label', `${r[U_UNIT]}番 期待差枚${sgn(r[U_EXP])}`); ub.addEventListener('click', () => openUnitAI(A, r)); us.append(ub); });
    const go2 = btn('chip', '過去の台データ'); go2.addEventListener('click', () => { st.mname = name; LS.set('hp-mname', name); go('model', A.id); });
    mc.append(us, go2); ml.append(mc);
  });
  c.append(ml);
  if (arr.length > st.mlimit) { const mb = btn('more', `残り${arr.length - st.mlimit}機種を表示`); mb.addEventListener('click', () => { st.mlimit = 1e9; render(); }); c.append(mb); }
  c.append(h('p', 'note', '「答え合わせ」は、その機種の中で上位5台のうち +500 以上だった台の、10/1〜12/2 の実際の成績です（延べ20台以上の機種だけ）。'));
  w.append(c);
  return w;
}
const SUMBASE = () => (SUM && SUM.base) || '';
async function openUnitAI(A, r) {
  const extra = si => {
    const rk = A.units.indexOf(r) + 1;
    si.append(h('p', 'note', `${isoMdw(A.target)}の期待差枚 ${sgn(r[U_EXP])}枚 · 店内の総合順位 ${rk}位／${A.units.length}台`));
  };
  let S = SC[A.id];
  if (!S) {
    openSheet(si => { si.append(sheetHead(`${r[U_UNIT]}番`, `${A.name}・${A.models[r[U_M]]}`)); extra(si); si.append(h('p', 'note', '台データを読み込み中…')); });
    try { S = await loadStore(A.id); } catch (e) { return; }
  }
  const u = S.units.indexOf(r[U_UNIT]);
  if (u < 0) return;
  openUnit(S, u, N - 1, extra);
}

/* ---------- シート ---------- */
const sheet = $('sheet');
function openSheet(build) { const si = $('sheetIn'); si.textContent = ''; si.append(h('div', 'grab')); build(si); if (!sheet.open) { try { sheet.showModal(); } catch (e) { sheet.setAttribute('open', ''); } } sheet.scrollTop = 0; }
function closeSheet() { try { sheet.close(); } catch (e) { sheet.removeAttribute('open'); } }
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
function sheetHead(title, sub) { const d = h('div', 'shead'), a = h('div'); a.append(h('h3', '', title)); if (sub) a.append(h('p', '', sub)); const x = btn('xbtn'); x.innerHTML = ICON_X; x.setAttribute('aria-label', '閉じる'); x.addEventListener('click', closeSheet); d.append(a, x); return d; }
function openUnit(S, u, t, extra) {
  t = Math.min(t, N - 1);
  openSheet(si => {
    const m = modelNear(S, u, t + 1);
    si.append(sheetHead(`${S.units[u]}番`, `${S.name}・${m >= 0 ? S.models[m] : '機種不明'}`));
    if (extra) extra(si);
    si.append(h('span', 'label', '差枚'), barChart(itemsFor(t, i => S.d[u][i]), 'diff', 'sm'));
    si.append(h('span', 'label', 'G数'), barChart(itemsFor(t, i => S.g[u][i]), 'g', 'sm'));
    const tb = h('table', 'tbl'), hr = h('tr'); ['日付', '機種', 'G数', '差枚'].forEach(x => hr.append(h('th', '', x))); const th = h('thead'); th.append(hr); tb.append(th);
    const bd = h('tbody');
    win10(t).slice().reverse().forEach(i => {
      const r = h('tr', i === t ? 'cur' : ''), mi = S.mm[u][i];
      r.append(h('td', '', mdw(i)), h('td', '', mi >= 0 ? S.models[mi] : '—'), h('td', '', num(S.g[u][i])), h('td', tone(S.d[u][i]), sgn(S.d[u][i])));
      bd.append(r);
    });
    tb.append(bd); const sc = h('div', 'heatwrap'); sc.style.background = 'none'; sc.append(tb); si.append(sc);
    let s10 = 0, n10 = 0; win10(t).forEach(i => { const v = S.d[u][i]; if (v != null) { s10 += v; n10++; } });
    si.append(h('p', 'note', `10日間の合計 ${sgn(s10)}枚（${n10}日分）`));
  });
}
function openStorePick() {
  openSheet(si => {
    si.append(sheetHead('店舗を選ぶ', `${mdw(st.t)}の平均差枚`));
    const g = h('div', 'sgrid');
    STORES.forEach(s => {
      const x = s.day[st.t], b = btn(''), v = val(x, 'avg'); b.setAttribute('aria-pressed', s.id === st.sid ? 'true' : 'false');
      b.append(h('b', '', s.name), h('small', tone(v), x ? sgn(v) + '枚' : 'データなし'));
      b.addEventListener('click', () => { closeSheet(); go(st.view === 'day' ? 'store' : st.view, s.id); }); g.append(b);
    });
    si.append(g);
  });
}
function openModelPick(S, t) {
  openSheet(si => {
    si.append(sheetHead('機種を選ぶ', `${S.name}・${mdw(t)}までの10日間にあった機種`));
    const counts = new Map(); win10(t).forEach(i => { for (let u = 0; u < S.U; u++) { const m = S.mm[u][i]; if (m >= 0) counts.set(m, Math.max(counts.get(m) || 0, 0)); } });
    const M = modelStats(S, t);
    const arr = [...counts.keys()].map(m => ({ m, n: (M.get(m) || [0])[0], v: val(M.get(m), 'avg') })).sort((a, b) => b.n - a.n || S.models[a.m].localeCompare(S.models[b.m], 'ja'));
    const f = h('div', 'search'), inp = h('input'); inp.type = 'search'; inp.placeholder = '機種名で絞る'; inp.id = 'modelFind'; inp.setAttribute('aria-label', '機種名'); f.append(inp);
    const list = h('div', 'pick');
    const draw = () => {
      const q = inp.value.trim().toLowerCase(); list.textContent = '';
      arr.filter(a => !q || S.models[a.m].toLowerCase().includes(q)).forEach(a => {
        const b = btn(''); b.setAttribute('aria-pressed', S.models[a.m] === st.mname ? 'true' : 'false');
        b.append(h('span', '', S.models[a.m]), h('small', '', a.n ? `${a.n}台 · ${sgn(a.v)}` : 'この日はなし'));
        b.addEventListener('click', () => { st.mname = S.models[a.m]; LS.set('hp-mname', st.mname); closeSheet(); go('model'); }); list.append(b);
      });
      if (!list.children.length) list.append(h('div', 'empty', '見つかりませんでした'));
    };
    inp.addEventListener('input', draw); draw(); si.append(f, list);
  });
}

/* ---------- 条件で探す（カバネリツールと同じ組み立て方） ---------- */
const METRICS = { d: ['差枚', '枚'], g: ['G数', 'G'], rel: ['店平均との差枚', '枚'] };
const CMPS = { gt: '超え', ge: '以上', le: '以下', lt: '未満' };
const DEF_ATTRS = [
  { id: 'g5k', name: '5000G超え', metric: 'g', cmp: 'gt', v: 5000, color: '#4f8fe0' },
  { id: 'g8k', name: '8000G超え', metric: 'g', cmp: 'gt', v: 8000, color: '#0b3d91' },
  { id: 'low', name: '1000G未満', metric: 'g', cmp: 'lt', v: 1000, color: '#9aa0ad' },
  { id: 'plus', name: '差枚プラス', metric: 'd', cmp: 'gt', v: 0, color: '#6fc684' },
  { id: 'p2k', name: '+2000超え', metric: 'd', cmp: 'gt', v: 2000, color: '#1e9b47' },
  { id: 'p3k', name: '+3000超え', metric: 'd', cmp: 'gt', v: 3000, color: '#0b5c29' },
  { id: 'minus', name: '差枚マイナス', metric: 'd', cmp: 'lt', v: 0, color: '#f0a36b' },
  { id: 'm2k', name: '−2000以下', metric: 'd', cmp: 'le', v: -2000, color: '#c2410c' },
];
const SWATCH = ['#4f8fe0', '#0b3d91', '#9aa0ad', '#6fc684', '#1e9b47', '#0b5c29', '#f0a36b', '#c2410c', '#8e44ad', '#d4a017'];
let ATTRS = (() => { const a = jget('hp-attrs', null); return Array.isArray(a) && a.length ? a : clone(DEF_ATTRS); })();
const saveAttrs = () => LS.set('hp-attrs', JSON.stringify(ATTRS));
const attrById = id => ATTRS.find(a => a.id === id);
function mval(S, u, i, m) { const d = S.d[u][i]; if (m === 'd') return d; if (m === 'g') return S.g[u][i]; if (m === 'rel') return d == null || S.avg[i] == null ? null : d - S.avg[i]; return null; }
const cmpOk = (x, c, v) => c === 'gt' ? x > v : c === 'ge' ? x >= v : c === 'le' ? x <= v : x < v;
const attrHit = (S, a, u, i) => { if (!a) return false; const x = mval(S, u, i, a.metric); return x != null && cmpOk(x, a.cmp, +a.v); };
const LET = 'ABCD', LCOL = ['#3e6aa6', '#bd5d3a', '#1c7a49', '#8a5a00'];
const COUNT_OPS = { ge1: '1回以上', ge2: '2回以上', ge3: '3回以上', all: '毎日', none: '1回もない' };
const TEMPLATES = [
  { name: '凹み×回ってる', mode: 'and', conds: [{ type: 'sum', n: 5, metric: 'd', agg: 'sum', cmp: 'lt', v: 0 }, { type: 'count', n: 5, attr: 'g5k', op: 'ge2' }] },
  { name: '7000枚超えが過去10日にある', mode: 'and', conds: [{ type: 'exist', n: 10, metric: 'd', cmp: 'gt', v: 7000, ex: 'yes' }] },
  { name: '大勝ちの後に凹んだ台', mode: 'and', conds: [{ type: 'exist', n: 10, metric: 'd', cmp: 'gt', v: 5000, ex: 'yes' }, { type: 'sum', n: 3, metric: 'd', agg: 'sum', cmp: 'lt', v: 0 }] },
  { name: '連続マイナス', mode: 'and', conds: [{ type: 'streak', attr: 'minus', k: 3 }] },
  { name: '回ったか勝ったか片方（XOR）', mode: 'xor', conds: [{ type: 'count', n: 1, attr: 'g8k', op: 'ge1' }, { type: 'count', n: 1, attr: 'plus', op: 'ge1' }] },
  { name: '爆発続きを外す（NAND）', mode: 'nand', conds: [{ type: 'count', n: 5, attr: 'p3k', op: 'ge1' }, { type: 'sum', n: 5, metric: 'g', agg: 'avg', cmp: 'gt', v: 6000 }] },
];
const QMODES = [['and', 'AND', 'すべて満たす'], ['or', 'OR', 'どれか1つ以上'], ['xor', 'XOR', '1つだけ満たす'], ['nand', 'NAND', 'すべては満たさない'], ['expr', '式で組む', 'カッコ・NOTも使う']];
let Q = (() => { const q = jget('hp-q', null); return q && Array.isArray(q.conds) && q.conds.length ? q : Object.assign(clone(TEMPLATES[0]), { expr: ['A', 'AND', 'B'] }); })();
let QSAVED = jget('hp-qsaved', []); if (!Array.isArray(QSAVED)) QSAVED = [];
const saveQ = () => LS.set('hp-q', JSON.stringify(Q));
const HIT = 1000;
function evalCond(S, u, e, c) {  // e: 判定する日の添字。その日より前のデータだけを使う
  if (c.type === 'count') {
    const a = attrById(c.attr); if (!a) return false;
    let k = 0, m = 0; for (let i = Math.max(0, e - c.n); i < e; i++) { if (S.d[u][i] == null) continue; m++; if (attrHit(S, a, u, i)) k++; }
    return c.op === 'ge1' ? k >= 1 : c.op === 'ge2' ? k >= 2 : c.op === 'ge3' ? k >= 3 : c.op === 'all' ? (m > 0 && k === m) : k === 0;
  }
  if (c.type === 'exist') {
    let f = false; for (let i = Math.max(0, e - c.n); i < e; i++) { const x = mval(S, u, i, c.metric); if (x != null && cmpOk(x, c.cmp, +c.v)) { f = true; break; } }
    return c.ex === 'no' ? !f : f;
  }
  if (c.type === 'sum') {
    let s = 0, m = 0; for (let i = Math.max(0, e - c.n); i < e; i++) { const v = mval(S, u, i, c.metric); if (v != null) { s += v; m++; } }
    if (!m) return false; return cmpOk(c.agg === 'avg' ? s / m : s, c.cmp, +c.v);
  }
  if (c.type === 'streak') { const a = attrById(c.attr); if (!a) return false; let k = 0; for (let i = e - 1; i >= 0 && attrHit(S, a, u, i); i--) k++; return k >= c.k; }
  return false;
}
const BIN = { AND: (a, b) => a && b, OR: (a, b) => a || b, XOR: (a, b) => a !== b, NAND: (a, b) => !(a && b) };
function evalExpr(t, vals) {  // 左から順に計算。カッコが先。NOT は直後の1つだけ
  let p = 0;
  const prim = () => {
    const x = t[p++];
    if (x === 'NOT') return !prim();
    if (x === '(') { const v = seq(); if (t[p++] !== ')') throw new Error('カッコが閉じていません'); return v; }
    if (x in vals) return vals[x];
    throw new Error(x == null ? '式が途中で終わっています' : `「${x}」の位置を見直してください`);
  };
  const seq = () => { let v = prim(); while (t[p] in BIN) { const op = t[p++]; v = BIN[op](v, prim()); } return v; };
  if (!t.length) throw new Error('式が空です');
  const v = seq(); if (p < t.length) throw new Error(`「${t[p]}」の位置を見直してください`); return v;
}
function qVals(S, u, e) { const v = {}; Q.conds.forEach((c, j) => { v[LET[j]] = evalCond(S, u, e, c); }); return v; }
function qCombine(vals) {
  const v = Object.values(vals);
  if (Q.mode === 'and') return v.every(Boolean);
  if (Q.mode === 'or') return v.some(Boolean);
  if (Q.mode === 'xor') return v.filter(Boolean).length === 1;
  if (Q.mode === 'nand') return !v.every(Boolean);
  return evalExpr(Q.expr || [], vals);
}
function condText(c) {
  const an = id => { const a = attrById(id); return a ? a.name : '（消した属性）'; };
  if (c.type === 'count') return `直近${c.n}日で「${an(c.attr)}」が${COUNT_OPS[c.op]}`;
  if (c.type === 'exist') return `過去${c.n}日の間に${METRICS[c.metric][0]}が${nf.format(c.v)}${METRICS[c.metric][1]}${CMPS[c.cmp]}の日が${c.ex === 'no' ? 'ない' : 'ある'}`;
  if (c.type === 'sum') return `直近${c.n}日の${METRICS[c.metric][0]}${c.agg === 'avg' ? '平均' : '合計'}が${nf.format(c.v)}${METRICS[c.metric][1]}${CMPS[c.cmp]}`;
  return `「${an(c.attr)}」が直近から${c.k}日以上連続`;
}
/* 判定の対象: 全台なら判定日の前10日に動いた台、機種なら判定日（なければ直前）にその機種だった台 */
function scopeUnits(S, e, mi) {
  const out = [];
  for (let u = 0; u < S.U; u++) {
    if (mi >= 0) { if (modelNear(S, u, e) === mi) out.push(u); continue; }
    if (e < N && S.d[u][e] != null) { out.push(u); continue; }
    for (let i = e - 1; i >= Math.max(0, e - 10); i--) if (S.d[u][i] != null) { out.push(u); break; }
  }
  return out;
}
function backtest(S, e, span, mi) {
  const from = Math.max(1, e - span);
  let n = 0, sd = 0, hit = 0, an = 0, asd = 0, ah = 0, dw = 0;
  for (let t = from; t < Math.min(e, N); t++) {
    let any = false;
    for (let u = 0; u < S.U; u++) {
      const out = S.d[u][t]; if (out == null) continue;
      if (mi >= 0 && S.mm[u][t] !== mi) continue;
      an++; asd += out; if (out > HIT) ah++;
      let ok = false; try { ok = qCombine(qVals(S, u, t)); } catch (er) { return null; }
      if (ok) { n++; sd += out; if (out > HIT) hit++; any = true; }
    }
    if (any) dw++;
  }
  return { from, to: Math.min(e, N) - 1, n, dw, avg: n ? sd / n : 0, aavg: an ? asd / an : 0, rate: n ? hit / n : 0, arate: an ? ah / an : 0 };
}
function selectEl(opts, v, onChange, label) {
  const s = h('select', 'qsel'); s.setAttribute('aria-label', label);
  opts.forEach(([k, t]) => { const o = h('option', '', t); o.value = k; s.appendChild(o); });
  s.value = v; s.addEventListener('change', () => onChange(s.value)); return s;
}
function stepper(text, dec, inc, label) {
  const w = h('span', 'step'), a = btn('', '−'), b = btn('', '+');
  a.setAttribute('aria-label', label + 'を減らす'); b.setAttribute('aria-label', label + 'を増やす');
  a.addEventListener('click', dec); b.addEventListener('click', inc); w.append(a, h('b', '', text), b); return w;
}
function qChange(fn) { fn(); delete Q.name; saveQ(); render(); }
function viewSearch(S) {
  const w = h('div', 'wrap'), e = st.qe === 'next' ? N : st.t;
  let mi = -1;
  if (st.qscope === 'model') { mi = pickModel(S, Math.min(e, N - 1)); }
  const hd = h('div', 'vhead'), bs = h('div', 'wchips'); bs.append(storeBtn(S));
  hd.append(bs, h('h2', 'title', '条件で探す'), h('p', 'lede', `${S.name}の台を、判定する日より前のデータだけで絞り込みます。過去の日を選ぶと、その日の結果で答え合わせができます。`));
  w.append(hd);
  const cols = h('div', 'cols'), left = h('div', 'left'), right = h('div', 'left');
  // 範囲と判定日
  const sc = h('div', 'card'); sc.append(h('h3', '', '探す範囲'));
  sc.append(h('span', 'label', '判定する日'), seg([['sel', `選んだ日 ${mdw(st.t)}`], ['next', `最新の翌日 ${nextLabel(true)}`]], st.qe, v => { st.qe = v; render(); }, '判定する日'));
  sc.append(h('span', 'label', '対象の台'));
  const sw = h('div', 'wchips');
  const ba = btn('chip', '全台'); ba.setAttribute('aria-pressed', st.qscope === 'all' ? 'true' : 'false'); ba.addEventListener('click', () => { st.qscope = 'all'; LS.set('hp-qscope', 'all'); render(); });
  const bm = btn('chip', mi >= 0 ? S.models[mi] : '機種を選ぶ'); bm.setAttribute('aria-pressed', st.qscope === 'model' ? 'true' : 'false'); bm.insertAdjacentHTML('beforeend', ICON_DOWN); bm.querySelector('svg').setAttribute('style', 'width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2');
  bm.addEventListener('click', () => { st.qscope = 'model'; LS.set('hp-qscope', 'model'); openModelPickQ(S, Math.min(e, N - 1)); });
  sw.append(ba, bm); sc.append(sw); left.append(sc);
  // ひな形・保存した条件
  const pr = h('div', 'card'); pr.append(h('h3', '', '条件'));
  if (QSAVED.length) {
    pr.append(h('span', 'label', '保存した条件'));
    const sw2 = h('div', 'wchips');
    QSAVED.forEach((q, i) => {
      const b = btn('chip', q.name); b.setAttribute('aria-pressed', Q.name === q.name ? 'true' : 'false'); b.addEventListener('click', () => { Q = clone(q); saveQ(); render(); });
      const x = btn('chip', '×'); x.setAttribute('aria-label', `「${q.name}」を消す`); x.addEventListener('click', () => { QSAVED.splice(i, 1); LS.set('hp-qsaved', JSON.stringify(QSAVED)); render(); });
      sw2.append(b, x);
    });
    pr.append(sw2);
  }
  pr.append(h('span', 'label', 'ひな形'), chips(TEMPLATES.map(t => [t.name, t.name]), Q.name, nm => { const t = TEMPLATES.find(x => x.name === nm); Q = Object.assign(clone(t), { expr: ['A', 'AND', 'B'] }); saveQ(); render(); }, 'ひな形'));
  // 条件 A〜D
  const scope = scopeUnits(S, e, mi);
  Q.conds.forEach((c, i) => {
    const card = h('div', 'qc'), hdc = h('div', 'qc-head'), bd = h('span', 'qbadge', LET[i]); bd.style.background = LCOL[i];
    const alone = scope.filter(u => evalCond(S, u, e, c)).length;
    hdc.append(bd, h('span', 't', condText(c)), h('span', 'n', `単独 ${alone}台`));
    if (Q.conds.length > 1) { const x = btn('qx'); x.innerHTML = ICON_X; x.setAttribute('aria-label', `条件${LET[i]}を消す`); x.addEventListener('click', () => qChange(() => { Q.conds.splice(i, 1); Q.expr = []; })); hdc.append(x); }
    card.append(hdc);
    card.append(chips([['count', '属性の回数'], ['exist', 'その日がある・ない'], ['sum', '合計・平均'], ['streak', '連続']], c.type, t => qChange(() => {
      const n = c.n || 3;
      Q.conds[i] = t === 'count' ? { type: t, n, attr: attrById(c.attr) ? c.attr : ATTRS[0].id, op: 'ge1' }
        : t === 'exist' ? { type: t, n: Math.max(n, 5), metric: 'd', cmp: 'gt', v: 7000, ex: 'yes' }
        : t === 'sum' ? { type: t, n, metric: 'd', agg: 'sum', cmp: 'lt', v: 0 }
        : { type: t, attr: attrById(c.attr) ? c.attr : (attrById('minus') ? 'minus' : ATTRS[0].id), k: 2 };
    }), '条件の種類'));
    const ln = h('div', 'qline'), set = p => qChange(() => Object.assign(Q.conds[i], p));
    const nStep = () => stepper(`${c.n}日`, () => set({ n: Math.max(1, c.n - 1) }), () => set({ n: Math.min(60, c.n + 1) }), '日数');
    const vStep = big => stepper(nf.format(c.v), () => set({ v: +c.v - big }), () => set({ v: +c.v + big }), '値');
    const big = c.type === 'exist' ? 1000 : 500;
    const defV = m => c.type === 'exist' ? (m === 'g' ? 8000 : m === 'rel' ? 3000 : 7000) : (m === 'g' ? 5000 : 0);
    const attrOpts = ATTRS.map(a => [a.id, a.name]), metOpts = Object.entries(METRICS).map(([k, v]) => [k, v[0]]);
    if (c.type === 'count') ln.append('直近', nStep(), 'で', selectEl(attrOpts, c.attr, v => set({ attr: v }), '属性'), 'が', selectEl(Object.entries(COUNT_OPS), c.op, v => set({ op: v }), '回数'));
    if (c.type === 'exist') ln.append('過去', nStep(), 'の間に', selectEl(metOpts, c.metric, v => set({ metric: v, v: defV(v) }), '指標'), 'が', vStep(big), selectEl(Object.entries(CMPS), c.cmp, v => set({ cmp: v }), '比べ方'), 'の日が', selectEl([['yes', 'ある'], ['no', 'ない']], c.ex, v => set({ ex: v }), 'ある・ない'));
    if (c.type === 'sum') ln.append('直近', nStep(), 'の', selectEl(metOpts, c.metric, v => set({ metric: v, v: defV(v) }), '指標'), selectEl([['sum', '合計'], ['avg', '平均']], c.agg, v => set({ agg: v }), '集計'), 'が', vStep(big), selectEl(Object.entries(CMPS), c.cmp, v => set({ cmp: v }), '比べ方'));
    if (c.type === 'streak') ln.append(selectEl(attrOpts, c.attr, v => set({ attr: v }), '属性'), 'が直近から', stepper(`${c.k}日`, () => set({ k: Math.max(1, c.k - 1) }), () => set({ k: Math.min(30, c.k + 1) }), '日数'), '以上連続');
    card.append(ln);
    if (c.type === 'exist') { const vs = c.metric === 'g' ? [8000, 9000, 10000] : [5000, 7000, 10000]; card.append(chips(vs.map(v => [String(v), `${nf.format(v)}${METRICS[c.metric][1]}超え`]), '', v => set({ v: +v, cmp: 'gt' }), 'よく使う値', true)); }
    if (c.type === 'count' || c.type === 'streak') { const l = btn('chip', '属性を作る・編集 ›'); l.style.justifySelf = 'start'; l.addEventListener('click', openAttrs); card.append(l); }
    pr.append(card);
  });
  if (Q.conds.length < 4) { const a = btn('qadd', `＋ 条件を追加（${LET[Q.conds.length]}）`); a.addEventListener('click', () => qChange(() => Q.conds.push({ type: 'exist', n: 10, metric: 'd', cmp: 'gt', v: 7000, ex: 'yes' }))); pr.append(a); }
  // 組み合わせ方
  pr.append(h('span', 'label', '条件の組み合わせ方'));
  const ms = h('div', 'qmodes'), letters = LET.slice(0, Q.conds.length).split('');
  QMODES.forEach(([id, l, sub]) => {
    const b = btn(id === 'expr' ? 'wide' : ''); b.setAttribute('aria-pressed', Q.mode === id ? 'true' : 'false'); b.append(l, h('small', '', sub));
    b.addEventListener('click', () => qChange(() => { Q.mode = id; if (id === 'expr' && !(Q.expr || []).length) Q.expr = letters.reduce((a, x, j) => j ? a.concat(['AND', x]) : [x], []); }));
    ms.append(b);
  });
  pr.append(ms);
  if (Q.mode === 'expr') {
    Q.expr = Q.expr || [];
    pr.append(h('div', 'qexpr', Q.expr.join(' ') || '下のボタンで式を組み立てます'));
    const ks = h('div', 'qkeys');
    const key = (l, fn, aria, bg) => { const b = btn('', l); b.setAttribute('aria-label', aria || l); if (bg) { b.style.background = bg; b.style.color = '#fff'; b.style.borderColor = 'transparent'; } b.addEventListener('click', () => qChange(fn)); return b; };
    letters.forEach((x, j) => ks.append(key(x, () => Q.expr.push(x), x, LCOL[j])));
    ['AND', 'OR', 'XOR', 'NAND', 'NOT', '(', ')'].forEach(x => ks.append(key(x, () => Q.expr.push(x))));
    ks.append(key('⌫', () => Q.expr.pop(), '1つ消す'));
    const clr = key('クリア', () => { Q.expr = []; }, '式を消す'); clr.style.gridColumn = 'span 2'; ks.append(clr);
    pr.append(ks, h('p', 'note', '左から順に計算します。先に計算したいところはカッコで囲んでください。NOT は直後の1つだけを反対にします。'));
  }
  const L2 = letters.join('・');
  const head = Q.mode === 'and' ? `${L2} をすべて満たす台` : Q.mode === 'or' ? `${L2} のどれかを満たす台` : Q.mode === 'xor' ? `${L2} のうち1つだけ満たす台` : Q.mode === 'nand' ? `${L2} を全部は満たさない台` : `式 ${(Q.expr || []).join(' ') || '（未入力）'} を満たす台`;
  const sm = h('div', 'qsum'); sm.append(h('b', '', head), Q.conds.map((c, j) => `${LET[j]}: ${condText(c)}`).join('\n')); pr.append(sm);
  // 保存
  const nm = h('input', 'tin'); nm.type = 'text'; nm.maxLength = 30; nm.placeholder = '名前（例: 凹み×回ってる）'; nm.value = Q.name || ''; nm.id = 'qName'; nm.setAttribute('aria-label', '条件の名前');
  const sb = btn('btn fill', 'この条件を保存');
  sb.addEventListener('click', () => { const name = nm.value.trim() || `条件${QSAVED.length + 1}`; Q.name = name; const k = QSAVED.findIndex(x => x.name === name), cp = clone(Q); if (k >= 0) QSAVED[k] = cp; else QSAVED.push(cp); LS.set('hp-qsaved', JSON.stringify(QSAVED)); saveQ(); render(); });
  const qb = h('div', 'qbtns'); qb.append(sb); pr.append(nm, qb);
  left.append(pr);
  // 結果
  const hits = []; let err = '';
  scope.forEach(u => { try { if (qCombine(qVals(S, u, e))) hits.push(u); } catch (er) { err = er.message; } });
  const rc = h('div', 'card'), qh = h('div', 'qhead');
  qh.append(h('h3', '', `${mdw(e)}に当てはまる台`), h('span', 'big', err ? '—' : `${hits.length}台`)); rc.append(qh);
  rc.append(h('span', 'label', `${mi >= 0 ? S.models[mi] : '全台'}（${scope.length}台）から`));
  if (err) rc.append(h('p', 'qerr', '式を見直してください: ' + err));
  if (!err && e < N) {
    let hs = 0, hn = 0, hh = 0, as = 0, an = 0, ah = 0;
    scope.forEach(u => { const v = S.d[u][e]; if (v == null) return; as += v; an++; if (v > HIT) ah++; });
    hits.forEach(u => { const v = S.d[u][e]; if (v == null) return; hs += v; hn++; if (v > HIT) hh++; });
    const g = h('div', 'qbt');
    const cell = (l, v, cls, sub) => { const d = h('div'); d.append(h('span', '', l), h('b', cls, v), h('span', '', sub)); g.append(d); };
    cell('当日の平均差枚', hn ? sgn(hs / hn) : '—', hn ? tone(hs / hn) : '', `対象全体 ${an ? sgn(as / an) : '—'}`);
    cell(`+${nf.format(HIT)}枚超えの率`, hn ? Math.round(hh / hn * 100) + '%' : '—', '', `対象全体 ${an ? Math.round(ah / an * 100) + '%' : '—'}`);
    rc.append(h('span', 'label', `答え合わせ（${mdw(e)}の実際の結果）`), g);
  }
  if (hits.length) {
    const ls = h('div', 'list');
    hits.slice(0, st.mlimit * 3).forEach(u => {
      const v = qVals(S, u, e), r = btn('qrow'), mm = modelNear(S, u, e);
      const mid = h('div'); mid.append(h('div', 'm', mm >= 0 ? S.models[mm] : ''));
      const bd = h('div', 'bd'); letters.forEach((x, j) => { const s = h('span', v[x] ? 'ok' : '', `${x} ${v[x] ? '✓' : '✕'}`); if (v[x]) s.style.background = LCOL[j]; bd.append(s); }); mid.append(bd);
      const side = h('div', 'sd'); const pv = e - 1 >= 0 ? S.d[u][e - 1] : null;
      if (e < N) { side.append('当日 '); side.append(h('b', tone(S.d[u][e]), sgn(S.d[u][e]))); side.append(h('br')); }
      side.append(`前日 ${sgn(pv)}`);
      r.append(h('span', 'u', S.units[u]), mid, side);
      r.addEventListener('click', () => openUnit(S, u, Math.min(e, N - 1)));
      ls.append(r);
    });
    rc.append(ls);
    if (hits.length > st.mlimit * 3) { const mb = btn('more', `残り${hits.length - st.mlimit * 3}台を表示`); mb.addEventListener('click', () => { st.mlimit = 1e9; render(); }); rc.append(mb); }
  } else if (!err) rc.append(h('div', 'empty', '当てはまる台はありません'));
  right.append(rc);
  // 過去の成績
  const bk = h('div', 'card'), bkh = h('div', 'cardhead'); bkh.append(h('h3', '', 'この条件の過去の成績'));
  bk.append(bkh, chips([['14', '14日'], ['30', '30日'], ['60', '60日']], String(st.span), v => { st.span = +v; LS.set('hp-span', v); render(); }, '期間'));
  const bt = err ? null : backtest(S, e, st.span, mi);
  if (bt && bt.to >= bt.from) {
    bk.append(h('span', 'label', `${md(bt.from)}〜${md(bt.to)}。毎日この条件で選んでいたら（その日より前のデータだけで判定）`));
    const g = h('div', 'qbt');
    const cell = (l, v, good, sub) => { const d = h('div'); d.append(h('span', '', l), h('b', good ? 'pos' : '', v), h('span', '', sub)); g.append(d); };
    cell('当日の平均差枚', bt.n ? sgn(bt.avg) : '—', bt.n && bt.avg > bt.aavg, `対象全体 ${sgn(bt.aavg)}`);
    cell(`+${nf.format(HIT)}枚超えの率`, bt.n ? (bt.rate * 100).toFixed(1) + '%' : '—', bt.n && bt.rate > bt.arate, `対象全体 ${(bt.arate * 100).toFixed(1)}%`);
    bk.append(g, h('p', 'note', bt.n ? `当てはまったのは延べ${nf.format(bt.n)}台（${bt.to - bt.from + 1}日中${bt.dw}日）。対象全体より1台あたり ${sgn(bt.avg - bt.aavg)}枚。` : 'この期間に当てはまる台はありませんでした。'));
  } else bk.append(h('p', 'note', err ? '式が完成すると、過去の成績を出します。' : 'この日より前のデータが足りません。'));
  right.append(bk);
  cols.append(left, right); w.append(cols);
  return w;
}
function openModelPickQ(S, t) { openModelPick(S, t); }
function openAttrs() {
  openSheet(si => {
    si.append(sheetHead('属性', '1台1日ごとに付く印。条件の「属性の回数」「連続」で使います（全店共通）'));
    const list = h('div', 'left');
    const redraw = () => {
      list.textContent = '';
      ATTRS.forEach((a, i) => {
        const r = h('div', 'attr'), sw = btn('sw'); sw.style.background = a.color; sw.setAttribute('aria-label', '色を変える');
        sw.addEventListener('click', () => { a.color = SWATCH[(SWATCH.indexOf(a.color) + 1) % SWATCH.length]; saveAttrs(); redraw(); });
        const nm = h('input', 'tin'); nm.value = a.name; nm.maxLength = 20; nm.id = 'attr-' + a.id; nm.setAttribute('aria-label', '属性の名前'); nm.addEventListener('change', () => { a.name = nm.value.trim() || a.name; saveAttrs(); });
        const x = btn('qx'); x.innerHTML = ICON_X; x.setAttribute('aria-label', `「${a.name}」を消す`); x.disabled = ATTRS.length <= 1;
        x.addEventListener('click', () => { ATTRS.splice(i, 1); saveAttrs(); redraw(); });
        const ln = h('div', 'qline');
        const vi = h('input', 'qsel'); vi.type = 'number'; vi.inputMode = 'numeric'; vi.value = a.v; vi.style.width = '7.5em'; vi.setAttribute('aria-label', '値'); vi.addEventListener('change', () => { a.v = +vi.value || 0; saveAttrs(); });
        ln.append(selectEl(Object.entries(METRICS).map(([k, v]) => [k, v[0]]), a.metric, v => { a.metric = v; saveAttrs(); }, '指標'), 'が', vi, selectEl(Object.entries(CMPS), a.cmp, v => { a.cmp = v; saveAttrs(); }, '比べ方'));
        r.append(sw, nm, x, ln); list.append(r);
      });
    };
    redraw();
    const bs = h('div', 'qbtns'), add = btn('btn fill', '＋ 属性を追加'), rs = btn('btn', '最初の8つに戻す'), dn = btn('btn', '閉じて反映');
    add.addEventListener('click', () => { ATTRS.push({ id: 'a' + Date.now().toString(36), name: '新しい属性', metric: 'd', cmp: 'gt', v: 1000, color: SWATCH[ATTRS.length % SWATCH.length] }); saveAttrs(); redraw(); });
    rs.addEventListener('click', () => { ATTRS = clone(DEF_ATTRS); saveAttrs(); redraw(); });
    dn.addEventListener('click', () => { closeSheet(); render(); });
    bs.append(add, rs, dn); si.append(list, bs);
  });
}
sheet.addEventListener('close', () => { if (st.view === 'search') render(); });

/* ---------- 起動 ---------- */
document.querySelectorAll('#nav button').forEach(b => b.addEventListener('click', () => go(b.dataset.v)));
$('dPrev').addEventListener('click', () => setDay(st.t - 1));
$('dNext').addEventListener('click', () => setDay(st.t + 1));
$('dIn').addEventListener('click', e => { try { e.target.showPicker(); } catch (x) {} });
$('dIn').addEventListener('change', () => { const v = $('dIn').value; if (!v) return; let i = DAYS.indexOf(v); if (i < 0) { i = DAYS.findIndex(d => d > v); i = i < 0 ? N - 1 : Math.max(0, i - 1); } setDay(i); });
window.addEventListener('hashchange', () => { fromHash(); render(); });
document.addEventListener('keydown', e => { if (sheet.open || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return; if (e.key === 'ArrowLeft') setDay(st.t - 1); if (e.key === 'ArrowRight') setDay(st.t + 1); });
const sumP = fetch('data/ai/summary.json').then(r => r.ok ? r.json() : null).catch(() => null);
fetch('data/index.json').then(r => { if (!r.ok) throw new Error('index ' + r.status); return r.json(); }).then(async ix => {
  SUM = await sumP;
  DAYS = ix.days; N = DAYS.length; STORES = ix.stores; st.t = N - 1;
  if (!STORES.some(s => s.id === st.sid)) st.sid = STORES[0].id;
  fromHash(); render();
}).catch(e => { $('view').replaceChildren(h('div', 'empty', 'データを読み込めませんでした: ' + e.message)); });
}
