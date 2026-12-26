/* Màn "Theo ngày" của trang Marketing: sản phẩm nào chạy bài, bán được không; từng bài hôm đó ra sao. */
(function () {
  'use strict';
  const SD = window.SD;
  const M = SD.marketing;
  const st = { day: null, len: 1, run: 'all' };
  const tables = { products: {}, ads: {}, todo: {} }; // giữ thứ tự bảng khi vẽ lại

  const RUN_CLS = { on: 'up', idle: 'near', off: 'flat' };
  const IDLE = { level: 'info', title: 'Còn bật nhưng không tiêu tiền', why: 'Ngày trọn gần nhất và hôm nay không chi đồng nào, thường là bài đã hết lịch.' };

  const VERDICT = { waste: ['down', 'Chi mà chưa bán'], free: ['near', 'Bán mà không chạy'], ok: ['up', 'Có chạy, có bán'] };

  /* số của khoảng ngày theo đúng dạng hàng thẻ của tháng (hub/cards.js). Mục tiêu ngày = mục tiêu tháng chia đều cho số ngày.
     Chi chỉ có Meta, nên khối có Shopee là còn thiếu Shopee Ads */
  function dayFigures(r, goals, block) {
    const H = SD.hub;
    const month = r.to.slice(0, 7), len = (Date.parse(r.to) - Date.parse(r.from)) / 86400000 + 1;
    const set = goals.items()[month] || {};
    const share = (v) => (v ? (v / H.dim(month)) * len : undefined);
    const ceil = goals.ceiling(month);
    const goal = { revenue: block === 'all' ? share(set.revenue) : undefined, budget: block === 'all' ? share(set.budget) : undefined, cir: ceil ? Math.round(ceil * 1000) / 10 : undefined };
    const { sale, spend, orders } = r.total;
    const cir = spend && sale ? spend / sale : null;
    const partial = block === 'all' || block === 'shopee';
    const d = r.delta;
    return {
      cur: { sales: sale, spend, orders }, goal, cir, mer: spend ? sale / spend : null,
      delta: { sales: d.sale, spend: d.spend, cir: d.spend === undefined || d.sale === undefined || d.sale === -1 ? undefined : (1 + d.spend) / (1 + d.sale) - 1 },
      lights: { revenue: H.light('revenue', sale, goal.revenue, 1), budget: H.light('budget', spend, goal.budget, 1, partial), cir: H.light('cir', cir, ceil, 1, partial) },
    };
  }

  /* các khối của màn, theo thứ tự từ trên xuống. blockRow: hàng chọn khối và nút cập nhật của trang */
  M.dayView = ({ doc, lines, block, blockRow, redraw, goals }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const gap = { marginTop: '14px' };
    const ads = doc.ads;
    const dates = ads ? Object.keys(ads.days).sort() : [];
    if (!dates.length) return [V.filterCard(blockRow), h('div', { style: gap }, V.banner('info', 'Chưa có số từng bài quảng cáo. Bấm "Cập nhật ngay".'))];
    const today = SD.periods.today();
    if (!dates.includes(st.day)) st.day = dates.filter((d) => d < today).pop() || dates[dates.length - 1]; // mặc định ngày trọn gần nhất
    const r = M.day.report({ ads, lines, day: st.day, len: st.len, block, orderKeys: SD.orders.analysis.orderKeys, tags: M.tags.items(), today });
    const mayTag = M.tags.mayEdit();
    const when = st.len > 1 ? `trong ${st.len} ngày ${U.dateS(r.from)}–${U.dateS(r.to)}` : `ngày ${U.dateVN(r.to)}`;
    const open = (x, from = r, period = when) => M.adPopup({ ad: x, advice: A.ad(x, A.averages(from.ads)), options: M.tags.options(M.day.catalog(lines)), stats: (key) => from.products.find((p) => p.key === key), when: period, redraw });
    const productText = (v, x) => {
      if (!x || !x.id) return v;
      if (!x.parts.length) return h('span', { class: 'mute' }, 'Chưa gắn');
      return x.parts.length > 1 ? h('span', { title: v }, `${x.parts.length} sản phẩm · bán được ${x.soldKinds}`) : v;
    };
    const opt = (fmt) => (v) => (v === null || v === undefined ? '–' : fmt(v));
    const num = (k, label, fmt, extra) => Object.assign({ k, label, num: true, get: (x) => x[k], fmt: opt(fmt) }, extra);
    const rate = (k, label, fmt) => num(k, label, fmt, { sum: false });

    const filters = V.filterCard(
      V.fields(V.field('Ngày', V.dateInput(st.day, (v) => { st.day = v; redraw(); }, { min: dates[0], max: dates[dates.length - 1], 'aria-label': 'Ngày xem' }), { tag: 'div' })),
      V.chipRow('Gộp', [[1, '1 ngày'], [3, '3 ngày'], [7, '7 ngày']].map(([n, t]) => V.chip(t, { on: st.len === n, onClick: () => { st.len = n; redraw(); } }))),
      blockRow,
      V.filterSum(`${st.len > 1 ? U.dateVN(r.from) + ' – ' : ''}${U.dateVN(r.to)}${r.to === today ? ' (hôm nay, số chưa đủ)' : ''} · số từng bài có từ ${U.dateVN(dates[0])} · đơn gồm đơn tạm, đã bỏ đơn hủy · chi chỉ gồm Meta (Shopee Ads chỉ có số cả tháng)`));

    const t = r.total;
    const K = SD.compare;
    const vs = (k, invert) => ({ delta: r.delta[k], invert, cmpText: r.delta[k] === undefined ? '' : 'so TB 7 ngày trước' });
    const upTo = r.series.filter((x) => x.d <= r.to).slice(-30);
    const series = (key) => U.spark(upTo.map((x) => x[key]));
    const spark = { sales: upTo.map((x) => x.sale), spend: upTo.map((x) => x.spend), cir: upTo.map((x) => (x.sale ? x.spend / x.sale : 0)) };
    /* 30 ngày tính đến ngày cuối đang xem: số bán theo sản phẩm, số chi theo bài */
    const month = K.daysOf(K.addDays(r.to, -29), r.to);
    const goods = M.day.catalog(lines);
    const sold = K.series(lines.filter((l) => block === 'all' || M.saleBlock(l.ch) === block), goods.of, r.to, 30, (l) => l.q);
    const spentBy = (id) => month.map((d) => ((ads.days[d] || []).find((x) => x[0] === id) || [0, 0])[1]);
    /* số bán so đúng số ngày liền trước */
    const soldBefore = new Map();
    for (const l of lines) if (l.d >= K.addDays(r.from, -st.len) && l.d < r.from && (block === 'all' || M.saleBlock(l.ch) === block)) soldBefore.set(goods.of(l), (soldBefore.get(goods.of(l)) || 0) + l.q);
    const kpis = h('div', null,
      SD.hub.kpis(dayFigures(r, goals, block), { style: gap, cmpText: 'so TB 7 ngày trước', spark }),
      V.kpiGrid(gap,
        V.kpi({ title: 'Bài có chạy', value: U.int(t.running), sub: `${U.int(r.ads.filter((a) => a.run === 'on').length)} bài hiện còn chạy` }),
        V.kpi(Object.assign({ title: 'Tin nhắn từ quảng cáo', value: U.int(t.msgs), spark: series('msgs') }, vs('msgs'))),
        V.kpi(Object.assign({ title: 'Số đơn', value: U.int(t.orders), spark: series('orders') }, vs('orders')))));

    const A = M.advice;
    const ceil = goals.ceiling(r.to.slice(0, 7));
    const avg = A.averages(r.ads);
    const badge = (x) => (x && VERDICT[x.verdict] ? U.tip(h('span', { class: 'dl ' + VERDICT[x.verdict][0] }, VERDICT[x.verdict][1]), A.product(x, ceil)) : '–');
    /* dòng tổng gọi fmt với dòng rỗng nên chỉ tô màu khi có id hoặc key của dòng thật */
    const marked = (col) => Object.assign(col, { fmt: ((plain) => (v, x) => (x && x.id ? U.tip(plain(v), A.adCell(col.k, x, avg)) : plain(v)))(col.fmt) });
    const products = V.card('Theo sản phẩm', 'Rê chuột (hoặc chạm) vào chữ màu để xem nhận xét. Không biết đơn nào đến từ bài nào: đây là so cùng sản phẩm trong cùng khoảng ngày. Chi / doanh thu chỉ tính các bài ghi tên sản phẩm', U.dataTable({
      rows: r.products, state: tables.products, cols: [
        { k: 'name', label: 'Sản phẩm', get: (x) => x.name, cls: 'wrap' },
        { k: 'verdict', label: 'Đánh giá', get: (x) => (VERDICT[x.verdict] ? VERDICT[x.verdict][1] : ''), fmt: (v, x) => badge(x) },
        num('ads', 'Số bài', U.int), num('running', 'Còn chạy', U.int), num('spend', 'Chi Meta', U.vnd), num('msgs', 'Tin nhắn', U.int), num('clicks', 'Bấm link', U.int),
        num('qty', 'Đã bán', U.int), num('orders', 'Số đơn', U.int, { sum: false }), num('sale', 'Doanh thu', U.vnd),
        K.deltaCol('dqty', 'Δ đã bán', (x) => (x.key ? K.change(x.qty, soldBefore.get(x.key) || 0) : undefined)),
        K.sparkCol('Bán 30 ngày', (x) => sold.get(x.key)),
        Object.assign(rate('cir', 'Chi / doanh thu', null), { fmt: (v, x) => (v === null || v === undefined ? '–' : U.tip(U.pct0(v, 2), x && x.key ? A.product(x, ceil) : null)) }),
      ] }).el);

    const chart = V.card('Số bài chạy và số sản phẩm bán', 'Cột là số bài có chi tiền, đường là số sản phẩm bán (trục bên phải)', U.chart({
      type: 'bar',
      data: { labels: r.series.map((x) => U.dateS(x.d)), datasets: [
        { type: 'bar', label: 'Bài có chạy', backgroundColor: '#ffb26b', data: r.series.map((x) => x.running) },
        { type: 'line', label: 'Sản phẩm bán', borderColor: '#7a6cff', backgroundColor: '#7a6cff', yAxisID: 'qty', data: r.series.map((x) => x.qty) },
      ] },
      options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true }, qty: { position: 'right', beginAtZero: true, grid: { display: false } } } },
    }));

    /* bài cần gắn soát trên toàn bộ số đang có, không phụ thuộc ngày đang chọn */
    const span = (Date.parse(dates[dates.length - 1]) - Date.parse(dates[0])) / 86400000 + 1;
    const all = M.day.report({ ads, lines, day: dates[dates.length - 1], len: span, block, orderKeys: SD.orders.analysis.orderKeys, tags: M.tags.items(), today });
    const waiting = all.ads.filter(M.day.needsTag).sort((a, b) => (b.born || '').localeCompare(a.born || '') || b.spend - a.spend);
    const bornCol = { k: 'born', label: 'Ngày tạo', sum: false, get: (x) => x.born || '', fmt: (v, x) => (!x || !x.id ? '' : !x.born ? '–' : h('span', null, (x.made ? '' : 'chạy từ ') + U.dateS(x.born), x.isNew ? h('span', { class: 'dl near' }, 'Mới') : null)) };
    const runCol = { k: 'run', label: 'Trạng thái', sum: false, get: (x) => M.RUN[x.run] || '', fmt: (v, x) => {
      if (!x || !x.id) return '';
      const tag = h('span', { class: 'dl ' + RUN_CLS[x.run] }, M.RUN[x.run]);
      return x.run === 'idle' ? U.tip(tag, IDLE) : tag;
    } };
    const toTag = waiting.length && mayTag ? h('div', { style: gap }, V.card(`Bài cần gắn sản phẩm (${waiting.length})`, `Bài mới tạo trong 3 ngày chưa ai lưu, hoặc tên bài không ghi sản phẩm; soát cả ${span} ngày đang có số. Bấm tên bài để gắn; bài mới đã đúng sẵn thì bấm Lưu`, U.dataTable({
      rows: waiting, state: tables.todo, cols: [
        { k: 'name', label: 'Bài', get: (x) => x.name, cls: 'wrap', fmt: (v, x) => (x && x.id ? M.adName(x, null, () => open(x, all, `trong ${span} ngày`)) : v) },
        runCol, bornCol, num('spend', 'Chi Meta', U.vnd),
        { k: 'product', label: 'Đang nhận là', get: (x) => x.product || '–', cls: 'wrap', sum: false },
      ] }).el)) : '';

    const change = (v) => (v === null || v === undefined ? '–' : U.delta(v, { invert: true }));
    const isOn = (x) => x.run === 'on';
    const picked = st.run === 'all' ? r.ads : r.ads.filter((x) => isOn(x) === (st.run === 'on'));
    const runChips = h('div', { class: 'sfrow' }, [['all', 'Tất cả', r.ads.length], ['on', 'Đang chạy', r.ads.filter(isOn).length], ['stopped', 'Đã tắt, ngừng tiêu', r.ads.filter((x) => !isOn(x)).length]]
      .map(([k, label, n]) => V.chip(`${label} ${n}`, { on: st.run === k, onClick: () => { st.run = k; redraw(); } })));
    const perAd = V.card('Theo bài', `Trạng thái là lúc cập nhật ${U.dtVN(doc.updatedAt)}, không phải của ngày đang xem. Bài tắt từ trước chỉ hiện khi gộp 3 hoặc 7 ngày. ` + 'Xanh là tốt, vàng cần để ý, đỏ cần xử lý; rê chuột hoặc chạm để xem đề xuất. Bấm tên bài để xem chỉ số chi tiết, sản phẩm trong bài và tỷ trọng. "Giá so 7 ngày" là giá mỗi tin nhắn (hoặc mỗi lượt bấm) so với 7 ngày trước đó, xanh là rẻ hơn. "Bán cùng màu" đếm sản phẩm đúng màu ghi trong tên bài', U.dataTable({
      rows: picked, state: tables.ads, toolbar: runChips, cols: [
        { k: 'name', label: 'Bài', get: (x) => x.name, cls: 'wrap', fmt: (v, x) => (x && x.id ? M.adName(x, A.ad(x, avg), () => open(x)) : v) },
        runCol, bornCol,
        { k: 'product', label: 'Sản phẩm', get: (x) => x.product || '–', cls: 'wrap', fmt: productText },
        num('spend', 'Chi Meta', U.vnd), num('impr', 'Hiển thị', U.int), marked(rate('ctr', 'CTR', (v) => U.pct0(v, 2))),
        num('msgs', 'Tin nhắn', U.int), marked(rate('cpmsg', 'Chi mỗi tin', U.vnd)), num('clicks', 'Bấm link', U.int), marked(rate('cpc', 'Chi mỗi bấm', U.vnd)),
        marked({ k: 'change', label: 'Giá so 7 ngày', num: true, sum: false, get: (x) => x.change, fmt: change }),
        marked(rate('qty', 'SP đã bán', U.int)), marked(rate('colorSold', 'Bán cùng màu', U.int)),
        K.sparkCol('Chi 30 ngày', (x) => (x.id ? spentBy(x.id) : null)),
      ] }).el);

    return [filters, M.tags.undoBanner(redraw) || '', kpis, toTag, h('div', { style: gap }, products), h('div', { style: gap }, chart), h('div', { style: gap }, perAd)];
  };
})();
