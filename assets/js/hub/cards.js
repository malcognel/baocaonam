/* Hàng thẻ số, bảng "Theo kênh" và các lời nhắc của một kỳ. r = SD.hub.report(...). Dùng ở Marketing và Executive Ads Hub. */
(function () {
  'use strict';
  const SD = window.SD;
  const H = SD.hub;
  const COLOR = { ok: 'up', near: 'near', miss: 'down', unknown: 'flat' };
  /* doanh thu càng cao càng tốt; ngân sách, CIR là mức trần */
  const WORDS = {
    revenue: { ok: 'Đạt', near: 'Gần đạt', miss: 'Chưa đạt', unknown: 'Chưa đủ số' },
    limit: { ok: 'Trong mức', near: 'Hơi vượt', miss: 'Vượt', unknown: 'Chưa đủ số' },
  };
  const badge = (state, kind = 'limit') => (state ? SD.u.h('span', { class: 'dl ' + COLOR[state] }, WORDS[kind][state]) : null);

  H.kpis = (r, { mode, style, cmpText: against, spark = {} }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const { cur, goal, lights, delta } = r;
    const cmpText = against || (mode === 'yoy' ? 'so cùng kỳ năm trước' : 'so tháng trước');
    const sub = (state, text, kind) => (text ? h('span', null, badge(state, kind), ' ' + text) : undefined);
    const card = (title, value, change, text, extra) => V.kpi(Object.assign({ title, value, sub: text }, change === undefined ? null : { delta: change, cmpText }, extra));
    return V.kpiGrid(style,
      card('Doanh thu thuần', U.short(cur.sales), delta.sales, sub(lights.revenue, goal.revenue ? 'mục tiêu ' + U.short(goal.revenue) : U.int(cur.orders) + ' đơn', 'revenue'), { hero: true, spark: spark.sales && U.spark(spark.sales, { color: '#fff' }) }),
      card('Chi quảng cáo', cur.spend === null ? '–' : U.short(cur.spend), delta.spend, sub(lights.budget, goal.budget ? 'ngân sách ' + U.short(goal.budget) : ''), { invert: true, spark: spark.spend && U.spark(spark.spend) }),
      card('MER (doanh thu / chi)', r.mer === null ? '–' : U.dec1(r.mer) + ' lần', typeof delta.cir === 'number' && delta.cir > -1 ? 1 / (1 + delta.cir) - 1 : undefined, undefined, { spark: spark.mer && U.spark(spark.mer) }),
      card('CIR (chi / doanh thu)', r.cir === null ? '–' : U.pct0(r.cir, 2), delta.cir, sub(lights.cir, goal.cir ? 'trần ' + goal.cir + '%' : ''), { invert: true, spark: spark.cir && U.spark(spark.cir) }));
  };

  H.channelCard = (r) => {
    const A = SD.marketing.advice;
    const U = SD.u;
    const h = U.h;
    const head = [['Kênh'], ['Doanh thu', true], ['Số đơn', true], ['Chi Meta', true], ['Shopee Ads', true], ['CIR', true], ['CPM Meta', true], ['CPC Meta', true]];
    const num = (text) => h('td', { class: 'num' }, text);
    const opt = (v, fmt) => (v === null ? '–' : fmt(v));
    const rows = r.channels.map((c) => h('tr', null, h('td', null, c.name, ' ', badge(c.cir === null || !r.goal.cir ? null : H.light('cir', c.cir, r.goal.cir / 100, 1, c.missing))),
      num(U.vnd(c.sales)), num(U.int(c.orders)), num(opt(c.meta, U.vnd)), num(c.shopeeAds === null ? (c.missing ? 'chưa nhập' : '–') : U.vnd(c.shopeeAds)),
      num(c.cir === null ? '–' : U.tip(U.pct0(c.cir, 2) + (c.missing ? ' *' : ''), A.cir(c.cir, r.goal.cir ? r.goal.cir / 100 : null, 'channel', c.missing))), num(opt(c.cpm, U.vnd)), num(opt(c.cpc, U.vnd))));
    return SD.vc.card('Theo kênh', 'Chi Meta ở dòng Shopee là quảng cáo Facebook, Instagram dẫn về Shopee, không phải Shopee Ads. Dấu * là còn thiếu Shopee Ads nên CIR thấp hơn thực tế', U.sheet.table(head, rows));
  };

  H.notes = (r, { problem, noDouble, mayEdit }) => {
    const { cur } = r;
    const list = [];
    if (problem) list.push(['warn', problem]);
    if (cur.spend === null) list.push(['info', 'Tháng này không có số quảng cáo để tính' + (noDouble ? ': chỉ có số cả tháng nên không loại được ngày đôi.' : '.')]);
    else if (cur.missingShopee) list.push(['warn', 'Chưa có số Shopee Ads của tháng này nên chi và CIR thấp hơn thực tế.' + (mayEdit ? ' Nhập ở nút "Mục tiêu tháng".' : '')]);
    if (cur.feeMissing) list.push(['warn', 'Chưa biết % thuế và phí của tháng này nên chưa cộng.']);
    else if (r.prev.feeMissing) list.push(['info', 'Kỳ so sánh chưa có % thuế và phí nên không so chi và CIR.']);
    if (noDouble && cur.shopeeAds) list.push(['info', 'Shopee Ads là số cả tháng nên chưa loại được ngày đôi.']);
    if (cur.monthly) list.push(['info', 'Tháng này chỉ có chi Meta cả tháng, tính hết vào Facebook, Instagram.']);
    if (!r.whole && r.delta.spend !== undefined) list.push(['info', 'Tháng chưa hết: phần so chi và CIR chỉ tính Meta, cùng số ngày.']);
    return list.map(([kind, text]) => SD.vc.banner(kind, text));
  };
})();
