/* SUNDAY · Theo kỳ: hai bảng cuối trang (chi tiết mặt hàng theo mã cha, doanh thu từng ngày), cùng kiểu với trang moments.
   days không dùng DOM (có test). Doanh thu theo công tắc VAT */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const DM = () => SD.dayModel || require('./day-model.js');

  const DAY = 86400000;
  const back = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') - n * DAY).toISOString().slice(0, 10);
  const change = (v, p) => (p ? (v - p) / p : null);
  const CH = ['off', 'kg', 'onl']; // đúng thứ tự bit của f.cm

  /* các ngày trong kỳ f {from, to, cm}, so hôm trước và cùng thứ tuần trước (kể cả ngày nằm trước kỳ). Ngày chưa hết thì không so */
  function days(sales, f, keep) {
    const all = DM().list(sales).map((x) => ({ x, s: DM().sum(x, f.cm, keep) }));
    const by = new Map(all.map((o) => [o.x.d, o.s.r]));
    const inRange = (d) => (!f.dayFrom || d >= f.dayFrom) && (!f.dayTo || d <= f.dayTo);
    return all.filter((o) => o.x.m >= f.from && o.x.m <= f.to && inRange(o.x.d) && o.x.rows.length).map(({ x, s }) => ({
      d: x.d, partial: x.partial, n: s.n, q: s.q, r: s.r, bySku: s.bySku,
      d1: x.partial ? null : change(s.r, by.get(back(x.d, 1))), w1: x.partial ? null : change(s.r, by.get(back(x.d, 7))),
    }));
  }

  /* ctx: { S, sales (đã cắt theo khoảng ngày, mặc định S.sales), f (khoảng ngày thì thêm dayFrom, dayTo),
       cf (kỳ so, null nếu không có), same (số đã cắt, null nếu không cần; baseSales nếu kỳ so cắt riêng), cmpText } */
  function cards(ctx) {
    const { S, f, cf, same } = ctx;
    const U = SD.u, V = SD.vc, C = SD.calc, M = S.M, sales = ctx.sales || S.sales;
    const fileName = f.dayFrom ? f.dayFrom + (f.dayTo !== f.dayFrom ? '-den-' + f.dayTo : '') : f.from + (f.to !== f.from ? '-den-' + f.to : '');
    const info = (code) => S.sales.products[code] || [code, 'Nhóm khác'];
    const keep = f.groups ? (code) => f.groups.has((M.prod[code] || {}).group) : null;
    const src = new Set(CH.filter((k, i) => f.cm & (1 << i)));
    const name = (x) => Object.assign(x, { name: info(x.code)[0], group: info(x.code)[1] });
    const parents = (data, p) => {
      const months = C.monthsBetween(p.from, p.to).filter((m) => data.months[m]);
      return SD.tday.byParent(S, SD.soldPeriod.sunday(data, months, src, keep).map(name)).filter((x) => x.q || x.r);
    };
    const rows = parents(sales, f).map((x) => Object.assign(x, { kids: x.kids.filter((k) => k.q || k.r || k.km) }));
    /* Δ: tháng chưa hết thì cả hai bên lấy số đã cắt cùng số ngày */
    const cut = same ? same.sales : sales;
    const past = cf ? new Map(parents((same && same.baseSales) || cut, cf).map((x) => [x.code, x.r])) : null;
    const now = cf && same ? new Map(parents(cut, f).map((x) => [x.code, x.r])) : null;
    const tot = rows.reduce((a, x) => a + Math.max(0, x.r), 0) || 1;
    const spark = V.sparkMap(S, (F) => F.parent);
    const sum = (list, k) => list.reduce((a, x) => a + (x[k] || 0), 0);
    const items = V.card('Chi tiết mặt hàng', 'Theo mã cha, bấm + xem từng mã con, bấm dòng xem tồn kho và xu hướng.' + (cf ? ' Δ ' + ctx.cmpText + '.' : ''), U.dataTable({
      rows, sort: { k: 'r', dir: 'desc' }, pageSize: 15, csv: 'sunday-mat-hang-' + fileName,
      search: (x) => [x, ...x.kids].map((k) => k.code + ' ' + k.name).join(' '), searchPh: 'Tìm mã, tên…',
      rowId: (x) => x.code, expand: SD.tday.kidTable, canExpand: SD.tday.hasKids, onRow: (x) => { if (M.parents[x.code]) V.openProduct(S, x.code); },
      cols: [
        { k: 'code', label: 'Mã cha', get: (x) => x.code },
        { k: 'name', label: 'Tên hàng', get: (x) => x.name, cls: 'wrap' },
        { k: 'q', label: 'SL', num: true, get: (x) => x.q, fmt: U.int },
        { k: 'r', label: 'Doanh thu', num: true, get: (x) => x.r, fmt: U.vnd },
        { k: 'sh', label: '% Tổng', num: true, get: (x) => x.r / tot, fmt: (v) => U.pct0(v, 1) },
        ...(past ? [{ k: 'chg', label: 'Δ DT', num: true, get: (x) => C.pct(now ? now.get(x.code) || 0 : x.r, past.get(x.code) || 0), fmt: (v) => (v === null ? '' : U.delta(v)) }] : []),
        { k: 'sp', label: '12 tháng', nosort: true, noCsv: true, get: (x) => x.code, fmt: (v) => U.spark(spark.get(v) || []) },
      ],
      footer: (rs) => ['Tổng', '', U.int(sum(rs, 'q')), U.vnd(sum(rs, 'r')), '', ...(past ? [''] : []), ''],
    }).el);

    const list = days(S.sales, f, keep);
    const delta = (v) => (v === null ? '' : U.delta(v));
    /* bung một ngày: mã cha bán trong ngày, mỗi mã cha bung tiếp ra mã con */
    const dayItems = (x) => {
      const sold = [...x.bySku].map(([code, v]) => name({ chain: 'SUNDAY', code, q: v.q, r: v.r, km: v.km, bq: null, dr: null }));
      return SD.tday.soldList(SD.tday.byParent(S, sold));
    };
    const byDay = V.card('Doanh thu từng ngày', 'Từ file chi tiết hóa đơn, mới nhất trên cùng. Bấm + xem ngày đó bán gì, bấm dòng để mở ngày.', U.dataTable({
      rows: list, sort: { k: 'd', dir: 'desc' }, pageSize: 15, csv: 'sunday-theo-ngay-' + fileName,
      rowId: (x) => x.d, expand: dayItems, onRow: (x) => { SD.drill.closeAll(); S.showTab('overview', 'day', x.d); window.scrollTo(0, 0); },
      cols: [
        { k: 'd', label: 'Ngày', get: (x) => x.d, fmt: (v, x) => [U.dateVN(v), x.partial ? U.h('small', { class: 'mute', style: { display: 'block' } }, 'chưa hết ngày') : null] },
        { k: 'n', label: 'Hóa đơn', num: true, get: (x) => x.n, fmt: (v) => (v === null ? '–' : U.int(v)) },
        { k: 'r', label: 'Doanh thu', num: true, get: (x) => x.r, fmt: U.vnd },
        { k: 'g', label: SD.vat.Alt(), num: true, get: (x) => SD.vat.other(x.r), fmt: U.vnd },
        { k: 'b', label: 'TB/hóa đơn', num: true, get: (x) => (x.n ? x.r / x.n : null), fmt: (v) => (v === null ? '–' : U.vnd(v)) },
        { k: 'q', label: 'SL', num: true, get: (x) => x.q, fmt: U.int },
        { k: 'd1', label: 'Δ hôm trước', num: true, get: (x) => x.d1, fmt: delta },
        { k: 'w1', label: 'Δ tuần trước', num: true, get: (x) => x.w1, fmt: delta },
      ],
      footer: (rs) => ['Tổng', U.int(sum(rs, 'n')), U.vnd(sum(rs, 'r')), U.vnd(SD.vat.other(sum(rs, 'r'))), '', U.int(sum(rs, 'q')), '', ''],
    }).el);
    return [items, byDay];
  }

  Object.assign((SD.sundayTables = SD.sundayTables || {}), { days, cards });
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.sundayTables;
})(typeof window !== 'undefined' ? window : globalThis);
