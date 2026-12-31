/* Phần bổ sung của moments · Theo ngày, dùng chung khối với Tổng quan chung: mức đông vắng, thời vụ, món tăng giảm,
   giờ nào đông theo thứ, bản đồ nhiệt, từng ngày trong tháng. Số theo công tắc VAT, chỉ nguồn moments */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  const U = SD.u;
  const V = SD.vc;

  const gap = { marginTop: '14px' };

  /* lay: khung trang; day: ngày đang xem; today: ngày hôm nay; onDay(d): chuyển ngày */
  SD.momDayExtras = (lay, S, day, today, onDay) => {
    const T = SD.totalDay, S_ = SD.dayStats, NS = SD.tday;
    const days = T.build({ months: {} }, S.mom, today);
    const src = new Set(['mo']);
    const series = T.series(days, src, null);
    const cur = series.find((x) => x.d === day);
    if (!cur) return;
    const base = SD.dayModel.baseDays(series, day, 'avg7');
    const baseName = `TB ${base.length} ngày trước`;
    const opt = { note: `moments, ${SD.vat.word()} (CukCuk).`, onDay: (d) => { SD.drill.closeAll(); onDay(d); } };
    lay.kpi(V.kpiGrid({ marginBottom: '14px' }, NS.levelKpi(series, day, cur.partial, opt),
      NS.weekKpis(series, day, cur.partial, opt)));
    lay.chart(h('div', { style: gap }, NS.season({ series, day })));
    const items = base.length ? NS.items(S, cur, base) : [];
    const movers = items.length ? NS.movers(items.filter((x) => x.dr !== null), baseName) : null;
    if (movers) lay.chart(h('div', { style: gap }, movers));
    const grid = NS.hourGrid(days, day, src);
    if (grid) lay.chart(h('div', { style: gap }, grid));
    lay.chart(h('div', { style: gap }, V.dayHeat({ rows: series.map((x) => ({ d: x.d, r: x.v, g: x.g, partial: x.partial })), vat: true, day, onDay })));
    const month = day.slice(0, 7);
    const rows = series.filter((x) => x.d.slice(0, 7) === month).map((x) => Object.assign({ lv: S_.LEVEL[S_.level(series, x.d)] || '' }, x));
    lay.table(h('div', { style: gap }, NS.dayTable(month, rows, src, onDay, { cols: [{ k: 'moN', label: 'Hóa đơn', num: true, get: (x) => x.moN, fmt: U.int }] })));
  };

})();
