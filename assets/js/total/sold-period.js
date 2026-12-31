/* Trang Tổng quan chung · Theo kỳ: bảng "bán gì" của kỳ đang chọn, nằm dưới bản đồ nhiệt, gộp mọi nguồn đang chọn
   (lọc cửa hàng bằng ô Nguồn). sunday, moments không dùng DOM (có test). Doanh thu chưa VAT, cùng cách tính với SD.total.monthRow */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const C = SD.calc || require('../calc.js');
  const DM = () => SD.totalDay || require('./day-model.js');

  const CH = ['off', 'kg', 'onl']; // đúng thứ tự cột trong sales.json

  /* một mã trong một tháng theo các kênh đang chọn: chọn đủ 3 kênh thì lấy cả dòng (gồm phần không thuộc kênh nào).
     km = null: tháng đó nhập trước khi web đọc Tiền KM */
  function pickRow(r, cm) {
    const hasKm = r.length >= 13;
    if (cm === 7) return { q: r[1], r: r[2], km: hasKm ? r[9] : null };
    const t = { q: 0, r: 0, km: hasKm ? 0 : null };
    CH.forEach((k, i) => {
      if (!(cm & (1 << i))) return;
      t.q += r[3 + i * 2];
      t.r += r[4 + i * 2];
      if (hasKm) t.km += r[10 + i];
    });
    return t;
  }

  /* SUNDAY: một dòng mỗi mã hàng. keep(mã): lọc nhóm hàng */
  function sunday(sales, months, src, keep) {
    const cm = CH.reduce((m, k, i) => (src.has(k) ? m | (1 << i) : m), 0);
    const by = new Map();
    for (const m of cm ? months : []) {
      const net = (m < C.NET_FROM ? 1 / C.VAT : 1) * (SD.vat ? SD.vat.k() : 1);
      for (const row of (sales.months[m] || { rows: [] }).rows) {
        if (keep && !keep(row[0])) continue;
        const v = pickRow(row, cm);
        let t = by.get(row[0]);
        if (!t) by.set(row[0], (t = { chain: 'SUNDAY', code: row[0], q: 0, r: 0, km: null, bq: null, dr: null }));
        t.q += v.q;
        t.r += v.r * net;
        if (v.km !== null) t.km = (t.km || 0) + v.km * net;
      }
    }
    return [...by.values()];
  }

  /* moments: CukCuk ghi giảm giá ở hóa đơn nên món không có khuyến mãi. noDetail: số ngày chỉ có tổng hóa đơn */
  function moments(mom, months) {
    const by = new Map();
    let noDetail = 0;
    const days = Object.fromEntries(Object.entries((mom && mom.days) || {}).filter(([d]) => months.includes(d.slice(0, 7))));
    for (const e of DM().build({ months: {} }, { days }, '9999')) {
      if (e.mo.n && !e.mo.items.size) noDetail++;
      for (const [code, o] of e.mo.items) {
        let t = by.get(code);
        if (!t) by.set(code, (t = { chain: 'moments', code: code === 'undefined' ? '–' : code, name: o.name, group: '', q: 0, r: 0, km: null, bq: null, dr: null }));
        t.q += o.q;
        t.r += o.r;
      }
    }
    return { rows: [...by.values()], noDetail };
  }

  /* ctx: { S, months, src, groups, label, total (doanh thu chưa VAT của thẻ Tổng), delta, cmpText } */
  function card(ctx) {
    const { S, months, src, groups } = ctx;
    const U = SD.u;
    const skuInfo = (code) => S.sales.products[code] || [code, 'Nhóm khác'];
    const keep = groups ? (code) => groups.has((S.M.prod[code] || {}).group) : null;
    const sd = sunday(S.sales, months, src, keep).map((x) => Object.assign(x, { name: skuInfo(x.code)[0], group: skuInfo(x.code)[1] }));
    const mo = src.has('mo') && !groups ? moments(S.mom, months) : { rows: [], noDetail: 0 };
    const rows = [...SD.tday.byParent(S, sd), ...mo.rows].sort((a, b) => b.r - a.r);
    if (!rows.length) return null;
    const sub = U.h('span', null, ctx.total ? `Doanh thu ${U.short(ctx.total)} ` : '',
      ctx.delta === null || ctx.delta === undefined ? '' : [U.delta(ctx.delta), ' ' + ctx.cmpText],
      mo.noDetail ? ` · moments có ${mo.noDetail} ngày chỉ có tổng hóa đơn, không tính vào bảng` : '');
    return SD.tday.itemTable(null, rows, null, { head: 'Bán gì trong ' + ctx.label, sub, pageSize: 20,
      hide: rows.some((x) => x.km !== null) ? [] : ['km'], csv: 'ban-gi-' + months[0] + (months.length > 1 ? '-den-' + months[months.length - 1] : '') });
  }

  const back = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') - n * 86400000).toISOString().slice(0, 10);

  /* từng ngày của các tháng đang chọn, so hôm trước và cùng thứ tuần trước. Chỉ so khi hai ngày có cùng nguồn; ngày chưa hết không so */
  function days(sales, mom, today, months, src, keep) {
    const TD = DM();
    const want = keep ? new Set([...src].filter((k) => k !== 'mo')) : src; // moments không có nhóm hàng chung
    const all = TD.build(sales, mom, today).map((day) => { const got = TD.have(day, want); return { day, key: [...got].join(), x: TD.pick(day, got, keep) }; });
    const by = new Map(all.map((o) => [o.day.d, o]));
    const vs = (o, n) => { const p = by.get(back(o.day.d, n)); return !o.day.partial && p && p.key === o.key && p.x.v ? (o.x.v - p.x.v) / p.x.v : null; };
    return all.filter((o) => o.key && months.includes(o.day.d.slice(0, 7))).map((o) => Object.assign({}, o.x, { d1: vs(o, 1), w1: vs(o, 7) }));
  }

  const keepOf = ({ S, groups }) => (groups ? (code) => groups.has((S.M.prod[code] || {}).group) : null);
  const listOf = (ctx) => days(ctx.S.sales, ctx.S.mom, SD.tday.today(), ctx.months, ctx.src, keepOf(ctx));
  const openDay = (S) => (d) => { S.showTab('total', 'day', d); window.scrollTo(0, 0); };

  /* biểu đồ đứng ngay trên bảng từng ngày, cùng số với bảng. ctx: như card */
  function dayChart(ctx) {
    const list = listOf(ctx);
    if (!list.length) return null;
    return SD.tday.periodBars({ list, src: ctx.src, title: 'Doanh thu từng ngày · ' + ctx.label, onDay: openDay(ctx.S) });
  }

  /* ctx: như card */
  function dayCard(ctx) {
    const { S, months, src } = ctx;
    const U = SD.u;
    const list = listOf(ctx);
    if (!list.length) return null;
    const shown = SD.total.SOURCES.filter((c) => src.has(c.k));
    const sum = (rs, get) => rs.reduce((a, x) => a + (get(x) || 0), 0);
    const delta = (v) => (v === null ? '' : U.delta(v));
    /* bung một ngày: SUNDAY gộp mã cha (bấm + ra mã con), moments theo món */
    const sold = (x) => {
      const items = SD.tday.items(S, x, []);
      return SD.tday.soldList([...SD.tday.byParent(S, items.filter((i) => i.chain === 'SUNDAY')), ...items.filter((i) => i.chain !== 'SUNDAY')].sort((a, b) => b.r - a.r));
    };
    return SD.tday.dayTable(months[0], list, src, openDay(S), {
      title: 'Bán hàng từng ngày · ' + ctx.label, level: false, expand: sold,
      hint: `Số ${SD.vat.word()}, ` + 'mới nhất trên cùng. Bấm + xem ngày đó bán gì, bấm dòng để mở ngày.',
      csv: 'tung-ngay-' + months[0] + (months.length > 1 ? '-den-' + months[months.length - 1] : ''),
      cols: [
        { k: 'sdN', label: 'HĐ SUNDAY', num: true, get: (x) => x.sdN, fmt: (v) => (v === null ? '–' : U.int(v)) },
        { k: 'moN', label: 'HĐ moments', num: true, get: (x) => x.moN, fmt: (v) => (v === null ? '–' : U.int(v)) },
        { k: 'd1', label: 'Δ hôm trước', num: true, get: (x) => x.d1, fmt: delta },
        { k: 'w1', label: 'Δ tuần trước', num: true, get: (x) => x.w1, fmt: delta },
      ],
      footer: (rs) => ['Tổng', U.vnd(sum(rs, (x) => x.v)), ...shown.map((c) => U.vnd(sum(rs, (x) => x.ch[c.k]))), U.int(sum(rs, (x) => x.sdN)), U.int(sum(rs, (x) => x.moN)), '', ''],
    });
  }

  Object.assign((SD.soldPeriod = SD.soldPeriod || {}), { sunday, moments, days, card, dayChart, dayCard });
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.soldPeriod;
})(typeof window !== 'undefined' ? window : globalThis);
