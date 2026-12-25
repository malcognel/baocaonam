/* Màn "Theo ngày" của trang Marketing: sản phẩm nào chạy bài, bán được không; từng bài hôm đó ra sao. */
(function () {
  'use strict';
  const SD = window.SD;
  const M = SD.marketing;
  const st = { day: null, len: 1 };
  const tables = { products: {}, ads: {} }; // giữ thứ tự bảng khi vẽ lại

  const VERDICT = { waste: ['down', 'Chi mà chưa bán'], free: ['near', 'Bán mà không chạy'], ok: ['up', 'Có chạy, có bán'] };

  /* các khối của màn, theo thứ tự từ trên xuống. blockRow: hàng chọn khối và nút cập nhật của trang */
  M.dayView = ({ doc, lines, block, blockRow, redraw }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const gap = { marginTop: '14px' };
    const ads = doc.ads;
    const dates = ads ? Object.keys(ads.days).sort() : [];
    if (!dates.length) return [V.filterCard(blockRow), h('div', { style: gap }, V.banner('info', 'Chưa có số từng bài quảng cáo. Bấm "Cập nhật ngay".'))];
    const today = SD.periods.today();
    if (!dates.includes(st.day)) st.day = dates.filter((d) => d < today).pop() || dates[dates.length - 1]; // mặc định ngày trọn gần nhất
    const r = M.day.report({ ads, lines, day: st.day, len: st.len, block, orderKeys: SD.orders.analysis.orderKeys });
    const opt = (fmt) => (v) => (v === null || v === undefined ? '–' : fmt(v));
    const num = (k, label, fmt, extra) => Object.assign({ k, label, num: true, get: (x) => x[k], fmt: opt(fmt) }, extra);
    const rate = (k, label, fmt) => num(k, label, fmt, { sum: false });

    const filters = V.filterCard(
      V.fields(V.field('Ngày', V.dateInput(st.day, (v) => { st.day = v; redraw(); }, { min: dates[0], max: dates[dates.length - 1], 'aria-label': 'Ngày xem' }), { tag: 'div' })),
      V.chipRow('Gộp', [[1, '1 ngày'], [3, '3 ngày'], [7, '7 ngày']].map(([n, t]) => V.chip(t, { on: st.len === n, onClick: () => { st.len = n; redraw(); } }))),
      blockRow,
      V.filterSum(`${st.len > 1 ? U.dateVN(r.from) + ' – ' : ''}${U.dateVN(r.to)}${r.to === today ? ' (hôm nay, số chưa đủ)' : ''} · số từng bài có từ ${U.dateVN(dates[0])} · đơn gồm đơn tạm, đã bỏ đơn hủy`));

    const t = r.total;
    const vs = (k, invert) => ({ delta: r.delta[k], invert, cmpText: r.delta[k] === undefined ? '' : 'so TB 7 ngày trước' });
    const kpis = V.kpiGrid(gap,
      V.kpi({ hero: true, title: 'Bài có chạy', value: U.int(t.running) }),
      V.kpi(Object.assign({ title: 'Chi tiêu Meta', value: U.short(t.spend) }, vs('spend', true))),
      V.kpi({ title: 'Tin nhắn từ quảng cáo', value: U.int(t.msgs) }),
      V.kpi(Object.assign({ title: 'Số đơn', value: U.int(t.orders) }, vs('orders'))),
      V.kpi(Object.assign({ title: 'Doanh thu', value: U.short(t.sale) }, vs('sale'))));

    const badge = (v) => (VERDICT[v] ? h('span', { class: 'dl ' + VERDICT[v][0] }, VERDICT[v][1]) : '–');
    const products = V.card('Theo sản phẩm', 'Không biết đơn nào đến từ bài nào: đây là so cùng sản phẩm trong cùng khoảng ngày. Chi / doanh thu chỉ tính các bài ghi tên sản phẩm', U.dataTable({
      rows: r.products, state: tables.products, cols: [
        { k: 'name', label: 'Sản phẩm', get: (x) => x.name, cls: 'wrap' },
        { k: 'verdict', label: 'Đánh giá', get: (x) => (VERDICT[x.verdict] ? VERDICT[x.verdict][1] : ''), fmt: (v, x) => badge(x && x.verdict) },
        num('ads', 'Số bài', U.int), num('spend', 'Chi Meta', U.vnd), num('msgs', 'Tin nhắn', U.int), num('clicks', 'Bấm link', U.int),
        num('qty', 'Đã bán', U.int), num('orders', 'Số đơn', U.int, { sum: false }), num('sale', 'Doanh thu', U.vnd),
        rate('cir', 'Chi / doanh thu', (v) => U.pct0(v, 2)),
      ] }).el);

    const chart = V.card('Số bài chạy và số sản phẩm bán', 'Cột là số bài có chi tiền, đường là số sản phẩm bán (trục bên phải)', U.chart({
      type: 'bar',
      data: { labels: r.series.map((x) => U.dateS(x.d)), datasets: [
        { type: 'bar', label: 'Bài có chạy', backgroundColor: '#ffb26b', data: r.series.map((x) => x.running) },
        { type: 'line', label: 'Sản phẩm bán', borderColor: '#7a6cff', backgroundColor: '#7a6cff', yAxisID: 'qty', data: r.series.map((x) => x.qty) },
      ] },
      options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true }, qty: { position: 'right', beginAtZero: true, grid: { display: false } } } },
    }));

    const change = (v) => (v === null || v === undefined ? '–' : U.delta(v, { invert: true }));
    const perAd = V.card('Theo bài', '"Giá so 7 ngày" là giá mỗi tin nhắn (hoặc mỗi lượt bấm) so với 7 ngày trước đó, xanh là rẻ hơn. "Bán cùng màu" đếm sản phẩm đúng màu ghi trong tên bài', U.dataTable({
      rows: r.ads, state: tables.ads, cols: [
        { k: 'name', label: 'Bài', get: (x) => x.name, cls: 'wrap' },
        { k: 'product', label: 'Sản phẩm', get: (x) => x.product || '–', cls: 'wrap' },
        num('spend', 'Chi Meta', U.vnd), num('impr', 'Hiển thị', U.int), rate('ctr', 'CTR', (v) => U.pct0(v, 2)),
        num('msgs', 'Tin nhắn', U.int), rate('cpmsg', 'Chi mỗi tin', U.vnd), num('clicks', 'Bấm link', U.int), rate('cpc', 'Chi mỗi bấm', U.vnd),
        { k: 'change', label: 'Giá so 7 ngày', num: true, sum: false, get: (x) => x.change, fmt: change },
        rate('qty', 'SP đã bán', U.int), rate('colorSold', 'Bán cùng màu', U.int),
      ] }).el);

    return [filters, kpis, h('div', { style: gap }, products), h('div', { style: gap }, chart), h('div', { style: gap }, perAd)];
  };
})();
