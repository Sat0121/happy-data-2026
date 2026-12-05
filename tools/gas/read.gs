// Happy19店の受け口（happy_sheets_receiver）に足す「読み出し」の口。
// GitHub の毎朝の更新が、店ごとのシートの続きの行を読むために使う。読むだけで、シートは変えない。
// 呼び方: POST { token, action:'read', store:'麻生', from: 行番号 }
//   → { ok:true, from, values:[[店舗, 機種, 日付, 台番号, G数, 差枚], ...] }（from 行目から最後の行まで）
function readRows_(req) {
  const store = req.store;
  if (!SHEETS[store]) return out({ ok: false, error: 'unknown store' });
  const from = Math.max(2, Math.floor(Number(req.from) || 2));
  const sh = sheetOf(store);
  const last = sh.getLastRow();
  if (last < from) return out({ ok: true, from: from, values: [] });
  const n = Math.min(last - from + 1, 60000);
  const values = sh.getRange(from, 1, n, 6).getDisplayValues();
  return out({ ok: true, from: from, values: values });
}
