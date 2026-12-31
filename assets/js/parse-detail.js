/* File "Chi tiết doanh thu theo hóa đơn và mặt hàng": mỗi dòng một món của một hóa đơn.
   Trả cùng dạng với file theo mặt hàng (số cả tháng), thêm days: số từng ngày, và bills: từng hóa đơn (lưu riêng, xem sunday/bills.js).
   Chỉ đọc các cột cần cộng: tên, số điện thoại và ghi chú của khách không được lấy vào. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const P = SD.parse || require('./parse.js');

  const COLS = { day: 'ngay', inv: 'so hd', sku: 'ma sku', name: 'ten hang hoa', group: 'nhom hang hoa', unit: 'don vi tinh', hour: 'gio', q: 'so luong', rev: 'doanh thu', store: 'ma cua hang', km: 'tien km', price: 'don gia', tax: 'tien thue', by: 'thu ngan' };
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

    const months = {}; // tháng -> { ngày -> số }
    let fileRev = null;
    for (const r of rows.slice(hdr + 1)) {
      const d = toISO(r[col.day]);
      if (!d) { if (num(r[col.rev])) fileRev = num(r[col.rev]); continue; } // dòng tổng cuối file
      const days = (months[d.slice(0, 7)] = months[d.slice(0, 7)] || {});
      (days[d] = days[d] || []).push(r);
    }
    const keys = Object.keys(months).sort();
    if (!keys.length) throw new Error('File chi tiết không có dòng bán nào.');
    const products = {};
    const items = keys.map((month) => oneMonth(month, months[month], { col, period, products, fileName, today: opts.today, last: month === keys[keys.length - 1] }));
    const sumRev = items.reduce((s, x) => s + x.totals.r, 0);
    const off = fileRev !== null && Math.abs(fileRev - sumRev) > 5 ? [`Tổng doanh thu cộng lại (${sumRev}) lệch dòng tổng của file (${fileRev}).`] : [];
    if (items.length === 1) { items[0].warnings.push(...off); return items[0]; }
    return { kind: 'sales-multi', fileName, items, warnings: off };
  }

  /* bán ở kênh này, trả ở kênh kia thì tổng bằng 0 nhưng từng kênh khác 0: vẫn giữ dòng */
  const sold = (r) => r.slice(1, 9).some((v) => v !== 0);

  /* giờ bán: ô số sê-ri của Excel (phần lẻ là giờ) hoặc chuỗi "hh:mm"; không đọc được thì null */
  function hourOf(v) {
    if (typeof v === 'number') return v % 1 ? Math.floor((v % 1) * 24 + 1e-6) : null;
    const m = /(\d{1,2}):\d{2}/.exec(txt(v));
    return m && +m[1] < 24 ? +m[1] : null;
  }

  /* giờ in trên phiếu: 'hh:mm', không đọc được thì để trống */
  function timeOf(v) {
    if (typeof v === 'number') { const t = Math.floor((v % 1) * 1440 + 1e-6); return v % 1 ? String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0') : ''; }
    const m = /(\d{1,2}):(\d{2})/.exec(txt(v));
    return m ? m[1].padStart(2, '0') + ':' + m[2] : '';
  }

  /* số của một tháng: cộng từng ngày trước, làm tròn, rồi cộng tháng, để tổng tháng đúng bằng tổng các ngày */
  function oneMonth(month, dayLines, { col, period, products, fileName, today, last }) {
    const [y, m] = month.split('-').map(Number);
    const first = month + '-01';
    const end = P.iso(y, m, P.daysInMonth(y, m));
    const span = { from: period && period.from > first ? period.from : first, to: period && period.to < end ? period.to : end };
    const unknown = new Map(); // kho lạ -> số dòng
    const total = new Map();
    const outDays = {};
    const outBills = {};
    const list = Object.keys(dayLines).sort();
    for (const d of list) {
      const bySku = new Map();
      const bills = P.CHANNELS.map(() => new Set());
      const hours = {}; // giờ -> doanh thu và số hóa đơn từng kênh
      const byNo = new Map(); // số hóa đơn -> [số, giờ, kênh, thu ngân, các dòng [mã, SL, đơn giá, KM, doanh thu, thuế]]
      for (const r of dayLines[d]) {
        const name = txt(r[col.name]);
        const sku = txt(r[col.sku]) || 'FEE:' + name;
        const store = txt(r[col.store]);
        const ch = P.CHANNELS.findIndex((c) => c.key.toLowerCase() === P.norm(store));
        let row = bySku.get(sku);
        /* file có cột Tiền KM thì dòng thêm 4 số ở cuối: khuyến mãi tất cả, off, ký gửi, online */
        if (!row) bySku.set(sku, (row = [sku, 0, 0, 0, 0, 0, 0, 0, 0, ...(col.km >= 0 ? [0, 0, 0, 0] : [])]));
        const q = num(r[col.q]), rev = num(r[col.rev]);
        row[1] += q;
        row[2] += rev;
        const km = col.km >= 0 ? num(r[col.km]) : 0;
        if (col.km >= 0) row[9] += km;
        if (ch >= 0) {
          row[3 + ch * 2] += q;
          row[4 + ch * 2] += rev;
          if (col.km >= 0) row[10 + ch] += km;
          bills[ch].add(txt(r[col.inv]));
          const hh = col.hour >= 0 ? hourOf(r[col.hour]) : null;
          if (hh !== null) {
            const t = (hours[String(hh).padStart(2, '0')] = hours[String(hh).padStart(2, '0')] || P.CHANNELS.map(() => ({ bills: new Set(), r: 0 })));
            t[ch].bills.add(txt(r[col.inv]));
            t[ch].r += rev;
          }
        } else unknown.set(store, (unknown.get(store) || 0) + 1);
        const no = txt(r[col.inv]);
        let bill = byNo.get(no);
        if (!bill) byNo.set(no, (bill = [no, col.hour >= 0 ? timeOf(r[col.hour]) : '', ch, col.by >= 0 ? txt(r[col.by]) : '', []]));
        const money = (k) => (col[k] >= 0 ? Math.round(num(r[col[k]])) : 0);
        bill[4].push([sku, q, money('price'), Math.round(km), Math.round(rev), money('tax')]);
        products[sku] = [name, txt(r[col.group]) || 'Nhóm khác', txt(r[col.unit]), P.parentOf(sku)];
      }
      const dayRows = [...bySku.values()].map((r) => r.map((v, i) => (i === 2 || (i > 2 && i % 2 === 0) || i >= 9 ? Math.round(v) : v)));
      outDays[d] = { n: bills.map((s) => s.size), rows: dayRows.filter(sold) };
      outBills[d] = [...byNo.values()];
      /* h: { 'giờ': [hóa đơn off, DT off, hóa đơn ký gửi, DT ký gửi, hóa đơn online, DT online] } */
      if (Object.keys(hours).length) outDays[d].h = Object.fromEntries(Object.entries(hours).map(([hh, t]) => [hh, t.flatMap((x) => [x.bills.size, Math.round(x.r)])]));
      for (const r of dayRows) {
        const t = total.get(r[0]);
        if (!t) total.set(r[0], [...r]);
        else for (let i = 1; i < t.length; i++) t[i] += r[i];
      }
    }
    const out = [...total.values()].filter(sold);

    /* tháng có tháng sau trong file thì chắc chắn đã đủ, tính đến cuối khoảng. Tháng cuối file không biết xuất lúc nào
       nên đến ngày bán cuối; hôm nay chưa hết ngày nên lùi về hôm qua, số của hôm nay vẫn giữ */
    let to = list[list.length - 1];
    let toSource = 'ngày bán cuối trong file';
    if (!last) { to = span.to; toSource = 'file'; }
    else if (today && to >= today && dayBefore(today) >= span.from) { to = dayBefore(today); toSource = 'hôm qua (hôm nay chưa hết ngày)'; }

    return {
      kind: 'sales', fileName, month, period: span, daysInMonth: P.daysInMonth(y, m),
      cover: { from: span.from, to }, toSource, rows: out, days: outDays, bills: outBills, products,
      totals: { q: out.reduce((s, r) => s + r[1], 0), r: out.reduce((s, r) => s + r[2], 0) },
      warnings: [...unknown].map(([s, n]) => `Mã cửa hàng lạ "${s}" (${n} dòng): chưa tính vào kênh nào, vẫn nằm trong Tổng.`),
      channelsFound: P.CHANNELS.filter((_, i) => out.some((r) => r[3 + i * 2])).map((c) => c.id),
    };
  }

  P.parseDetailSheet = parseDetailSheet;
  if (typeof module !== 'undefined' && module.exports) module.exports = parseDetailSheet;
})(typeof window !== 'undefined' ? window : globalThis);
