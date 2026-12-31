/* Số bán theo ngày của SUNDAY (không dùng DOM, có test). Nguồn: sales.months[tháng].days từ file chi tiết hóa đơn.
   Dòng: [mã, SL, doanh thu, SL off, DT off, SL ký gửi, DT ký gửi, SL online, DT online], file có Tiền KM thì thêm [KM, KM off, KM ký gửi, KM online]. cm: mặt nạ kênh, 7 = tất cả.
   km = null nghĩa là tháng đó nhập trước khi web đọc Tiền KM */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});

  const DAY = 86400000;
  const shift = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
  const localDate = (at) => {
    const d = new Date(at);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  /* trước 01/2026 số trong file đã gồm VAT 8%: quy về chưa VAT như calc.js */
  /* công tắc Gồm VAT (common/vat.js) nhân thêm 1,08 */
  const money = (m) => {
    const div = m < '2026-01' ? 1.08 : 1, k = SD.vat ? SD.vat.k() : 1;
    return div === 1 && k === 1 ? null : (v) => (v / div) * k;
  };
  const net = (m, rows) => {
    const f = money(m);
    return f ? rows.map((r) => r.map((v, i) => (i && (i >= 9 || i % 2 === 0) ? f(v) : v))) : rows;
  };

  const netHours = (m, h) => {
    const f = h && money(m);
    return f ? Object.fromEntries(Object.entries(h).map(([k, a]) => [k, a.map((v, i) => (i % 2 ? f(v) : v))])) : h || null;
  };

  /* giờ bán của một ngày theo kênh: { giờ: [hóa đơn, doanh thu] }, file cũ không có giờ thì null */
  function hours(day, cm) {
    if (!day.h) return null;
    const out = {};
    for (const [hh, a] of Object.entries(day.h)) {
      const t = [0, 0];
      for (let i = 0; i < 3; i++) if (cm & (1 << i)) { t[0] += a[i * 2]; t[1] += a[i * 2 + 1]; }
      if (t[0] || t[1]) out[hh] = t;
    }
    return out;
  }

  /* mọi ngày của các tháng có số theo ngày, ngày không bán để trống. partial: xuất file khi chưa hết ngày đó */
  function list(sales) {
    const out = [];
    for (const m of Object.keys(sales.months).sort()) {
      const mo = sales.months[m];
      if (!mo.days) continue;
      const last = [mo.cover.to, ...Object.keys(mo.days)].sort().pop();
      const imported = mo.at ? localDate(mo.at) : '9999';
      for (let d = mo.from || m + '-01'; d <= last; d = shift(d, 1)) { // mo.from: tháng đã cắt theo khoảng ngày
        const e = mo.days[d];
        out.push({ d, m, n: e ? e.n : [0, 0, 0], rows: e ? net(m, e.rows) : [], h: e ? netHours(m, e.h) : null, partial: d >= imported });
      }
    }
    return out;
  }

  const pick = (row, cm) => {
    if (cm === 7) return [row[1], row[2]];
    let q = 0, r = 0;
    for (let i = 0; i < 3; i++) if (cm & (1 << i)) { q += row[3 + i * 2]; r += row[4 + i * 2]; }
    return [q, r];
  };

  const pickKm = (row, cm) => {
    if (row.length < 13) return null;
    if (cm === 7) return row[9];
    let km = 0;
    for (let i = 0; i < 3; i++) if (cm & (1 << i)) km += row[10 + i];
    return km;
  };

  /* keep(mã): lọc theo nhóm hàng. Lọc nhóm thì không đếm được hóa đơn (file cộng hóa đơn theo ngày, không theo nhóm) */
  function sum(day, cm, keep) {
    const bySku = new Map();
    let q = 0, r = 0;
    for (const row of day.rows) {
      if (keep && !keep(row[0])) continue;
      const [rq, rr] = pick(row, cm);
      if (!rq && !rr) continue;
      q += rq;
      r += rr;
      bySku.set(row[0], { q: rq, r: rr, km: pickKm(row, cm) });
    }
    const n = keep ? null : day.n.reduce((a, x, i) => a + (cm & (1 << i) ? x : 0), 0);
    return { d: day.d, q, r, n, bySku };
  }

  /* trung bình của nhiều ngày; không có ngày nào thì null */
  function mean(sums) {
    if (!sums.length) return null;
    const k = sums.length;
    const bySku = new Map();
    for (const s of sums) for (const [sku, v] of s.bySku) {
      const t = bySku.get(sku) || { q: 0, r: 0 };
      bySku.set(sku, { q: t.q + v.q / k, r: t.r + v.r / k });
    }
    const avg = (key) => sums.reduce((a, s) => a + s[key], 0) / k;
    return { days: k, q: avg('q'), r: avg('r'), n: sums[0].n === null ? null : avg('n'), bySku };
  }

  /* vì sao chưa có số theo ngày: lần nhập doanh thu gần nhất dùng file nào. null nếu chưa nhập lần nào */
  function lastImport(sales) {
    const e = (sales.log || []).find((x) => x.type === 'sales');
    return e ? { at: e.at, file: e.file, daily: !!(sales.months[e.month] && sales.months[e.month].days) } : null;
  }

  const BASES = [['week', 'Cùng thứ tuần trước'], ['prev', 'Hôm trước'], ['avg7', 'TB 7 ngày trước'], ['year', 'Cùng thứ năm trước'], ['date', 'Cùng kỳ năm trước']];
  /* các ngày làm mốc so với ngày d; chỉ lấy ngày đã có số và đã hết ngày */
  function baseDays(days, d, mode) {
    const by = new Map(days.map((x) => [x.d, x]));
    if (mode === 'date') { // đúng ngày tháng đó của năm trước; 29/2 không có ngày tương ứng
      const same = by.get((Number(d.slice(0, 4)) - 1) + d.slice(4));
      return same && !same.partial ? [same] : [];
    }
    const offsets = mode === 'prev' ? [1] : mode === 'week' ? [7] : mode === 'year' ? [364] : [1, 2, 3, 4, 5, 6, 7];
    return offsets.map((n) => by.get(shift(d, -n))).filter((x) => x && !x.partial);
  }

  /* doanh thu trung bình theo thứ (0 = Chủ nhật), chỉ tính ngày đã hết */
  function byWeekday(days, cm, keep) {
    const acc = Array.from({ length: 7 }, () => ({ r: 0, days: 0 }));
    for (const day of days) {
      if (day.partial) continue;
      const a = acc[new Date(day.d + 'T00:00:00Z').getUTCDay()];
      a.r += sum(day, cm, keep).r;
      a.days++;
    }
    return acc.map((a) => ({ avg: a.days ? a.r / a.days : 0, days: a.days }));
  }

  SD.dayModel = { BASES, lastImport, hours, list, sum, mean, baseDays, byWeekday, shift };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.dayModel;
})(typeof window !== 'undefined' ? window : globalThis);
