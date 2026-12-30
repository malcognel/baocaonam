/* Trang Marketing: chi tiêu quảng cáo Meta so với doanh thu đơn hàng. Hai tab như mọi trang: Theo kỳ (month.js), Theo ngày (day.js).
   File này chỉ lo tải số, bộ lọc và chọn tab. */
(function () {
  'use strict';
  const SD = window.SD;
  const M = SD.marketing;
  const G = SD.hub.goals;
  const flt = { month: null, block: 'all', mode: 'prev' };
  let doc = null;
  let problem = null;
  let loading = false;

  function view(S, tab) {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const root = h('div');

    const draw = () => {
      if (!doc || !SD.daily.cached()) { root.replaceChildren(V.banner('info', 'Đang lấy số quảng cáo và đơn hàng…')); return; }
      U.destroyCharts();
      root.replaceChildren();
      const lay = V.page(root);
      const note = SD.daily.syncNote();
      if (note) lay.alert(note);
      if (problem) lay.alert(V.banner('err', problem));
      const store = SD.daily.cached();
      const lines = SD.daily.flatten(store.orders, store.edits).filter((l) => !SD.daily.dropped(l));
      const sync = SD.data.getSettings().cloudRole === 'view' ? null : h('button', { class: 'btn', disabled: loading, onclick: () => load(M.api.sync) }, U.ico('down'), loading ? ' Đang cập nhật…' : ' Cập nhật ngay');
      if (!Object.keys(doc.days).length) {
        lay.alert(V.banner('info', 'Chưa có số quảng cáo. Sau khi đặt token Meta trong Apps Script, bấm "Cập nhật ngay".'), h('div', { style: { marginTop: '14px' } }, sync));
        return;
      }
      /* ngày cuối đã đủ cả đơn lẫn quảng cáo */
      const ordersAt = (store.files || []).map((f) => f.at).sort().pop();
      const full = M.insight.fullDay(SD.periods.today(), ordersAt, doc.updatedAt);
      const chip = ([id, name]) => V.chip(name, { on: flt.block === id, onClick: () => { flt.block = id; draw(); } });
      const today = M.todayCard(doc, draw);
      if (tab === 'day') { M.dayView({ S, doc, lines, block: flt.block, blockRow: V.chipRow('Khối', M.BLOCKS.map(chip), sync), redraw: draw, goals: G, lay, full, ordersAt, today }); return; }
      const months = M.months(doc.days, lines);
      if (!months.includes(flt.month)) flt.month = months.find((m) => m <= full.slice(0, 7)) || months[0];
      const now = SD.periods.today().slice(0, 7);
      const name = (m) => (m === now ? 'Tháng này · ' : m === SD.hub.shift(now, -1) ? 'Tháng trước · ' : '') + U.monthVN(m);
      lay.filter(V.filterCard(
        V.fields(
          V.field('Kỳ', V.select(months.map((m) => [m, name(m)]), flt.month, (v) => { flt.month = v; draw(); })),
          V.field('So với', V.select([['prev', 'Tháng trước'], ['yoy', 'Cùng kỳ năm trước']], flt.mode, (v) => { flt.mode = v; draw(); }))),
        V.chipRow('Khối', M.BLOCKS.map(chip), sync, G.button(flt.month, draw)),
        V.filterSum(`Số đủ đến ${U.dateVN(full)}, tháng chưa hết thì so cùng số ngày · quảng cáo kéo lúc ${U.dtVN(doc.updatedAt)}${ordersAt ? ' · đơn nhập lúc ' + U.dtVN(ordersAt) : ''}`)));
      M.monthView({ doc, lines, month: flt.month, block: flt.block, mode: flt.mode, full, lay, goals: G, redraw: draw, today });
    };

    /* get: M.api.pull hoặc M.api.sync. Lỗi thì giữ số đang có và báo ở đầu trang */
    async function load(get) {
      loading = true; problem = null; draw();
      try { doc = await get(); } catch (e) { problem = 'Chưa lấy được số quảng cáo: ' + e.message; }
      loading = false;
      if (root.isConnected) draw();
    }

    draw();
    Promise.all([M.api.cached(), SD.daily.load(), G.cached(), M.tags.cached()]).then(([kept]) => {
      doc = doc || kept;
      draw();
      load(M.api.pull);
      G.pull().then(() => { if (root.isConnected) draw(); });
      G.watch(root, draw);
      M.tags.pull().then(() => { if (root.isConnected) draw(); });
      M.tags.watch(root, draw);
      SD.daily.watch(root, () => { if (root.isConnected) draw(); });
    });
    return root;
  }

  SD.views = SD.views || {};
  SD.views['d-marketing'] = (S) => view(S, 'month');
  SD.views['d-marketing-day'] = (S) => view(S, 'day');
})();
