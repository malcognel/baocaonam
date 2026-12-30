/* Trang Marketing: chi tiêu quảng cáo Meta so với doanh thu đơn hàng, theo tháng và khối (Shopee, Social, Website). */
(function () {
  'use strict';
  const SD = window.SD;
  const M = SD.marketing;
  const H = SD.hub;
  const G = H.goals;
  const mer = (sale, spend) => (spend ? SD.u.dec1(sale / spend) + ' lần' : '–');
  const flt = { month: null, block: 'all', view: 'month' };
  const table = {}; // giữ thứ tự bảng chiến dịch khi vẽ lại
  let doc = null;
  let problem = null;
  let loading = false;

  (SD.views = SD.views || {})['d-marketing'] = (S) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const root = h('div');
    const gap = { marginTop: '14px' };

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
        lay.alert(V.banner('info', 'Chưa có số quảng cáo. Sau khi đặt token Meta trong Apps Script, bấm "Cập nhật ngay".'), h('div', { style: gap }, sync));
        return;
      }
      lay.alert(h('div', { style: { marginBottom: '14px' } }, M.todayCard(doc, draw)));
      const tab = ([id, name]) => V.chip(name, { on: flt.view === id, onClick: () => { flt.view = id; draw(); } });
      lay.filter(h('div', { style: { marginBottom: '10px' } }, V.chipRow('Xem', [['month', 'Cả tháng'], ['day', 'Theo ngày']].map(tab))));
      const chip = ([id, name]) => V.chip(name, { on: flt.block === id, onClick: () => { flt.block = id; draw(); } });
      if (flt.view === 'day') { root.append(...M.dayView({ doc, lines, block: flt.block, blockRow: V.chipRow('Khối', M.BLOCKS.map(chip), sync), redraw: draw, goals: G })); return; }
      const months = M.months(doc.days, lines);
      if (!months.includes(flt.month)) flt.month = months[0];
      const full = SD.compare.fullEnd(SD.periods.today(), SD.periods.today(), doc.updatedAt); // ngày đủ cuối cùng
      const view = M.build({ days: doc.days, lines, month: flt.month, block: flt.block, orderKeys: SD.orders.analysis.orderKeys, full });
      const past = M.monthly({ history: G.withShopee(doc.history), days: doc.days, lines, block: flt.block, orderKeys: SD.orders.analysis.orderKeys, campBlock: M.campBlock, end: view.end });
      const old = past.find((r) => r.m === flt.month && !r.daily); // tháng trước khi có số Meta theo ngày
      lay.filter(V.filterCard(
        V.fields(V.field('Tháng', V.select(months.map((m) => [m, U.monthVN(m)]), flt.month, (v) => { flt.month = v; draw(); }))),
        V.chipRow('Khối', M.BLOCKS.map(chip), sync, G.button(flt.month, draw)),
        V.filterSum(old ? `Số cả tháng ${U.monthVN(flt.month)} · chi phí quảng cáo lấy theo tháng từ file báo cáo` : `MTD tính đến ${U.dateVN(view.end)} · quảng cáo đến ${U.dateVN(view.adsEnd)} · đơn đến ${U.dateVN(view.salesEnd)} · kéo lúc ${U.dtVN(doc.updatedAt)}`)));

      const history = past.length ? h('div', { style: gap }, M.historyCard(past, G.ceiling)) : null;
      /* khối Tất cả: hàng thẻ và bảng Theo kênh có mục tiêu tháng; chọn một khối thì chỉ còn số của khối đó */
      const all = flt.block === 'all';
      if (all) {
        const r = H.report({ days: doc.days, history: doc.history || {}, lines, targets: G.items(), m: flt.month, mode: 'prev', noDouble: false, fee: false, full, orderKeys: SD.orders.analysis.orderKeys, campBlock: M.campBlock });
        const undo = G.undoBanner(draw);
        if (undo) lay.alert(undo);
        const inMonth = view.rows.filter((x) => x.d <= view.end);
        const spark = { spend: inMonth.map((x) => x.spend), cir: inMonth.map((x) => x.cir || 0) }; // doanh thu đã có biểu đồ theo ngày bên dưới
        lay.kpi(H.kpis(r, { mode: 'prev', style: gap, spark }));
        lay.alert(h('div', { style: gap }, H.notes(r, { problem: G.problem(), noDouble: false, mayEdit: !!S.perms.manageData })));
        lay.table(h('div', { style: gap }, H.channelCard(r)));
      }
      if (old) {
        if (all) { lay.kpi(V.kpiGrid(gap, V.kpi({ title: 'Số đơn', value: U.int(old.orders) }), V.kpi({ title: 'Chi phí mỗi đơn', value: U.short(old.cpo) }))); lay.table(history); return; }
        lay.kpi(V.kpiGrid(gap,
          V.kpi({ hero: true, title: 'Doanh thu thuần', value: U.short(old.sale), sub: U.vnd(old.sale) + ' đ' }),
          V.kpi({ title: 'Chi quảng cáo', value: U.short(old.spend), sub: U.vnd(old.spend) + ' đ, chưa gồm thuế và phí' }),
          V.kpi({ title: 'MER (doanh thu / chi)', value: mer(old.sale, old.spend) }),
          V.kpi({ title: 'CIR (chi tiêu / doanh thu)', value: U.pct0(old.cir, 2), sub: old.missing ? 'thiếu số Shopee Ads' : '' }),
          V.kpi({ title: 'Số đơn', value: U.int(old.orders) }),
          V.kpi({ title: 'Chi phí mỗi đơn', value: U.short(old.cpo) })));
        lay.table(history);
        return;
      }
      const t = view.total;
      /* so cùng những ngày đó của tháng trước; tháng trước chưa có số Meta theo ngày thì không so */
      const K = SD.compare;
      const range = view.end && view.end.startsWith(flt.month) ? K.prevRange(flt.month + '-01', view.end) : null;
      const before = range && M.between({ days: doc.days, lines, block: flt.block, orderKeys: SD.orders.analysis.orderKeys }, range.from, range.to);
      const vs = range ? `vs ${U.dateS(range.from)}–${U.dateS(range.to)}` : '';
      const soFar = view.rows.filter((r) => r.d <= view.end);
      const cmp = (key, invert, value = (x) => x[key]) => (before ? { delta: K.change(value(t), value(before)), invert, cmpText: vs } : {});
      const line = (key) => ({ spark: U.spark(soFar.map((r) => r[key] || 0)) });
      const perSpend = (x) => (x.spend ? x.sale / x.spend : null);
      lay.kpi(V.kpiGrid(gap,
        all ? null : [V.kpi(Object.assign({ hero: true, title: 'Doanh thu thuần', value: U.short(t.sale), sub: U.vnd(t.sale) + ' đ' }, cmp('sale'))),
        V.kpi(Object.assign({ title: 'Chi quảng cáo', value: U.short(t.spend), sub: U.vnd(t.spend) + ' đ' + (flt.block === 'shopee' ? ', quảng cáo Meta dẫn về Shopee' : '') }, cmp('spend', true), line('spend'))),
        V.kpi(Object.assign({ title: 'MER (doanh thu / chi)', value: mer(t.sale, t.spend) }, cmp('mer', false, perSpend))),
        V.kpi(Object.assign({ title: 'CIR (chi Meta / doanh thu)', value: U.pct0(t.cir, 2), sub: flt.block === 'shopee' ? 'chưa tính Shopee Ads' : '' }, cmp('cir', true), line('cir')))],
        V.kpi(Object.assign({ title: 'Số đơn', value: U.int(t.orders), sub: `${U.int(t.units)} sản phẩm` }, cmp('orders'), line('orders'))),
        V.kpi(Object.assign({ title: 'Chi phí mỗi đơn', value: U.short(t.cpo) }, cmp('cpo', true), line('cpo'))),
        V.kpi(Object.assign({ title: 'Tin nhắn từ quảng cáo', value: U.int(t.msgs), sub: t.cpmsg ? U.vnd(t.cpmsg) + ' đ mỗi tin' : '' }, cmp('msgs'), line('msgs')))));
      if (!view.rows.length) { lay.table(history); return; }

      const series = (label, key, color) => ({ type: 'bar', label, backgroundColor: color, data: view.rows.map((r) => Math.round(r[key])) });
      lay.chart(h('div', { style: gap }, V.card('Doanh thu và chi Meta theo ngày', 'Đường là CIR%, trục bên phải', U.chart({
        type: 'bar',
        data: { labels: view.rows.map((r) => U.dateS(r.d)), datasets: [
          series('Doanh thu', 'sale', '#7a6cff'), series('Chi Meta', 'spend', '#ffb26b'),
          { type: 'line', label: 'CIR%', borderColor: '#ec5fb4', backgroundColor: '#ec5fb4', yAxisID: 'pct', data: view.rows.map((r) => (r.cir === null ? null : Math.round(r.cir * 1000) / 10)) },
        ] },
        options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${c.dataset.yAxisID ? c.parsed.y + '%' : U.vnd(c.parsed.y) + ' đ'}` } } },
          scales: { y: { ticks: { callback: U.shortAxis } }, pct: { position: 'right', beginAtZero: true, grid: { display: false }, ticks: { callback: (v) => v + '%' } } } },
      }))));

      const social = flt.block === 'social';
      const metrics = [['Doanh thu', 'sale', U.vnd], ['Chi Meta', 'spend', U.vnd], ['CIR%', 'cir', (v) => U.pct0(v, 2)], ['Số đơn', 'orders', U.int], ['Sản phẩm', 'units', U.int],
        ['Trung bình mỗi đơn', 'aov', U.vnd], ['Chi phí mỗi đơn', 'cpo', U.vnd], ['Tin nhắn', 'msgs', U.int], ['Chi phí mỗi tin', 'cpmsg', U.vnd],
        social ? ['Tỷ lệ chốt (đơn / tin)', 'cr', (v) => U.pct0(v, 2)] : null, ['Lượt hiển thị', 'impr', U.int], ['Lượt bấm link', 'clicks', U.int], ['CTR', 'ctr', (v) => U.pct0(v, 2)]].filter(Boolean);
      const cell = (text) => h('td', { class: 'num' }, text);
      const A = M.advice;
      const ceil = G.ceiling(flt.month);
      const judge = (key, r) => (key === 'cir' ? A.cir(r.cir, ceil, 'day') : key === 'cpmsg' ? A.price(r.cpmsg, t.cpmsg, r.msgs) : null);
      const lower = ['spend', 'cir', 'cpo', 'cpmsg']; // các dòng này giảm là tốt
      const change = (key) => { const v = before ? K.change(t[key], before[key]) : undefined; return v === undefined ? '—' : U.delta(v, { invert: lower.includes(key) }); };
      lay.table(h('div', { style: gap }, V.card('Theo ngày', 'Cuộn ngang để xem hết tháng' + (before ? ` · Δ ${vs}` : ''), U.sheet.table(
        [['Chỉ số'], ['MTD', true], ['Δ tháng trước', true], ['Diễn biến'], ...view.rows.map((r) => [U.dateS(r.d), true])],
        metrics.map(([label, key, fmt]) => h('tr', null, h('td', null, label), cell(fmt(t[key])), cell(change(key)), h('td', null, U.spark(soFar.map((r) => r[key] || 0))), view.rows.map((r) => cell(U.tip(fmt(r[key]), judge(key, r)))))),
        null, 'matrix'))));

      /* chỉ chấm giá tin nhắn cho chiến dịch có mục tiêu nhắn tin (biết được với các bài trong 14 ngày gần đây) */
      const rows = M.campaigns({ days: doc.days, month: flt.month, block: flt.block, end: view.end });
      const msgGoal = new Set(Object.values((doc.ads && doc.ads.info) || {}).filter((i) => M.goalOf(i.objective) === 'msgs').map((i) => i.campaign));
      const chats = rows.filter((c) => msgGoal.has(c.name));
      const mean = chats.reduce((a, c) => a + c.msgs, 0) ? chats.reduce((a, c) => a + c.spend, 0) / chats.reduce((a, c) => a + c.msgs, 0) : null;
      const past2 = before ? new Map(M.campaigns({ days: doc.days, month: range.from.slice(0, 7), block: flt.block, end: range.to }).map((c) => [c.name, c])) : null;
      /* số bài còn chạy của từng chiến dịch; chỉ biết với các bài trong 14 ngày gần đây */
      const running = new Map();
      if (doc.ads) {
        const state = M.runState(doc.ads, SD.periods.today());
        for (const [id, i] of Object.entries(doc.ads.info)) if (state(id) === 'on') running.set(i.campaign, (running.get(i.campaign) || 0) + 1);
      }
      const daily = new Map(rows.map((c) => [c.name, []]));
      soFar.forEach((r, i) => (doc.days[r.d] || []).forEach(([name, spend]) => { const list = daily.get(name); if (list) list[i] = (list[i] || 0) + spend; }));
      const delta = (k, label, key, invert) => K.deltaCol(k, label, (r) => K.change(r[key], past2.get(r.name) ? past2.get(r.name)[key] : 0), invert ? { fmt: (v) => (v === '' ? '—' : U.delta(v, { invert: true })) } : undefined);
      lay.table(h('div', { style: gap }, V.card('Theo chiến dịch', 'Cộng từ đầu tháng đến ngày tính MTD' + (before ? ` · Δ ${vs}` : ''), U.dataTable({
        rows, state: table, sort: { k: 'spend', dir: 'desc' }, cols: [
          { k: 'name', label: 'Chiến dịch', get: (r) => r.name, cls: 'wrap' },
          { k: 'block', label: 'Khối', get: (r) => (r.block === 'shopee' ? 'Shopee' : 'Social') },
          ...(doc.ads ? [{ k: 'running', label: 'Bài đang chạy', num: true, get: (r) => running.get(r.name) || 0, fmt: (v) => (v ? U.int(v) : h('span', { class: 'dl flat' }, 'Không chạy')) }] : []),
          { k: 'spend', label: 'Chi Meta', num: true, get: (r) => r.spend, fmt: U.vnd },
          { k: 'msgs', label: 'Tin nhắn', num: true, get: (r) => r.msgs, fmt: U.int },
          { k: 'cpmsg', label: 'Chi phí mỗi tin', num: true, sum: false, get: (r) => r.cpmsg, fmt: (v, r) => (v === null || v === undefined ? '–' : U.tip(U.vnd(v), r && msgGoal.has(r.name) ? A.price(v, mean, r.msgs) : null)) },
          { k: 'clicks', label: 'Bấm link', num: true, get: (r) => r.clicks, fmt: U.int },
          { k: 'ctr', label: 'CTR', num: true, sum: false, get: (r) => r.ctr, fmt: (v) => U.pct0(v, 2) },
          ...(past2 ? [delta('dspend', 'Δ chi', 'spend', true), delta('dmsgs', 'Δ tin nhắn', 'msgs')] : []),
          K.sparkCol('Chi theo ngày', (r) => Array.from(soFar, (_, i) => (daily.get(r.name) || [])[i] || 0)),
        ] }).el)));
      lay.table(history);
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
  };
})();
