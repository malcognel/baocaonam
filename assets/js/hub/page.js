/* Trang Executive Ads Hub (Doanh số Online): một màn cho người điều hành. Công thức ở hub/model.js. */
(function () {
  'use strict';
  const SD = window.SD;
  const H = SD.hub;
  const flt = { month: null, mode: 'prev', noDouble: false, fee: false };
  (SD.views = SD.views || {})['d-hub'] = (S) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const M = SD.marketing;
    const root = h('div');
    const gap = { marginTop: '14px' };
    const G = H.goals;
    let ads = null;
    let problem = null;

    function draw() {
      const orders = SD.daily.cached();
      if (!ads || !orders) { root.replaceChildren(V.banner('info', 'Đang lấy số quảng cáo và đơn hàng…')); return; }
      root.replaceChildren();
      const sync = SD.daily.syncNote();
      if (sync) root.append(sync);
      const lines = SD.daily.flatten(orders.orders, orders.edits).filter((l) => !SD.daily.dropped(l));
      const history = ads.history || {};
      const months = H.months(ads.days, history, lines);
      const end = H.endOf(ads.days, lines);
      if (!months.length) { root.append(V.banner('info', 'Chưa có đơn hay số quảng cáo.')); return; }
      if (!months.includes(flt.month)) flt.month = end ? end.slice(0, 7) : months[0];
      const targets = G.items();
      const orderKeys = SD.orders.analysis.orderKeys;
      const r = H.report({ days: ads.days, history, lines, targets, m: flt.month, mode: flt.mode, noDouble: flt.noDouble, fee: flt.fee, full: SD.compare.fullEnd(SD.periods.today(), SD.periods.today(), ads.updatedAt), orderKeys, campBlock: M.campBlock });
      const redraw = () => draw();
      const flip = (key) => () => { flt[key] = !flt[key]; redraw(); };

      root.append(V.filterCard(
        V.fields(
          V.field('Tháng', V.select(months.map((m) => [m, U.monthVN(m)]), flt.month, (v) => { flt.month = v; redraw(); })),
          V.field('So với', V.select([['prev', 'Tháng trước'], ['yoy', 'Cùng kỳ năm trước']], flt.mode, (v) => { flt.mode = v; redraw(); }))),
        V.chipRow('Cách tính', [V.toggle('Loại ngày đôi', flt.noDouble, flip('noDouble'), 'Bỏ ngày 1/1, 2/2 … 12/12'), V.toggle('Gồm thuế, phí Meta', flt.fee, flip('fee'))], G.button(flt.month, redraw)),
        V.filterSum(`Tính đến ngày ${r.upto}/${flt.month.slice(5, 7)} (${r.upto}/${H.dim(flt.month)} ngày) · doanh thu sau giảm giá, trừ hoàn, gồm đơn tạm`)));
      const undo = G.undoBanner(redraw);
      if (undo) root.append(undo);
      root.append(...H.notes(r, { problem: problem || G.problem(), noDouble: flt.noDouble, mayEdit: !!S.perms.manageData }), H.kpis(r, { mode: flt.mode, style: gap }), h('div', { style: gap }, H.channelCard(r)));
      const past = M.monthly({ history: G.withShopee(history), days: ads.days, lines, block: 'all', orderKeys, campBlock: M.campBlock, end });
      if (past.length) root.append(h('div', { style: gap }, M.historyCard(past)));
    }

    draw();
    Promise.all([M.api.cached(), G.cached(), SD.daily.load()]).then(([kept]) => {
      ads = kept;
      draw();
      M.api.pull().then((doc) => { ads = doc; }, (e) => { problem = 'Chưa lấy được số quảng cáo mới: ' + e.message; })
        .then(G.pull)
        .then(() => { if (root.isConnected) draw(); });
      SD.daily.watch(root, () => { if (root.isConnected) draw(); });
      G.watch(root, draw);
    });
    return root;
  };
})();
