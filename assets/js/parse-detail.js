/* File "Chi tiết doanh thu theo hóa đơn và mặt hàng": mỗi dòng một món của một hóa đơn.
   Trả cùng dạng với file theo mặt hàng (số cả tháng), thêm days: số từng ngày.
   Chỉ đọc các cột cần cộng: tên, số điện thoại và ghi chú của khách không được lấy vào. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const P = SD.parse || require('./parse.js');

  const COLS = { day: 'ngay', inv: 'so hd', sku: 'ma sku', name: 'ten hang hoa', group: 'nhom hang hoa', unit: 'don vi tinh', q: 'so luong', rev: 'doanh thu', store: 'ma cua hang' };
  const txt = (v) => (v === null || v === undefined ? '' : String(v).trim());
  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : Number(txt(v).replace(/[\s,]/g, '')) || 0);

  /* ô ngày: số sê-ri của Excel hoặc chuỗi dd/mm/yyyy */
  function toISO(v) {
    if (typeof v === 'number') return new Date((Math.floor(v) - 25569) * 86400000).toISOString().slice(0, 10);
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(txt(v));
    return m ? P.iso(+m[3], +m[2], +m[1]) : null;
  }
  const dayBefore = (iso) => new Date(Date.parse(iso + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);

  function parseDetailSheet(rows, fileName, opts) {
    opts = opts || {};
    const hdr = rows.findIndex((r) => r.some((c) => P.norm(c) === COLS.sku) && r.some((c) => P.norm(c) === COLS.day));
    if (hdr < 0) throw new Error('Không thấy dòng tiêu đề "Ngày … Mã SKU" của file chi tiết hóa đơn.');
    const head = rows[hdr].map(P.norm);
    const col = {};
    for (const [k, label] of Object.entries(COLS)) col[k] = head.indexOf(label);
    const missing = ['day', 'inv', 'sku', 'name', 'q', 'rev', 'store'].filter((k) => col[k] < 0);
    if (missing.length) throw new Error('File chi tiết thiếu cột: ' + missing.map((k) => COLS[k]).join(', '));

    let period = null;
    for (let i = 0; i < hdr && !period; i++) period = P.parsePeriod(rows[i][0]);

    const days = {};
    const products = {};
    const unknown = new Map(); // kho lạ -> số dòng
    let fileRev = null;
    for (const r of rows.slice(hdr + 1)) {
      const d = toISO(r[col.day]);
      if (!d) { if (num(r[col.rev])) fileRev = num(r[col.rev]); continue; } // dòng tổng cuối file
      const name = txt(r[col.name]);
      const sku = txt(r[col.sku]) || 'FEE:' + name;
      const store = txt(r[col.store]);
      const ch = P.CHANNELS.findIndex((c) => c.key.toLowerCase() === P.norm(store));
      const day = (days[d] = days[d] || { rows: new Map(), inv: [new Set(), new Set(), new Set()] });
      let row = day.rows.get(sku);
      if (!row) day.rows.set(sku, (row = [sku, 0, 0, 0, 0, 0, 0, 0, 0]));
      const q = num(r[col.q]), rev = num(r[col.rev]);
      row[1] += q;
      row[2] += rev;
      if (ch >= 0) {
        row[3 + ch * 2] += q;
        row[4 + ch * 2] += rev;
        day.inv[ch].add(txt(r[col.inv]));
      } else unknown.set(store, (unknown.get(store) || 0) + 1);
      if (!products[sku]) products[sku] = [name, txt(r[col.group]) || 'Nhóm khác', txt(r[col.unit]), P.parentOf(sku)];
    }
    const list = Object.keys(days).sort();
    if (!list.length) throw new Error('File chi tiết không có dòng bán nào.');
    const month = list[0].slice(0, 7);
    if (list[list.length - 1].slice(0, 7) !== month)
      throw new Error(`File trải nhiều tháng (${list[0]} → ${list[list.length - 1]}). Hãy xuất riêng từng tháng một.`);
    const [y, m] = month.split('-').map(Number);
    period = period || { from: month + '-01', to: P.iso(y, m, P.daysInMonth(y, m)) };

    /* làm tròn theo từng ngày rồi mới cộng tháng, để tổng tháng đúng bằng tổng các ngày */
    const total = new Map();
    const outDays = {};
    for (const d of list) {
      const dayRows = [...days[d].rows.values()].map((r) => r.map((v, i) => (i === 2 || (i > 2 && i % 2 === 0) ? Math.round(v) : v)));
      outDays[d] = { n: days[d].inv.map((s) => s.size), rows: dayRows.filter((r) => r[1] !== 0 || r[2] !== 0) };
      for (const r of dayRows) {
        const t = total.get(r[0]);
        if (!t) total.set(r[0], [...r]);
        else for (let i = 1; i < 9; i++) t[i] += r[i];
      }
    }
    const out = [...total.values()].filter((r) => r[1] !== 0 || r[2] !== 0);
    const sumRev = out.reduce((a, r) => a + r[2], 0);
    const warnings = [...unknown].map(([s, n]) => `Mã cửa hàng lạ "${s}" (${n} dòng): chưa tính vào kênh nào, vẫn nằm trong Tổng.`);
    if (fileRev !== null && Math.abs(fileRev - sumRev) > 5) warnings.push(`Tổng doanh thu cộng lại (${sumRev}) lệch dòng tổng của file (${fileRev}).`);

    /* hôm nay chưa hết ngày: số tháng tính đến hôm qua như file theo mặt hàng, số của hôm nay vẫn giữ */
    let to = list[list.length - 1];
    let toSource = 'ngày bán cuối trong file';
    if (opts.today && to >= opts.today && dayBefore(opts.today) >= period.from) { to = dayBefore(opts.today); toSource = 'hôm qua (hôm nay chưa hết ngày)'; }

    return {
      kind: 'sales', fileName, month, period, daysInMonth: P.daysInMonth(y, m),
      cover: { from: period.from, to }, toSource, rows: out, days: outDays, products,
      totals: { q: out.reduce((a, r) => a + r[1], 0), r: sumRev }, warnings,
      channelsFound: P.CHANNELS.filter((_, i) => out.some((r) => r[3 + i * 2])).map((c) => c.id),
    };
  }

  P.parseDetailSheet = parseDetailSheet;
  if (typeof module !== 'undefined' && module.exports) module.exports = parseDetailSheet;
})(typeof window !== 'undefined' ? window : globalThis);
