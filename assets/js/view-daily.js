/* Doanh số Online: Tổng quan, Sản phẩm, Đơn hàng. Đọc file và gộp đơn nằm ở orders/model.js. */
(function (root) {
  'use strict';
  const SD = root.SD;

  const { h } = SD.u;
  const U = SD.u;
  const V = SD.vc;
  const D = SD.data;
  const { flatten, isCancel, isDraft } = SD.daily;

  const COLORS = { Shopee: '#ffb26b', Facebook: '#7a6cff', Website: '#3fc1c9', Zalo: '#ec5fb4', Instagram: '#a78bfa', TikTok: '#34c27a' };
  const color = (c) => COLORS[c] || '#a3a8c7';
  const gap = { marginTop: '14px' };
  const flt = { preset: 'last', from: null, to: null, ch: 'all', st: 'live' };
  const STATUS = { live: ['Trừ đơn hủy', (l) => !isCancel(l.st)], sure: ['Trừ đơn hủy và đơn tạm', (l) => !isCancel(l.st) && !isDraft(l.st)], done: ['Chỉ đơn hoàn thành', (l) => /hoàn thành/i.test(l.st)], draft: ['Chỉ đơn tạm', (l) => isDraft(l.st)], all: ['Tất cả', () => true] };
  let store = null;
  /* đơn đã nhập: một bản trong bộ nhớ, dùng chung cho trang báo cáo và trang nhập */
  SD.daily.cached = () => store;
  SD.daily.set = (next) => { store = next; };
  SD.daily.load = () => (store ? Promise.resolve(store) : D.loadOrders().then((x) => (store = x)));
  SD.daily.save = async (next) => { await D.saveOrders(next); store = next; };

  const sum = (list, k) => list.reduce((a, x) => a + x[k], 0);
  const orderCount = (list) => new Set(list.map((l) => l.key)).size;
  const group = (list, keyFn) => {
    const m = new Map();
    list.forEach((l) => { const k = keyFn(l); if (!m.has(k)) m.set(k, []); m.get(k).push(l); });
    return [...m.entries()].map(([key, ls]) => ({ key, ls, orders: orderCount(ls), q: sum(ls, 'q'), gross: sum(ls, 'gross'), disc: sum(ls, 'disc') + sum(ls, 'voucher'), net: sum(ls, 'net') }));
  };

  SD.views = SD.views || {};
  /* kind: overview | products | orders */
  const page = (kind) => (S) => {
    const rootEl = h('div');
    const goods = kind === 'products' ? SD.products.section({ host: rootEl, may: S.perms.products }) : null;
    const sheet = kind === 'orders' ? SD.orders.section({ may: S.perms.orders, redraw: () => draw() }) : null;
    const csv = (name) => (S.perms.orders.export ? name : null); // xuất file: theo quyền
    const draw = () => {
      U.destroyCharts();
      rootEl.replaceChildren();
      const note = SD.daily.syncNote();
      if (note) rootEl.append(note);
      const all = flatten(store.orders, store.edits);
      if (!all.length && goods) { goods.setSales([]); rootEl.append(goods.el); return; }
      if (!all.length && sheet) { sheet.setKeys(new Set()); rootEl.append(sheet.el); return; }
      if (!all.length) { rootEl.append(V.banner('info', h('span', null, 'Chưa có đơn hàng nào. ', S.perms.orders.import ? h('a', { href: '#d-import' }, 'Nhập đơn hàng') : null))); return; }
      const days = [...new Set(all.map((l) => l.d))].sort();
      const last = days[days.length - 1];
      if (flt.preset === 'day') { flt.from = flt.to = last; }
      if (flt.preset === 'd7' || flt.preset === 'd14') { flt.to = last; flt.from = new Date(Date.parse(last + 'T12:00:00Z') - (Number(flt.preset.slice(1)) - 1) * 86400000).toISOString().slice(0, 10); }
      if (flt.preset === 'last') { flt.from = last.slice(0, 8) + '01'; flt.to = last; }
      if (flt.preset === 'all') { flt.from = days[0]; flt.to = last; }
      const quick = SD.periods.range(flt.preset);
      if (quick) { flt.from = quick.from; flt.to = quick.to; }
      const channels = group(all, (l) => l.ch).sort((a, b) => b.net - a.net).map((x) => x.key);
      if (flt.ch !== 'all' && !channels.includes(flt.ch)) flt.ch = 'all';
      const ch = goods ? 'all' : flt.ch; // hàng hóa dùng chung mọi kênh: trang Sản phẩm không lọc kênh
      const inRange = all.filter((l) => l.d >= flt.from && l.d <= flt.to && (ch === 'all' || l.ch === ch));
      const list = inRange.filter(STATUS[flt.st][1]);

      const dateInput = (key) => V.dateInput(flt[key], (v) => { flt.preset = 'custom'; flt[key] = v; if (flt.from > flt.to) flt[key === 'from' ? 'to' : 'from'] = v; draw(); });
      const chip = (v, name) => V.chip(name, { on: flt.ch === v, dot: v === 'all' ? null : color(v), onClick: () => { flt.ch = v; draw(); } });
      const dirty = flt.preset !== 'last' || ch !== 'all' || flt.st !== 'live';
      const clear = dirty ? V.clearBtn(() => { flt.preset = 'last'; flt.st = 'live'; if (!goods) flt.ch = 'all'; draw(); }) : null;
      rootEl.append(V.filterCard(
        V.fields(
          V.field('Kỳ', V.periodSelect(['last', ...SD.periods.LIST.map(([k]) => k), 'day', 'd7', 'd14', 'all', 'custom'], flt.preset, (v) => { flt.preset = v; draw(); })),
          V.field('Từ ngày', dateInput('from'), { tag: 'div' }),
          V.field('Đến ngày', dateInput('to'), { tag: 'div' }),
          V.field('Trạng thái', V.select(Object.entries(STATUS).map(([v, s]) => [v, s[0]]), flt.st, (v) => { flt.st = v; draw(); }))),
        goods ? clear && V.chipRow(null, clear) : V.chipRow('Kênh', chip('all', 'Tất cả'), channels.map((c) => chip(c, c)), clear)));

      const empty = () => rootEl.append(h('div', { style: gap }, V.banner('info', 'Không có đơn nào trong kỳ và bộ lọc đang chọn.')));
      const money = [
        { k: 'orders', label: 'Số đơn', num: true, get: (r) => r.orders, fmt: U.int },
        { k: 'q', label: 'SL', num: true, get: (r) => r.q, fmt: U.int },
        { k: 'gross', label: 'Tiền hàng', num: true, get: (r) => r.gross, fmt: U.vnd },
        { k: 'disc', label: 'Giảm giá', num: true, get: (r) => r.disc, fmt: U.vnd },
        { k: 'net', label: 'Doanh thu', num: true, get: (r) => r.net, fmt: U.vnd },
      ];

      if (goods) { goods.setSales(list); rootEl.append(h('div', { style: gap }, goods.el)); return; }
      if (sheet) { sheet.setKeys(new Set(list.map((l) => l.key))); rootEl.append(h('div', { style: gap }, sheet.el)); return; }

      const net = sum(list, 'net'), n = orderCount(list), draft = inRange.filter((l) => isDraft(l.st));
      const disc = sum(list, 'disc') + sum(list, 'voucher'), gross = sum(list, 'gross');
      rootEl.append(V.kpiGrid(gap,
        V.kpi({ hero: true, title: 'Doanh thu sau giảm giá', value: U.short(net), sub: U.vnd(net) + ' đ' }),
        V.kpi({ title: 'Số đơn', value: U.int(n), sub: `${U.int(sum(list, 'q'))} sản phẩm` }),
        V.kpi({ title: 'Trung bình mỗi đơn', value: n ? U.short(net / n) : '–' }),
        V.kpi({ title: 'Giảm giá', value: U.short(disc), sub: gross ? U.pct0(disc / gross) + ' tiền hàng' : '' }),
        V.kpi({ title: 'Đơn tạm trong kỳ', value: U.int(orderCount(draft)), sub: U.short(sum(draft, 'net')) + (flt.st === 'sure' || flt.st === 'done' ? ' · chưa tính' : ' · có trong tổng') })));
      if (!list.length) { empty(); return; }

      /* biểu đồ */
      /* đủ mọi ngày từ đơn đầu đến đơn cuối trong kỳ, ngày không bán hiện số 0 */
      const sold = [...new Set(list.map((l) => l.d))].sort();
      const shownDays = [];
      for (let t = Date.parse(sold[0] + 'T12:00:00Z'); t <= Date.parse(sold[sold.length - 1] + 'T12:00:00Z'); t += 86400000) shownDays.push(new Date(t).toISOString().slice(0, 10));
      const shownCh = channels.filter((c) => list.some((l) => l.ch === c));
      const byCh = group(list, (l) => l.ch).sort((a, b) => b.net - a.net);
      rootEl.append(h('div', { class: 'grid g21', style: gap },
        V.card('Doanh thu theo ngày', 'Sau giảm giá, chia theo kênh', U.chart({
          type: 'bar',
          data: { labels: shownDays.map(U.dateS), datasets: shownCh.map((c) => ({ label: c, backgroundColor: color(c), data: shownDays.map((d) => Math.round(sum(list.filter((l) => l.d === d && l.ch === c), 'net'))) })) },
          options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: U.moneyTip }, scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: U.shortAxis } } } },
        })),
        V.card('Cơ cấu theo kênh', null, U.chart({
          type: 'doughnut',
          data: { labels: byCh.map((x) => x.key), datasets: [{ data: byCh.map((x) => Math.round(x.net)), backgroundColor: byCh.map((x) => color(x.key)) }] },
          options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${U.vnd(c.parsed)} đ (${U.pct0(net ? c.parsed / net : 0)})` } } } },
        }))));

      /* bấm một dòng: danh sách đơn đứng sau dòng đó */
      const orderList = (title, r) => {
        const keys = new Set(r.ls.map((l) => l.key));
        SD.orders.listPopup({ title, may: S.perms.orders, rows: SD.daily.orderRows(SD.dailyEdits.apply(store.orders, store.edits)).filter((o) => keys.has(o.key)) });
      };
      rootEl.append(h('div', { class: 'grid g2', style: gap },
        V.card('Theo ngày', 'Bấm một dòng để xem danh sách đơn', U.dataTable({ rows: group(list, (l) => l.d), sort: { k: 'key', dir: 'desc' }, pageSize: 10, csv: csv('ban-hang-theo-ngay'), onRow: (r) => orderList('Đơn ngày ' + U.dateVN(r.key), r),
          cols: [{ k: 'key', label: 'Ngày', get: (r) => r.key, fmt: U.dateVN }, ...money] }).el),
        V.card('Theo kênh', 'Bấm một dòng để xem danh sách đơn', U.dataTable({ rows: byCh, sort: { k: 'net', dir: 'desc' }, pageSize: 10, csv: csv('ban-hang-theo-kenh'), onRow: (r) => orderList('Đơn kênh ' + r.key, r),
          cols: [{ k: 'key', label: 'Kênh', get: (r) => r.key }, ...money] }).el)));
    };

    if (store) draw();
    else {
      rootEl.append(V.banner('info', 'Đang mở dữ liệu đã nhập…'));
      SD.daily.load().then(() => { if (rootEl.isConnected) draw(); });
    }
    SD.daily.watch(rootEl, (remote) => { if (remote && sheet) sheet.reset(); if (rootEl.isConnected) draw(); }); // máy khác vừa đổi thì bỏ Hoàn tác cũ
    return rootEl;
  };
  SD.views.daily = page('overview');
  SD.views['d-products'] = page('products');
  SD.views['d-orders'] = page('orders');
})(typeof window !== 'undefined' ? window : globalThis);
