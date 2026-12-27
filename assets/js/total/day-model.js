/* Số theo ngày của cả hai chuỗi (không dùng DOM, có test): SUNDAY từ SD.dayModel, moments từ dữ liệu CukCuk.
   Số tiền chưa VAT; g là số gồm VAT. src: Set nguồn đang chọn ('off', 'kg', 'onl', 'mo'), keep: lọc mã theo nhóm SUNDAY */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const DM = SD.dayModel || require('../sunday/day-model.js');

  const CH = ['off', 'kg', 'onl'];
  const VAT = 1.08;
  const maskOf = (src) => CH.reduce((m, k, i) => (src.has(k) ? m | (1 << i) : m), 0);
  const localDate = (at) => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  /* một ngày moments: gộp chi nhánh, giờ quy về chưa VAT theo tỷ lệ của cả ngày */
  function momDay(e) {
    let n = 0, x = 0, g = 0, q = 0;
    const items = new Map();
    for (const b of Object.values(e.b || {})) {
      n += b.n; x += b.amt - b.disc; g += b.tot || 0;
      for (const [code, it] of Object.entries(b.it || {})) {
        /* món không có mã: CukCuk gộp nhiều món khác nhau vào một dòng */
        const o = items.get(code) || { name: code === 'undefined' ? 'Món không có mã (gộp nhiều món)' : it[0], q: 0, r: 0 };
        o.q += it[1]; o.r += it[2] - it[3];
        items.set(code, o);
        q += it[1];
      }
    }
    const k = g ? x / g : 0;
    const hours = e.h ? Object.fromEntries(Object.entries(e.h).map(([hh, [c, a]]) => [hh, [c, a * k]])) : null;
    return { n, x, g, q, items, hours };
  }

  /* mom: { days, updatedAt } hoặc null. Ngày không nguồn nào có số thì không có trong danh sách */
  function build(sales, mom, today) {
    const map = new Map();
    const at = (d) => { if (!map.has(d)) map.set(d, { d, sd: null, mo: null, partial: d >= today }); return map.get(d); };
    for (const x of DM.list(sales)) { const e = at(x.d); e.sd = x; e.partial = e.partial || x.partial; }
    const pulled = mom && mom.updatedAt ? localDate(mom.updatedAt) : '9999';
    for (const [d, raw] of Object.entries((mom && mom.days) || {})) {
      const one = momDay(raw);
      /* ngày chưa hết mà chưa có hóa đơn nào: chưa phải là bán 0 đồng */
      if (!one.n && d >= pulled) continue;
      const e = at(d);
      e.mo = one;
      e.partial = e.partial || d >= pulled;
    }
    return [...map.values()].sort((a, b) => (a.d < b.d ? -1 : 1));
  }

  /* nguồn đang chọn mà ngày này có số */
  const have = (day, src) => new Set([...src].filter((k) => (k === 'mo' ? day.mo : day.sd)));

  /* cộng một ngày theo nguồn. ch: số từng nguồn (null = không chọn hoặc không có) */
  function pick(day, src, keep) {
    const cm = day.sd ? maskOf(src) : 0;
    const sd = cm ? DM.sum(day.sd, cm, keep) : null;
    const mo = src.has('mo') && day.mo && !keep ? day.mo : null;
    const ch = {};
    CH.forEach((k, i) => { ch[k] = day.sd && src.has(k) ? DM.sum(day.sd, 1 << i, keep).r : null; });
    ch.mo = mo ? mo.x : null;
    const v = (sd ? sd.r : 0) + (mo ? mo.x : 0);
    return {
      d: day.d, partial: day.partial, v, g: (sd ? sd.r * VAT : 0) + (mo ? mo.g : 0),
      ch, sd: sd ? sd.r : null, mo: mo ? mo.x : null, sdN: sd ? sd.n : null, moN: mo ? mo.n : null, sdSum: sd, moItems: mo ? mo.items : null,
    };
  }

  /* chuỗi ngày để so: chỉ những ngày có đủ các nguồn trong need, để hai bên so cùng một thứ */
  function series(days, need, keep) {
    return days.filter((x) => [...need].every((k) => (k === 'mo' ? x.mo : x.sd))).map((x) => pick(x, need, keep));
  }

  const latest = (days, src) => {
    const done = [...days].reverse().filter((x) => !x.partial);
    /* ưu tiên ngày mọi nguồn đang chọn đều có số */
    const full = done.find((x) => have(x, src).size === src.size) || done.find((x) => have(x, src).size);
    return (full || days[days.length - 1] || {}).d || null;
  };

  SD.totalDay = { build, have, pick, series, latest, momDay, maskOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.totalDay;
})(typeof window !== 'undefined' ? window : globalThis);
