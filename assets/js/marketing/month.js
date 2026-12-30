/* Marketing, tab Cả tháng, cho người điều hành: kết luận, bốn con số, biểu đồ; số chi tiết khép ở cuối. */
(function () {
  'use strict';
  const SD = window.SD;
  const M = SD.marketing;
  let open = false; // phần số chi tiết
  const DL = { ok: 'up', near: 'near', miss: 'down', unknown: 'flat' };
  const WORD = { ok: '✓ Tốt', near: '! Để ý', miss: '✕ Xấu', unknown: '? Chưa chắc' };
  const BASE = { prev: ['so tháng trước', 'Tháng trước'], yoy: ['so cùng kỳ năm trước', 'Cùng kỳ'] };

  const badge = (state) => (state ? SD.u.h('span', { class: 'dl ' + DL[state] }, WORD[state]) : null);

  function verdictCard(v, note) {
    const U = SD.u;
    const h = U.h;
    return h('div', { class: 'card mkt-verdict mkt-' + v.state },
      h('div', { class: 'mkt-head' }, h('h3', null, 'Kết luận: ' + v.head), badge(v.state)),
      h('ul', null, v.lines.map((l) => h('li', null, badge(l.state), h('span', null, l.text)))),
      v.todo ? h('p', null, h('b', null, 'Nên làm: '), v.todo) : null,
      note ? h('p', { class: 'mute' }, note) : null);
  }

  /* ctx: doc, lines, month, block, mode ('prev' | 'yoy'), full (ngày đủ cuối), lay, goals, redraw, today (khối Việc hôm nay) */
  M.monthView = (ctx) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const H = SD.hub; // hub/ nạp sau file này
    const gap = { marginTop: '14px' };
    const { doc, lines, month, block, mode, full, lay, goals } = ctx;
    /* đầu tháng hoặc chưa cập nhật: tháng này chưa có ngày nào đủ cả đơn lẫn quảng cáo thì không chấm */
    if (month > full.slice(0, 7)) {
      lay.alert(V.banner('info', `Tháng ${U.monthVN(month)} chưa có ngày nào đủ cả đơn lẫn quảng cáo (số đủ đến ${U.dateVN(full)}). Chọn tháng trước để xem.`));
      lay.table(h('div', { style: gap }, ctx.today));
      return;
    }
    const orderKeys = SD.orders.analysis.orderKeys;
    const history = goals.withShopee(doc.history);
    const view = M.build({ days: doc.days, lines, month, block, orderKeys, full });
    const past = M.monthly({ history, days: doc.days, lines, block, orderKeys, campBlock: M.campBlock, end: view.end });
    const old = past.find((r) => r.m === month && !r.daily); // tháng trước khi có số Meta theo ngày
    const r = H.report({ days: doc.days, history: doc.history || {}, lines, targets: goals.items(), m: month, mode, noDouble: false, fee: false, full, orderKeys, campBlock: M.campBlock });
    const all = block === 'all';
    const len = H.dim(month);
    /* khối Tất cả: số như hàng thẻ chung; chọn một khối thì chỉ còn số của khối đó, không có mục tiêu */
    let t = old ? { sale: old.sale, spend: old.spend, cir: old.cir, cpmsg: null, msgs: 0, orders: old.orders }
      : all ? { sale: r.cur.sales, spend: r.cur.spend, cir: r.cir, cpmsg: view.total.cpmsg, msgs: view.total.msgs, orders: r.cur.orders } : view.total;
    if (!old && block === 'shopee' && r.cur.shopeeAds) { // khối Shopee cộng cả Shopee Ads đã nhập, như khối Tất cả
      const spend = view.total.spend + r.cur.shopeeAds;
      t = Object.assign({}, view.total, { spend, cir: view.total.sale ? spend / view.total.sale : null });
    }
    const upto = view.end && view.end.startsWith(month) ? Number(view.end.slice(8, 10)) : old || (view.end && month < view.end.slice(0, 7)) ? len : 0;
    const ceil = goals.ceiling(month);
    const missing = old ? old.missing : (all || block === 'shopee') && r.cur.missingShopee;
    const target = all ? r.goal.revenue : undefined;

    const endDay = view.end && view.end.startsWith(month) ? view.end : month + '-' + String(len).padStart(2, '0');
    const first = Object.keys(doc.days).sort()[0];
    const daily = first ? M.insight.daily({ days: doc.days, lines, from: first, to: view.end, block }) : [];
    const last7 = M.insight.weeks(daily.filter((x) => x.d <= endDay && x.d > SD.compare.addDays(endDay, -7)));
    const chat = last7.reduce((a, w) => ({ s: a.s + w.chatSpend, m: a.m + w.chatMsgs }), { s: 0, m: 0 });
    const v = M.insight.verdict({ sales: t.sale, target, upto, len, cir: t.cir, ceil, missing, price: endDay.startsWith(month) && chat.m ? chat.s / chat.m : null });
    const rate = [...Object.keys(doc.history || {})].sort().reverse().map((m) => doc.history[m]).find((x) => x.fb && x.fee);
    const note = 'Số tạm tính: quảng cáo chưa gồm thuế và phí Meta' + (rate && t.cir ? `; cộng thêm ${U.int((rate.fee / rate.fb) * 100)}% thì 100đ bán tốn khoảng ${U.dec1(t.cir * 100 * (1 + rate.fee / rate.fb))}đ` : '') + '. Đơn Facebook, Instagram ghi theo ngày nhập.';
    const undo = goals.undoBanner(ctx.redraw);
    if (undo) lay.alert(undo);
    lay.alert(verdictCard(v, note));
    if (goals.problem()) lay.alert(h('div', { style: gap }, V.banner('warn', goals.problem()))); // thiếu Shopee Ads đã nói trong kết luận

    const baseMonth = H.shift(month, mode === 'yoy' ? -12 : -1);
    /* kỳ đem so: cùng những ngày đó; tháng đã đủ thì cả tháng */
    const span = !upto ? null : mode === 'yoy' ? { from: baseMonth + '-01', to: baseMonth + '-' + String(upto >= len ? H.dim(baseMonth) : Math.min(upto, H.dim(baseMonth))).padStart(2, '0') }
      : SD.compare.prevRange(month + '-01', endDay);
    const before = span ? M.between({ days: doc.days, lines, block, orderKeys }, span.from, span.to) : null;
    let delta = r.delta;
    if (!all || old) {
      /* doanh thu so theo đơn; chi so phần Meta, kỳ trước khi có số theo ngày thì lấy số cả tháng khi cả hai tháng đủ */
      const K = SD.compare;
      const baseSale = span ? lines.reduce((a, l) => a + (l.d >= span.from && l.d <= span.to && (all || M.saleBlock(l.ch) === block) ? l.net : 0), 0) : 0;
      const row = upto >= len && (all || block === 'social') ? past.find((x) => x.m === baseMonth) : null;
      const metaBase = before ? before.spend : row ? row.fb : 0;
      const metaNow = old ? old.fb : view.total.spend;
      delta = {
        sales: baseSale ? K.change(t.sale, baseSale) : undefined,
        spend: metaBase && metaNow ? K.change(metaNow, metaBase) : undefined,
        cir: metaBase && metaNow && baseSale && t.sale ? K.change(metaNow / t.sale, metaBase / baseSale) : undefined,
      };
    }
    const cmp = (d, invert) => (d === undefined ? {} : { delta: d, invert, cmpText: BASE[mode][0] });
    const k = (o, state, text) => V.kpi(Object.assign(o, { sub: state || text ? h('span', null, badge(state), ' ' + (text || '')) : undefined }));
    const due = target && upto ? H.light('revenue', t.sale, target, upto / len) : null;
    const P = t.cpmsg ? M.insight.priceState(t.cpmsg, 'week') : null;
    lay.kpi(V.kpiGrid(gap,
      k(Object.assign({ hero: true, title: 'Bán được', value: U.short(t.sale) }, cmp(delta.sales)), due, target ? 'mục tiêu ' + U.short(target) : U.int(t.orders) + ' đơn'),
      k(Object.assign({ title: 'Tiền quảng cáo', value: t.spend ? U.short(t.spend) : '–' }, cmp(delta.spend, true)), null, all && r.goal.budget ? 'ngân sách ' + U.short(r.goal.budget) : missing ? 'thiếu Shopee Ads' : ''),
      k(Object.assign({ title: 'Quảng cáo trên 100đ bán', value: t.cir === null ? '–' : U.dec1(t.cir * 100) + 'đ' }, cmp(delta.cir, true)), H.light('cir', t.cir, ceil, 1, missing), ceil ? 'trần ' + U.dec1(ceil * 100) + 'đ' : ''),
      k(Object.assign({ title: 'Giá một tin nhắn', value: t.cpmsg ? U.vnd(t.cpmsg) + 'đ' : '–' }, cmp(before && before.cpmsg && t.cpmsg ? SD.compare.change(t.cpmsg, before.cpmsg) : undefined, true)), P, t.msgs ? U.int(t.msgs) + ' tin nhắn' : '')));

    const C = M.charts;
    const chart = (el) => { if (el) lay.chart(h('div', { style: gap }, el)); };
    chart(C.cumulative({ month, lines: lines.filter((l) => all || M.saleBlock(l.ch) === block), upto, len, target, base: { m: baseMonth, len: H.dim(baseMonth) }, baseName: BASE[mode][1] }));
    const weekly = C.weekly({ rows: daily.filter((x) => x.d <= endDay && x.ads), ceil, partial: all || block === 'shopee' });
    if (weekly) lay.chart(weekly);
    chart(C.priceHeat({ from: doc.ads && Object.keys(doc.ads.days).sort()[0], rows: daily.filter((x) => x.ads), day: null, onDay: (d) => SD.state.showTab('d-marketing', 'day', d) }));
    chart(C.year({ lines: lines.filter((l) => all || M.saleBlock(l.ch) === block), month, upto: upto || len, len }));

    const vs = span ? `vs ${U.dateS(span.from)}–${U.dateS(span.to)}` : '';
    const more = !open ? null : h('div', null,
      h('div', { style: gap }, V.kpiGrid(null, V.kpi({ title: 'Số đơn', value: U.int(t.orders) }), V.kpi({ title: 'Chi phí mỗi đơn', value: t.orders && t.spend ? U.short(t.spend / t.orders) : '–' }),
        V.kpi({ title: 'MER (doanh thu / chi)', value: t.spend ? U.dec1(t.sale / t.spend) + ' lần' : '–' }), V.kpi({ title: 'CIR (chi / doanh thu)', value: U.pct0(t.cir, 2) }))),
      all && !old ? h('div', { style: gap }, H.channelCard(r)) : null,
      old ? null : M.monthTables({ doc, view, month, block, before, range: span, vs }),
      past.length ? h('div', { style: gap }, M.historyCard(past, goals.ceiling)) : null);
    lay.table(h('div', { style: gap }, V.foldCard('Số chi tiết', 'Theo kênh, theo ngày, theo chiến dịch, lịch sử theo tháng', open, () => { open = !open; ctx.redraw(); }, null), more));
    lay.table(h('div', { style: gap }, ctx.today));
  };
})();
