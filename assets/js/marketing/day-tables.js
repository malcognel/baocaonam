/* Marketing › Theo ngày: thẻ "Cần xem", bảng theo bài, bài cần gắn sản phẩm, bảng theo sản phẩm, hai biểu đồ nhỏ. */
(function () {
  'use strict';
  const SD = window.SD;
  const M = SD.marketing;
  const tables = { products: {}, ads: {}, todo: {} }; // giữ thứ tự bảng khi vẽ lại

  const RUN_CLS = { on: 'up', idle: 'near', off: 'flat' };
  const IDLE = { level: 'info', title: 'Còn bật nhưng không tiêu tiền', why: 'Ngày trọn gần nhất và hôm nay không chi đồng nào, thường là bài đã hết lịch.' };
  const VERDICT = { waste: ['down', 'Chi mà chưa bán'], free: ['near', 'Bán mà không chạy'], ok: ['up', 'Có chạy, có bán'] };
  const TOP = 5;

  /* r: M.day.report của khoảng đang xem; st: lựa chọn của màn (gộp mấy ngày, lọc trạng thái) */
  M.dayTables = ({ doc, lines, block, r, dates, when, today, redraw, goals, st }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const K = SD.compare;
    const A = M.advice;
    const ads = doc.ads;
    const gap = { marginTop: '14px' };
    const mayTag = M.tags.mayEdit();
    const avg = A.averages(r.ads);
    const ceil = goals.ceiling(r.to.slice(0, 7));
    const open = (x, from = r, period = when) => M.adPopup({ ad: x, advice: A.ad(x, A.averages(from.ads)), options: M.tags.options(M.day.catalog(lines)), stats: (key) => from.products.find((p) => p.key === key), when: period, redraw });

    /* bài đắt (cần sửa, tắt) và bài rẻ (nhân lên) trong khoảng đang xem, tiêu nhiều đứng trước */
    const judged = r.ads.map((x) => ({ x, a: A.ad(x, avg) })).filter((j) => j.a);
    const pick = (level) => judged.filter((j) => j.a.level === level).sort((a, b) => b.x.spend - a.x.spend);
    const column = (title, cls, list, none) => h('div', null,
      h('h4', null, h('span', { class: 'dl ' + cls }, title), ` ${list.length} bài`),
      list.length ? h('ul', { class: 'mkt-watch' }, list.slice(0, TOP).map(({ x, a }) => h('li', null, M.adName(x, null, () => open(x)), h('div', { class: 'mute' }, `${x.campaign.replace(/^Sunday_/, '')} · ${a.title}. ${a.why}`))))
        : h('p', { class: 'mute' }, none),
      list.length > TOP ? h('p', { class: 'mute' }, `Còn ${list.length - TOP} bài nữa trong bảng Theo bài.`) : null);
    const watch = V.card('Bài cần xem, ' + when, 'So với trung bình các bài cùng loại trong khoảng này. Bấm tên bài để xem chi tiết',
      h('div', { class: 'mkt-two' },
        column('✕ Đắt, cần sửa hoặc tắt', 'down', pick('bad'), 'Không có bài nào đắt bất thường.'),
        column('✓ Rẻ, đáng nhân lên', 'up', pick('good'), 'Chưa có bài nào rẻ hẳn.')));

    const opt = (fmt) => (v) => (v === null || v === undefined ? '–' : fmt(v));
    const num = (k, label, fmt, extra) => Object.assign({ k, label, num: true, get: (x) => x[k], fmt: opt(fmt) }, extra);
    const rate = (k, label, fmt) => num(k, label, fmt, { sum: false });
    /* dòng tổng gọi fmt với dòng rỗng nên chỉ tô màu khi có id của dòng thật */
    const marked = (col) => Object.assign(col, { fmt: ((plain) => (v, x) => (x && x.id ? U.tip(plain(v), A.adCell(col.k, x, avg)) : plain(v)))(col.fmt) });

    /* 30 ngày tính đến ngày cuối đang xem: số bán theo sản phẩm, số chi theo bài */
    const month = K.daysOf(K.addDays(r.to, -29), r.to);
    const goods = M.day.catalog(lines);
    const mine = (l) => block === 'all' || M.saleBlock(l.ch) === block;
    const sold = K.series(lines.filter(mine), goods.of, r.to, 30, (l) => l.q);
    const spentBy = (id) => month.map((d) => ((ads.days[d] || []).find((x) => x[0] === id) || [0, 0])[1]);
    /* số bán so đúng số ngày liền trước */
    const soldBefore = new Map();
    for (const l of lines) if (l.d >= K.addDays(r.from, -st.len) && l.d < r.from && mine(l)) soldBefore.set(goods.of(l), (soldBefore.get(goods.of(l)) || 0) + l.q);

    const badge = (x) => (x && VERDICT[x.verdict] ? U.tip(h('span', { class: 'dl ' + VERDICT[x.verdict][0] }, VERDICT[x.verdict][1]), A.product(x, ceil)) : '–');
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
    const toTag = waiting.length && mayTag ? V.card(`Bài cần gắn sản phẩm (${waiting.length})`, `Bài mới tạo trong 3 ngày chưa ai lưu, hoặc tên bài không ghi sản phẩm; soát cả ${span} ngày đang có số. Bấm tên bài để gắn; bài mới đã đúng sẵn thì bấm Lưu`, U.dataTable({
      rows: waiting, state: tables.todo, cols: [
        { k: 'name', label: 'Bài', get: (x) => x.name, cls: 'wrap', fmt: (v, x) => (x && x.id ? M.adName(x, null, () => open(x, all, `trong ${span} ngày`)) : v) },
        runCol, bornCol, num('spend', 'Chi Meta', U.vnd),
        { k: 'product', label: 'Đang nhận là', get: (x) => x.product || '–', cls: 'wrap', sum: false },
      ] }).el) : null;

    const productText = (v, x) => {
      if (!x || !x.id) return v;
      if (!x.parts.length) return h('span', { class: 'mute' }, 'Chưa gắn');
      return x.parts.length > 1 ? h('span', { title: v }, `${x.parts.length} sản phẩm · bán được ${x.soldKinds}`) : v;
    };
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

    /* hai số khác đơn vị: mỗi số một biểu đồ */
    const bars = (title, key, color) => V.card(title, 'Theo ngày', U.chart({
      type: 'bar', data: { labels: r.series.map((x) => U.dateS(x.d)), datasets: [{ label: title, backgroundColor: color, data: r.series.map((x) => x[key]) }] },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } },
    }, 'sm'));
    const small = h('div', { class: 'mkt-two', style: gap }, bars('Số bài có chi tiền', 'running', '#ffb26b'), bars('Số sản phẩm bán', 'qty', '#7a6cff'));

    return { watch, list: [perAd, toTag, products, small].filter(Boolean) };
  };
})();
