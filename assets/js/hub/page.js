/* Trang Executive Ads Hub (Doanh số Online): một màn cho người điều hành. Công thức ở hub/model.js. */
(function () {
  'use strict';
  const SD = window.SD;
  const H = SD.hub;
  const flt = { month: null, mode: 'prev', noDouble: false, fee: false };
  const COLOR = { ok: 'up', near: 'near', miss: 'down', unknown: 'flat' };
  /* doanh thu càng cao càng tốt; ngân sách, CIR là mức trần */
  const WORDS = {
    revenue: { ok: 'Đạt', near: 'Gần đạt', miss: 'Chưa đạt', unknown: 'Chưa đủ số' },
    limit: { ok: 'Trong mức', near: 'Hơi vượt', miss: 'Vượt', unknown: 'Chưa đủ số' },
  };
  let undo = null; // { message, changes }

  (SD.views = SD.views || {})['d-hub'] = (S) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const M = SD.marketing;
    const mayEdit = !!S.perms.manageData;
    const store = () => SD.cloudStore.store('targets');
    const root = h('div');
    const gap = { marginTop: '14px' };
    let ads = null;
    let goals = SD.cloudStore.empty();
    let problem = null;

    const badge = (state, kind = 'limit') => (state ? h('span', { class: 'dl ' + COLOR[state] }, WORDS[kind][state]) : null);
    const money = (v) => (v === null ? '–' : U.short(v));

    async function commit(changes, message) {
      const back = SD.cloudStore.inverse(goals, changes);
      try {
        goals = await store().save(changes);
        undo = message ? { message, changes: back } : null;
      } catch (e) { U.toast('Chưa lưu được: ' + e.message, 7000); }
      draw();
    }

    function kpis(r) {
      const { cur, goal, lights, delta } = r;
      const cmpText = flt.mode === 'yoy' ? 'so cùng kỳ năm trước' : 'so tháng trước';
      const sub = (state, text, kind) => (text ? h('span', null, badge(state, kind), ' ' + text) : undefined);
      const card = (title, value, change, text, extra) => V.kpi(Object.assign({ title, value, sub: text }, change === undefined ? null : { delta: change, cmpText }, extra));
      return V.kpiGrid(gap,
        card('Doanh thu thuần', U.short(cur.sales), delta.sales, sub(lights.revenue, goal.revenue ? 'mục tiêu ' + U.short(goal.revenue) : U.int(cur.orders) + ' đơn', 'revenue'), { hero: true }),
        card('Chi quảng cáo', money(cur.spend), delta.spend, sub(lights.budget, goal.budget ? 'ngân sách ' + U.short(goal.budget) : ''), { invert: true }),
        card('MER (doanh thu / chi)', r.mer === null ? '–' : U.dec1(r.mer) + ' lần', undefined, undefined),
        card('CIR (chi / doanh thu)', r.cir === null ? '–' : U.pct0(r.cir, 2), delta.cir, sub(lights.cir, goal.cir ? 'trần ' + goal.cir + '%' : ''), { invert: true }));
    }

    function channelCard(r) {
      const head = [['Kênh'], ['Doanh thu', true], ['Số đơn', true], ['Chi Meta', true], ['Shopee Ads', true], ['CIR', true], ['CPM Meta', true], ['CPC Meta', true]];
      const num = (text) => h('td', { class: 'num' }, text);
      const opt = (v, fmt) => (v === null ? '–' : fmt(v));
      const rows = r.channels.map((c) => h('tr', null, h('td', null, c.name, ' ', badge(c.cir === null || !r.goal.cir ? null : H.light('cir', c.cir, r.goal.cir / 100, 1, c.missing))),
        num(U.vnd(c.sales)), num(U.int(c.orders)), num(opt(c.meta, U.vnd)), num(c.shopeeAds === null ? (c.missing ? 'chưa nhập' : '–') : U.vnd(c.shopeeAds)),
        num(opt(c.cir, (v) => U.pct0(v, 2) + (c.missing ? ' *' : ''))), num(opt(c.cpm, U.vnd)), num(opt(c.cpc, U.vnd))));
      return V.card('Theo kênh', 'Chi Meta ở dòng Shopee là quảng cáo Facebook, Instagram dẫn về Shopee, không phải Shopee Ads. Dấu * là còn thiếu Shopee Ads nên CIR thấp hơn thực tế', U.sheet.table(head, rows));
    }

    function notes(r) {
      const { cur } = r;
      const list = [];
      if (problem) list.push(['warn', problem]);
      if (cur.spend === null) list.push(['info', 'Tháng này không có số quảng cáo để tính' + (flt.noDouble ? ': chỉ có số cả tháng nên không loại được ngày đôi.' : '.')]);
      else if (cur.missingShopee) list.push(['warn', 'Chưa có số Shopee Ads của tháng này nên chi và CIR thấp hơn thực tế.' + (mayEdit ? ' Nhập ở nút "Mục tiêu tháng".' : '')]);
      if (cur.feeMissing) list.push(['warn', 'Chưa biết % thuế và phí của tháng này nên chưa cộng.']);
      else if (r.prev.feeMissing) list.push(['info', 'Kỳ so sánh chưa có % thuế và phí nên không so chi và CIR.']);
      if (flt.noDouble && cur.shopeeAds) list.push(['info', 'Shopee Ads là số cả tháng nên chưa loại được ngày đôi.']);
      if (cur.monthly) list.push(['info', 'Tháng này chỉ có chi Meta cả tháng, tính hết vào Facebook, Instagram.']);
      if (!r.whole && r.delta.spend !== undefined) list.push(['info', 'Tháng chưa hết: phần so chi và CIR chỉ tính Meta, cùng số ngày.']);
      return list.map(([kind, text]) => V.banner(kind, text));
    }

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
      const targets = goals.items;
      const orderKeys = SD.orders.analysis.orderKeys;
      const r = H.report({ days: ads.days, history, lines, targets, m: flt.month, mode: flt.mode, noDouble: flt.noDouble, fee: flt.fee, orderKeys, campBlock: M.campBlock });
      const redraw = () => draw();
      const flip = (key) => () => { flt[key] = !flt[key]; redraw(); };
      const edit = mayEdit ? U.btn('edit', 'Mục tiêu tháng', () => H.form({
        month: flt.month, value: targets[flt.month],
        onSave: (record) => commit({ [flt.month]: record }, 'Đã lưu mục tiêu tháng ' + U.monthVN(flt.month)),
      })) : null;

      root.append(V.filterCard(
        V.fields(
          V.field('Tháng', V.select(months.map((m) => [m, U.monthVN(m)]), flt.month, (v) => { flt.month = v; redraw(); })),
          V.field('So với', V.select([['prev', 'Tháng trước'], ['yoy', 'Cùng kỳ năm trước']], flt.mode, (v) => { flt.mode = v; redraw(); }))),
        V.chipRow('Cách tính', [V.toggle('Loại ngày đôi', flt.noDouble, flip('noDouble'), 'Bỏ ngày 1/1, 2/2 … 12/12'), V.toggle('Gồm thuế, phí Meta', flt.fee, flip('fee'))], edit),
        V.filterSum(`Tính đến ngày ${r.upto}/${flt.month.slice(5, 7)} (${r.upto}/${H.dim(flt.month)} ngày) · doanh thu sau giảm giá, trừ hoàn, gồm đơn tạm`)));
      if (undo) root.append(V.undoBanner([undo.message], () => { const u = undo; undo = null; commit(u.changes, ''); }));
      root.append(...notes(r), kpis(r), h('div', { style: gap }, channelCard(r)));
      if (M.todayCard && ads.ads) root.append(h('div', { style: gap }, M.todayCard(ads, redraw)));
      const merged = Object.assign({}, history); // bảng lịch sử cũng tính số Shopee Ads đã nhập ở Mục tiêu tháng
      for (const [m, t] of Object.entries(targets)) if (t.shopee !== undefined) merged[m] = Object.assign({}, merged[m], { shopee: t.shopee });
      const past = M.monthly({ history: merged, days: ads.days, lines, block: 'all', orderKeys, campBlock: M.campBlock, end });
      if (past.length) root.append(h('div', { style: gap }, M.historyCard(past)));
    }

    draw();
    Promise.all([M.api.cached(), store().cached(), SD.daily.load()]).then(([kept, keptGoals]) => {
      ads = kept; goals = keptGoals;
      draw();
      M.api.pull().then((doc) => { ads = doc; }, (e) => { problem = 'Chưa lấy được số quảng cáo mới: ' + e.message; })
        .then(() => store().pull().then((doc) => { goals = doc; }, (e) => { problem = 'Chưa lấy được mục tiêu tháng: ' + e.message; }))
        .then(() => { if (root.isConnected) draw(); });
      SD.daily.watch(root, () => { if (root.isConnected) draw(); });
      SD.live.watch('targets', root, async () => { goals = await store().pull(); draw(); });
    });
    return root;
  };
})();
