/* Doanh số Online: Tổng quan, Sản phẩm, Đơn hàng. Đọc file và gộp đơn nằm ở orders/model.js. */
(function (root) {
  'use strict';
  const SD = root.SD;

  const { h } = SD.u;
  const U = SD.u;
  const V = SD.vc;
  const D = SD.data;
  const { flatten, isReturn, dropped, isDraft } = SD.daily;

  const COLORS = { Shopee: '#ffb26b', Facebook: '#7a6cff', Website: '#3fc1c9', Zalo: '#ec5fb4', Instagram: '#a78bfa', TikTok: '#34c27a' };
  const color = (c) => COLORS[c] || '#a3a8c7';
  const gap = { marginTop: '14px' };
  const flt = { preset: 'last', from: null, to: null, ch: [], st: 'live' };
  const STATUS = { live: ['Trừ đơn hủy', (l) => !dropped(l)], sure: ['Trừ đơn hủy và đơn tạm', (l) => !dropped(l) && !isDraft(l.st)], done: ['Chỉ đơn hoàn thành', (l) => !dropped(l) && (/hoàn thành/i.test(l.st) || isReturn(l.st))], draft: ['Chỉ đơn tạm', (l) => isDraft(l.st)], all: ['Tất cả', () => true] };
  Object.assign(SD.daily, { flt, STATUS, color }); // tab Theo ngày (daily/day-page.js) dùng chung
  let store = null;
  /* đơn đã nhập: một bản trong bộ nhớ, dùng chung cho trang báo cáo và trang nhập */
  SD.daily.cached = () => store;
  SD.daily.set = (next) => { store = next; };
  SD.daily.load = () => (store ? Promise.resolve(store) : D.loadOrders().then((x) => (store = x)));
  SD.daily.save = async (next) => { await D.saveOrders(next); store = next; };
  /* bản trên máy ngay lúc này (tab khác có thể vừa thêm đơn): đọc lỗi thì ném ra, không coi là trống */
  SD.daily.fresh = () => D.kvGet('orders').then((o) => o || store);

  const sum = (list, k) => list.reduce((a, x) => a + x[k], 0);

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
      const lay = V.page(rootEl);
      const note = SD.daily.syncNote();
      if (note) lay.alert(note);
      /* Tổng quan và Sản phẩm theo công tắc VAT; Đơn hàng giữ số tiền thật */
      const all = kind === 'orders' ? flatten(store.orders, store.edits) : SD.daily.reportLines(store.orders, store.edits);
      if (!all.length && goods) { goods.setSales([]); lay.table(goods.el); return; }
      if (!all.length && sheet) { sheet.setKeys(new Set()); lay.table(sheet.el); return; }
      if (!all.length) { lay.alert(V.banner('info', h('span', null, 'Chưa có đơn hàng nào. ', S.perms.orders.import ? h('a', { href: '#d-import' }, 'Nhập đơn hàng') : null))); return; }
      const days = [...new Set(all.map((l) => l.d))].sort();
      const last = days[days.length - 1];
      if (flt.preset === 'day') { flt.from = flt.to = last; }
      if (flt.preset === 'd7' || flt.preset === 'd14') { flt.to = last; flt.from = new Date(Date.parse(last + 'T12:00:00Z') - (Number(flt.preset.slice(1)) - 1) * 86400000).toISOString().slice(0, 10); }
      if (flt.preset === 'last') { flt.from = last.slice(0, 8) + '01'; flt.to = last; }
      if (flt.preset === 'all') { flt.from = days[0]; flt.to = last; }
      const quick = SD.periods.range(flt.preset);
      if (quick) { flt.from = quick.from; flt.to = quick.to; }
      const channels = SD.orders.analysis.group(all, (l) => l.ch).sort((a, b) => b.net - a.net).map((x) => x.key);
      flt.ch = flt.ch.filter((c) => channels.includes(c));
      const ch = goods ? [] : flt.ch; // hàng hóa dùng chung mọi kênh: trang Sản phẩm không lọc kênh
      const inRange = all.filter((l) => l.d >= flt.from && l.d <= flt.to && (!ch.length || ch.includes(l.ch)));
      const list = inRange.filter(STATUS[flt.st][1]);

      const dateInput = (key) => V.dateInput(flt[key], (v) => { flt.preset = 'custom'; flt[key] = v; if (flt.from > flt.to) flt[key === 'from' ? 'to' : 'from'] = v; draw(); });
      const chip = (v, name) => V.chip(name, { on: v === 'all' ? !flt.ch.length : flt.ch.includes(v), dot: v === 'all' ? null : color(v), onClick: () => { flt.ch = v === 'all' ? [] : SD.pickList(flt.ch, v, channels); draw(); } });
      const dirty = flt.preset !== 'last' || ch.length > 0 || flt.st !== 'live';
      const clear = dirty ? V.clearBtn(() => { flt.preset = 'last'; flt.st = 'live'; if (!goods) flt.ch = []; draw(); }) : null;
      lay.filter(V.filterCard(
        V.fields(
          V.field('Kỳ', V.periodSelect(['last', ...SD.periods.LIST.map(([k]) => k), 'day', 'd7', 'd14', 'all', 'custom'], flt.preset, (v) => { flt.preset = v; draw(); })),
          V.field('Từ ngày', dateInput('from'), { tag: 'div' }),
          V.field('Đến ngày', dateInput('to'), { tag: 'div' }),
          V.field('Trạng thái', V.select(Object.entries(STATUS).map(([v, s]) => [v, s[0]]), flt.st, (v) => { flt.st = v; draw(); }))),
        goods ? clear && V.chipRow(null, clear) : V.chipRow('Kênh', chip('all', 'Tất cả'), channels.map((c) => chip(c, c)), clear),
        kind === 'overview' ? V.filterSum(h('span', { class: 'mute' }, SD.daily.vatNote())) : null));

      /* % so kỳ chỉ tính những ngày đã đủ đơn (cut); số trên thẻ và bảng vẫn là cả kỳ */
      const K = SD.compare;
      const end = flt.to < last ? flt.to : last;
      const cut = K.fullEnd(end, SD.periods.today(), (store.files || []).map((f) => f.at).sort().pop());
      const range = flt.preset !== 'all' && flt.from <= cut ? K.prevRange(flt.from, cut) : null;
      const upTo = (ls) => ls.filter((l) => l.d <= cut);
      const span = SD.sameDays.span;

      const empty = () => lay.alert(h('div', { style: gap }, V.banner('info', 'Không có đơn nào trong kỳ và bộ lọc đang chọn.')));

      if (goods) {
        const before = range && days[0] <= range.from ? all.filter((l) => l.d >= range.from && l.d <= range.to).filter(STATUS[flt.st][1]) : null;
        goods.setSales(list, before && { lines: before, cur: upTo(list), vs: span(range.from, range.to) + (cut < end ? ` (chỉ tính ${span(flt.from, cut)})` : '') });
        lay.table(h('div', { style: gap }, goods.el));
        return;
      }
      if (sheet) { sheet.setKeys(new Set(list.map((l) => l.key))); lay.table(h('div', { style: gap }, sheet.el)); return; }

      const A = SD.orders.analysis;
      const net = sum(list, 'net'), n = A.orderKeys(list).length, draft = inRange.filter((l) => isDraft(l.st));
      const disc = sum(list, 'disc') + sum(list, 'voucher'), gross = sum(list, 'gross');
      /* so kỳ: chỉ so khi dữ liệu phủ hết kỳ trước; hai kỳ cùng số ngày */
      const same = all.filter((l) => !ch.length || ch.includes(l.ch));
      const counted = same.filter(STATUS[flt.st][1]); // đúng kênh và trạng thái đang lọc, mọi ngày
      const inPrev = (l) => l.d >= range.from && l.d <= range.to;
      const prev = range && days[0] <= range.from ? counted.filter(inPrev) : null;
      const sparkDays = flt.from <= end && K.daysOf(flt.from, end).length >= 14 ? K.daysOf(flt.from, end) : K.daysOf(K.addDays(end, -29), end);
      const perDay = new Map(A.group(counted.filter((l) => l.d >= sparkDays[0] && l.d <= end), (l) => l.d).map((r) => [r.key, r]));
      const measured = prev && A.measure(prev);
      const now = prev && A.measure(upTo(list));
      const vs = !range ? '' : cut < end ? `${span(flt.from, cut)} so ${span(range.from, range.to)}` : `vs ${U.dateS(range.from)}–${U.dateS(range.to)}`;
      /* pick: có thì kèm biểu đồ nhỏ; ô trùng biểu đồ lớn bên dưới hoặc đường không nói thêm gì thì chỉ có % */
      const trend = (cur, base, pick) => Object.assign(
        measured ? { delta: K.change(cur, base), cmpText: vs } : {},
        pick ? { spark: U.spark(sparkDays.map((d) => (perDay.has(d) ? pick(perDay.get(d)) || 0 : 0))) } : {});
      const draftPrev = prev ? same.filter((l) => isDraft(l.st) && inPrev(l)) : [];
      const picks = { lines: list, base: prev, cmpLines: prev ? upTo(list) : null, baseName: prev ? span(range.from, range.to) : '', curName: prev ? span(flt.from, cut) : '', open: (title, keys) => open(title, keys),
        note: `Kỳ ${U.dateVN(flt.from)} → ${U.dateVN(flt.to)}, ${ch.length ? 'kênh ' + ch.join(' + ') : 'mọi kênh'}, trạng thái: ${STATUS[flt.st][0]}. ${SD.daily.vatNote()}${prev && cut < end ? ` Phần so kỳ chỉ tính ${span(flt.from, cut)}, không tính ngày chưa đủ đơn.` : ''}` };
      const card = (o, key, more) => SD.drill.kpi(o, () => Object.assign(SD.dailyDrill.build(Object.assign({}, picks, more), key), { reports: more ? null : reports }));
      lay.kpi(V.kpiGrid(gap,
        card(Object.assign({ hero: true, title: `Doanh thu sau giảm giá (${SD.vat.word()})`, value: U.short(net), sub: U.vnd(net) + ' đ' }, trend(now && now.net, measured && measured.net)), 'net'),
        card(Object.assign({ title: 'Số đơn', value: U.int(n), sub: `${U.int(sum(list, 'q'))} sản phẩm` }, trend(now && now.orders, measured && measured.orders, (r) => r.orders)), 'orders'),
        card(Object.assign({ title: 'Trung bình mỗi đơn', value: n ? U.short(net / n) : '–' }, trend(now && now.aov, measured && measured.aov, (r) => r.aov)), 'aov'),
        card(Object.assign({ title: 'Giảm giá', value: U.short(disc), sub: gross ? U.pct0(disc / gross) + ' tiền hàng' : '', invert: true }, trend(now && now.disc, measured && measured.disc)), 'disc'),
        card({ title: 'Đơn tạm trong kỳ', value: U.int(A.orderKeys(draft).length), sub: U.short(sum(draft, 'net')) + (flt.st === 'sure' || flt.st === 'done' ? ' · chưa tính' : ' · có trong tổng'),
          delta: prev ? K.change(A.orderKeys(upTo(draft)).length, A.orderKeys(draftPrev).length) : undefined, cmpText: prev ? vs : undefined, invert: true }, 'orders',
          { lines: draft, cmpLines: prev ? upTo(draft) : null, base: prev ? draftPrev : null, note: 'Chỉ đơn tạm trong kỳ.' })));
      /* bấm một dòng: danh sách đơn đứng sau dòng đó */
      const open = (title, keys) => {
        const want = new Set(keys);
        SD.orders.listPopup({ title, may: S.perms.orders, rows: SD.daily.orderRows(SD.dailyEdits.apply(store.orders, store.edits)).filter((o) => want.has(o.key)) });
      };
      /* báo cáo kỳ sale và chương trình nằm cuối trang, không phụ thuộc ô Kỳ nên kỳ trống vẫn hiện */
      const saleCards = () => {
        lay.table(h('div', { style: gap }, SD.orders.sales.card({ lines: counted, edits: store.edits, last, open, csv: csv('ky-sale') })));
        lay.table(h('div', { style: gap }, SD.orders.sales.programCard({ lines: counted, edits: store.edits, sales: SD.orders.sales.list(store.edits), open, csv: csv('chuong-trinh') })));
      };
      if (!list.length) { empty(); saleCards(); return; }

      reports(lay);

      /* biểu đồ và bảng của kỳ; popup chi tiết gọi lại đúng hàm này */
      function reports(lay) {
        if (!list.length) return;
        /* biểu đồ */
        /* đủ mọi ngày từ đơn đầu đến đơn cuối trong kỳ, ngày không bán hiện số 0 */
        const sold = [...new Set(list.map((l) => l.d))].sort();
        const shownDays = [];
        for (let t = Date.parse(sold[0] + 'T12:00:00Z'); t <= Date.parse(sold[sold.length - 1] + 'T12:00:00Z'); t += 86400000) shownDays.push(new Date(t).toISOString().slice(0, 10));
        const shownCh = channels.filter((c) => list.some((l) => l.ch === c));
        const byCh = A.group(list, (l) => l.ch).sort((a, b) => b.net - a.net);
        lay.chart(h('div', { class: 'grid g21', style: gap },
          V.card('Doanh thu theo ngày', `Sau giảm giá, ${SD.vat.word()}, chia theo kênh`, U.chart({
            type: 'bar',
            data: { labels: shownDays.map(U.dateS), datasets: shownCh.map((c) => ({ label: c, backgroundColor: color(c), data: shownDays.map((d) => Math.round(sum(list.filter((l) => l.d === d && l.ch === c), 'net'))) })) },
            options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: U.moneyTip }, scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: U.shortAxis } } } },
          })),
          V.card('Cơ cấu theo kênh', null, U.chart({
            type: 'doughnut',
            data: { labels: byCh.map((x) => x.key), datasets: [{ data: byCh.map((x) => Math.round(x.net)), backgroundColor: byCh.map((x) => color(x.key)) }] },
            options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${U.vnd(c.parsed)} đ (${U.pct0(net ? c.parsed / net : 0)})` } } } },
          }))));

        lay.table(...A.cards({ list, may: S.perms.orders, csv, open, gap, color, counted, prev, end, cut, vs, first: days[0] }));
      }
      saleCards();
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
