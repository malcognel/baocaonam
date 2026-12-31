/* Phép gộp cho popup chi tiết một con số (không dùng DOM, có test tests/drill.test.mjs) */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const S = SD.dayStats || require('./day-stats.js');

  const has = (v) => v !== null && v !== undefined;
  const sum = (list, get) => list.reduce((a, x) => a + (get(x) || 0), 0);
  const change = (v, base) => (has(v) && has(base) && base ? (v - base) / Math.abs(base) : null);

  /* parts: [{ name, v, base, chg? }]. Số cộng được thì có tỷ trọng, phần lệch so với tổng thành dòng "Khác"
     để bảng cộng đúng bằng thẻ. opt.partial: kỳ chưa hết, không tính tăng giảm */
  function split(total, parts, opt = {}) {
    const additive = opt.additive !== false;
    const list = parts.slice();
    if (additive && list.length && has(total)) {
      const rest = total - sum(list, (p) => p.v);
      if (Math.abs(rest) > 0.5) list.push({ name: 'Khác', v: rest, base: null });
    }
    return list.map((p) => Object.assign({}, p, {
      share: additive && total && has(p.v) ? p.v / total : null,
      chg: opt.partial ? null : p.chg !== undefined ? p.chg : change(p.v, p.base),
    }));
  }

  /* n dòng lớn nhất theo get */
  const top = (list, get, n = 10) => list.slice().sort((a, b) => get(b) - get(a)).slice(0, n);

  /* cộng giờ { 'HH': [hóa đơn, tiền] } vào out; k: hệ số quy đổi tiền */
  function addHours(out, hours, k = 1) {
    for (const [hh, [n, r]] of Object.entries(hours || {})) {
      const t = out[hh] || (out[hh] = [0, 0]);
      t[0] += n;
      t[1] += r * k;
    }
    return out;
  }
  const hourRows = (hours) => Object.keys(hours || {}).sort().map((hh) => ({ hh, n: hours[hh][0], r: hours[hh][1] }));

  /* moments: gộp các ngày (mọi chi nhánh, hoặc chỉ chi nhánh id). r là số đang chọn xem, x là số còn lại (common/vat.js) */
  function momSum(days, dates, id) {
    const V = SD.vat;
    const out = { days: 0, r: 0, x: 0, n: 0, a: 0, disc: 0, q: 0, hours: {} };
    const items = {};
    for (const d of dates) {
      const e = days[d];
      if (!e) continue;
      out.days++;
      for (const [bid, b] of Object.entries(e.b || {})) {
        if (id && bid !== id) continue;
        out.n += b.n; out.a += b.amt; out.disc += b.disc; out.r += b.tot || 0; out.x += b.amt - b.disc;
        const up = V ? V.ratio(b.amt - b.disc, b.tot || 0) : 1;
        for (const [code, it] of Object.entries(b.it || {})) {
          const o = items[code] || (items[code] = { code, name: it[0], q: 0, v: 0 });
          o.q += it[1];
          o.v += (it[2] - it[3]) * up;
          out.q += it[1];
        }
      }
      if (!id) addHours(out.hours, e.h);
    }
    if (V) {
      const gross = out.r, up = V.ratio(out.x, out.r);
      out.disc *= up; out.a *= up;
      [out.r, out.x] = V.pick(out.x, out.r);
      const f = gross ? out.r / gross : 1; // giờ gửi theo số gồm VAT
      for (const hh of Object.keys(out.hours)) out.hours[hh] = [out.hours[hh][0], out.hours[hh][1] * f];
    }
    out.items = Object.values(items);
    return out;
  }
  function momValue(s, metric) {
    if (metric === 'perDay') return s.days ? s.r / s.days : 0;
    if (metric === 'bill') return s.n ? s.r / s.n : 0;
    if (metric === 'items') return s.items.length;
    return s[metric];
  }
  const momBranches = (days) => [...new Set(Object.values(days).flatMap((d) => Object.keys(d.b || {})))].sort();

  /* 7 ngày đến ngày đang xem (ngày chưa hết thì đến hôm trước) và 7 ngày cách đó back ngày */
  function weekRows(series, day, partial, back) {
    const end = partial ? S.shift(day, -1) : day;
    const by = new Map(series.map((x) => [x.d, x]));
    const val = (d) => (by.has(d) && !by.get(d).partial ? by.get(d).v : null);
    const rows = [6, 5, 4, 3, 2, 1, 0].map((i) => {
      const d = S.shift(end, -i), bd = S.shift(d, -back);
      return { d, v: val(d), bd, bv: val(bd) };
    });
    return { end, rows, total: S.total(series, end, 7), other: S.total(series, S.shift(end, -back), 7) };
  }

  /* ngưỡng xếp Đông / Vắng của ngày d, tính như SD.dayStats.level */
  function levelStats(series, d) {
    const by = new Map(series.map((x) => [x.d, x]));
    const list = [];
    for (let i = 1; i <= 28; i++) {
      const x = by.get(S.shift(d, -i));
      if (x && !x.partial) list.push(x.v);
    }
    list.sort((a, b) => a - b);
    const at = (q) => (list.length ? list[Math.round(q * (list.length - 1))] : null);
    return { n: list.length, cur: by.has(d) ? by.get(d).v : null, p25: at(0.25), p75: at(0.75), avg: list.length ? sum(list, (v) => v) / list.length : null };
  }

  SD.drillModel = { change, split, top, addHours, hourRows, momSum, momValue, momBranches, weekRows, levelStats };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.drillModel;
})(typeof window !== 'undefined' ? window : globalThis);
