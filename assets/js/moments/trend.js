/* Biểu đồ nhỏ và cột so kỳ của trang moments. Cách dùng: COMPONENTS.md */
(function () {
  'use strict';
  const SD = window.SD;

  /* j: dữ liệu moments; dayOf: hàm gộp một ngày của trang */
  SD.momentsTrend = (j, dayOf) => {
    const K = SD.compare;
    const U = SD.u;
    const branches = (d) => Object.values((j.days[d] || {}).b || {});
    const val = (d, f) => (j.days[d] ? f(dayOf(j.days[d])) : 0);
    const days = (end, n) => K.daysOf(K.addDays(end, 1 - n), end);
    const bill = (x) => (x.n ? x.r / x.n : 0);
    const spark = (dates, f, color) => U.spark(dates.map((d) => val(d, f)), { color });
    const itemCount = (d) => new Set(branches(d).flatMap((b) => Object.keys(b.it || {}))).size;

    /* bảng mặt hàng: before = mặt hàng của kỳ để so (null = không so), end = ngày cuối đang xem */
    const itemCols = (end, before) => {
      const line = new Map();
      days(end, 30).forEach((d, i) => branches(d).forEach((b) => {
        for (const [code, it] of Object.entries(b.it || {})) {
          if (!line.has(code)) line.set(code, new Array(30).fill(0));
          line.get(code)[i] += it[2] - it[3];
        }
      }));
      const past = before && new Map(before.map((o) => [o.code, o.r]));
      return [...(past ? [K.deltaCol('chg', 'Δ kỳ trước', (o) => (o && o.code ? K.change(o.r, past.get(o.code) || 0) : undefined))] : []),
        { k: 'spark', label: '30 ngày', nosort: true, noCsv: true, get: (o) => o.code, fmt: (v, o) => U.spark(line.get(o.code) || []) }];
    };

    /* bảng từng ngày: so hôm trước, cùng thứ tuần trước, 30 ngày tính đến ngày đó */
    const dayCols = () => {
      const against = (x, n) => { const d = x && x.d && K.addDays(x.d, -n); return d && val(d, (p) => p.r) ? K.change(x.r, val(d, (p) => p.r)) : undefined; };
      return [K.deltaCol('d1', 'Δ hôm trước', (x) => against(x, 1)), K.deltaCol('w1', 'Δ tuần trước', (x) => against(x, 7)),
        { k: 'spark', label: '30 ngày', nosort: true, noCsv: true, get: (x) => x.d, fmt: (v, x) => spark(days(x.d, 30), (p) => p.r) }];
    };

    return { days, spark, bill, itemCount, itemCols, dayCols };
  };
})();
