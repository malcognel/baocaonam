/* Doanh số Online · tab Theo ngày: một ngày đông hay vắng, so với mốc, bán gì, bán giờ nào, thời vụ.
   Kênh và trạng thái dùng chung bộ lọc với tab Theo kỳ (SD.daily.flt); hình và bảng dùng chung SD.tday */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;
  const DM = SD.dayModel;
  const S_ = SD.dayStats;
  const gap = { marginTop: '14px' };
  let base_ = 'avg7';

  SD.views['daily-day'] = (S) => {
    const root = h('div');
    const csv = (name) => (S.perms.orders.export ? name : null);
    const draw = () => {
      const NS = SD.tday, D = SD.daily, flt = D.flt, store = D.cached();
      U.destroyCharts();
      root.replaceChildren();
      const lay = V.page(root);
      const note = D.syncNote();
      if (note) lay.alert(note);
      const all = D.reportLines(store.orders, store.edits);
      if (!all.length) { lay.alert(V.banner('info', h('span', null, 'Chưa có đơn hàng nào. ', S.perms.orders.import ? h('a', { href: '#d-import' }, 'Nhập đơn hàng') : null))); return; }
      const channels = SD.orders.analysis.group(all, (l) => l.ch).sort((a, b) => b.net - a.net).map((x) => x.key);
      flt.ch = flt.ch.filter((c) => channels.includes(c));
      const today = NS.today();
      const lines = all.filter((l) => !flt.ch.length || flt.ch.includes(l.ch)).filter(D.STATUS[flt.st][1]);
      const days = SD.onlineDay.build(lines, today);
      const filters = (pick) => lay.filter(V.dayCard(Object.assign({ base: base_, onBase: (k) => { base_ = k; draw(); } }, pick),
        V.chipRow('Kênh', ...['all', ...channels].map((c) => V.chip(c === 'all' ? 'Tất cả' : c, { on: c === 'all' ? !flt.ch.length : flt.ch.includes(c), dot: c === 'all' ? null : D.color(c), onClick: () => { flt.ch = c === 'all' ? [] : SD.pickList(flt.ch, c, channels); draw(); } })),
          h('span', { class: 'sfpair' }, V.lbl('Trạng thái'), V.select(Object.entries(D.STATUS).map(([v, s]) => [v, s[0]]), flt.st, (v) => { flt.st = v; draw(); })))));
      if (!days.length) { filters(); lay.alert(V.banner('info', 'Không có đơn nào với kênh và trạng thái đang chọn.')); return; }

      const picked = days.some((x) => x.d === S.dayPick.daily);
      const shown = picked ? S.dayPick.daily : S_.current(days, today, (x) => x.n);
      const day = days.find((x) => x.d === shown);
      const go = (d) => { S.dayPick.daily = d; draw(); };
      filters({ dates: days.map((x) => x.d), day: day.d, onDay: go });
      lay.alert(V.staleDay(day.d, today, picked));
      if (day.partial) lay.alert(V.banner('warn', h('b', null, U.dateVN(day.d) + ' chưa hết ngày: '), 'đừng so với ngày đã bán xong.'));

      const list = DM.baseDays(days, day.d, base_);
      const baseName = NS.baseName(list, base_);
      const avg = (get) => (list.length ? list.reduce((a, x) => a + get(x), 0) / list.length : null);
      const vs = (v, b) => (list.length && b !== null && !day.partial ? { delta: C.pct(v, b), cmpText: 'vs ' + baseName } : {});
      const listOrders = (title, keys) => SD.orders.listPopup({ title, may: S.perms.orders, rows: D.orderRows(SD.dailyEdits.apply(store.orders, store.edits)).filter((o) => keys.has(o.key)) });
      const before_ = new Set(list.map((x) => x.d));
      const picks = { lines: lines.filter((l) => l.d === day.d), base: list.length ? lines.filter((l) => before_.has(l.d)) : null, div: list.length, baseName, partial: day.partial, hours: day.hours, open: listOrders,
        note: `Ngày ${U.dateVN(day.d)}, ${flt.ch.length ? 'kênh ' + flt.ch.join(' + ') : 'mọi kênh'}, trạng thái: ${D.STATUS[flt.st][0]}. ${D.vatNote()}` };
      const kpi = (title, get, fmt, key, more) => SD.drill.kpi(Object.assign({ title, value: fmt(get(day)) }, vs(get(day), avg(get)), more), () => Object.assign(SD.dailyDrill.build(picks, key), { reports: (l) => reports(l, (d) => { SD.drill.closeAll(); go(d); }) }));
      const series = days.map((x) => ({ d: x.d, v: x.v, partial: x.partial, ch: x.ch }));
      const open = () => listOrders('Đơn ' + U.dateVN(day.d), day.keys);
      const opt = { note: `Đơn hàng Online, sau giảm giá, ${SD.vat.word()}.`, onDay: go };
      lay.kpi(V.kpiGrid({},
        kpi(`Doanh thu sau giảm giá (${SD.vat.word()}) · ` + U.dateVN(day.d), (x) => x.v, U.short, 'net', { hero: true, sub: U.vnd(day.v) + ' đ' }),
        NS.levelKpi(series, day.d, day.partial, opt),
        kpi('Số đơn', (x) => x.n, U.int, 'orders'),
        kpi('Trung bình mỗi đơn', (x) => (x.n ? x.v / x.n : 0), U.short, 'aov'),
        kpi('Số lượng bán', (x) => x.q, U.int, 'q'),
        kpi('Giảm giá', (x) => x.disc, U.short, 'disc', { invert: true }),
        NS.weekKpis(series, day.d, day.partial, opt)),
        day.n ? h('button', { class: 'btn', style: gap, onclick: open }, U.ico('search'), ` Xem ${U.int(day.n)} đơn trong ngày`) : null);

      reports(lay, go);

      /* mọi khối báo cáo của ngày; popup chi tiết gọi lại đúng hàm này */
      function reports(lay, go) {
        const stack = (flt.ch.length ? channels.filter((c) => flt.ch.includes(c)) : channels).map((c) => ({ k: c, name: c, color: D.color(c) }));
        /* bán gì đứng đầu (xếp vào chart vì khung trang đặt lay.table sau biểu đồ) */
        const names = new Map();
        for (const x of [day, ...list]) for (const [sku, o] of x.items) names.set(sku, o.name);
        const items = NS.merge('', day.items, list.map((x) => ({ q: 0, r: 0, n: 0, bySku: x.items })), (sku) => ({ name: names.get(sku) || sku }));
        const last = days.find((x) => x.d === NS.lastYear(day.d));
        const ly = last ? [...last.items.values()] : null;
        lay.chart(h('div', { style: gap }, NS.itemTable(day.d, items, ly, { partial: day.partial, hide: ['chain', 'group'], csv: csv('online-ban-ngay-' + day.d),
          open: (codes, x) => listOrders(x.name + ' · ' + U.dateVN(day.d), new Set(picks.lines.filter((l) => codes.includes(l.sku)).map((l) => l.key))) })));
        lay.chart(h('div', { style: gap }, NS.recent({ all: series, series, day: day.d, stack, onDay: go })),
          h('div', { class: 'grid g21', style: gap }, NS.season({ series, day: day.d }), NS.week({ series, day: day.d })));

        const movers = list.length ? NS.movers(items.filter((x) => x.dr !== null), baseName) : null;
        if (movers) lay.chart(h('div', { style: gap }, movers));

        const before = days.filter((x) => x.d < day.d && x.d >= S_.shift(day.d, -28) && !x.partial);
        lay.chart(h('div', { style: gap }, V.hourChart({ title: 'Theo giờ ghi trên đơn', color: '#6f7cff', cur: day.hours, base: S_.meanHours(before.map((x) => x.hours)) })));
        const heat = V.hourHeat(days.filter((x) => x.d >= S_.shift(day.d, -55) && x.d <= day.d && !x.partial));
        if (heat) lay.chart(h('div', { style: gap }, heat));
        lay.chart(h('div', { style: gap }, V.dayHeat({ rows: series.map((x) => ({ d: x.d, r: x.v, partial: x.partial })), day: day.d, onDay: go, hint: '. Sau giảm giá' })));

        const month = day.d.slice(0, 7);
        const rows = days.filter((x) => x.d.slice(0, 7) === month).map((x) => ({ d: x.d, v: x.v, n: x.n, q: x.q, ch: x.ch, lv: S_.LEVEL[S_.level(series, x.d)] || '' }));
        lay.table(h('div', { style: gap }, NS.dayTable(month, rows, new Set(), (d) => { go(d); root.scrollIntoView(); }, {
          hint: 'Sau giảm giá. Bấm một dòng để xem ngày đó', csv: csv('online-tung-ngay-' + month),
          cols: [{ k: 'n', label: 'Đơn', num: true, get: (x) => x.n, fmt: U.int }, { k: 'q', label: 'SL', num: true, get: (x) => x.q, fmt: U.int },
            ...stack.map((c) => ({ k: c.k, label: c.name, num: true, get: (x) => x.ch[c.k] || 0, fmt: U.vnd }))],
        })));
      }
    };

    if (SD.daily.cached()) draw();
    else {
      root.append(V.banner('info', 'Đang mở dữ liệu đã nhập…'));
      SD.daily.load().then(() => { if (root.isConnected) draw(); });
    }
    SD.daily.watch(root, () => { if (root.isConnected) draw(); });
    return root;
  };
})();
