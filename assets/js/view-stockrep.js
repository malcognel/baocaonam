/* Trang Báo cáo tồn kho: dashboard tổng quan tồn kho (giá trị, cơ cấu, nhóm hàng, tồn dư, diễn biến). */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;

  const ST_COL = { out: '#f0527a', crit: '#f97316', warn: '#e6b800', part: '#7fb4e8', ok: '#22c55e', over: '#6366f1', slow: '#a3a8c7', low: '#cbd5e1' };
  const ST_ORDER = ['out', 'crit', 'warn', 'part', 'ok', 'over', 'slow', 'low'];
  const gName = (p) => p.group || '(không nhóm)';
  const coverTxt = (v) => (v === null || v === undefined ? '' : v === Infinity ? '∞' : U.int(v));
  const stTag = (s) => h('span', { class: 'tg ' + C.STATUS[s].cls }, C.STATUS[s].label);

  SD.views.stockrep = (S) => {
    const root = h('div');
    if (!S.inv.rows.length) {
      root.append(V.banner('info', 'Chưa có dữ liệu tồn kho. Vào "Dữ liệu & Import" để tải file "Tổng hợp nhập xuất tồn kho".'));
      return root;
    }
    const R = S.getR();
    const K = R.kpi;
    const L = R.list;
    const st = S.settings;
    const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
    const hist = S.inv.history || [];
    const tot = sum(L, (p) => p.value) || 1;

    /* tách giá trị tồn theo tình trạng */
    const valBy = {}, nBy = {};
    ST_ORDER.forEach((s) => { valBy[s] = 0; nBy[s] = 0; });
    L.forEach((p) => { valBy[p.status] += p.value; nBy[p.status]++; });
    const needVal = valBy.out + valBy.crit + valBy.warn + valBy.part;
    const idleVal = valBy.slow + valBy.over;
    const nSku = sum(L, (p) => p.kids.filter((k) => k.stock > 0).length);
    const transit = sum(L, (p) => p.transit || 0);

    root.append(V.banner('info', h('b', null, `Tồn kho đến ${U.dateVN(K.asOf)}. `),
      `Giá trị tính theo giá vốn. "Đủ bán" = tồn chia tốc độ bán ${K.window.days} ngày gần nhất (${U.monthVN(K.window.from)} → ${U.monthVN(K.window.to)}). Tồn dư = đủ bán trên ${st.overDays} ngày; không bán = có tồn nhưng không bán trong cửa sổ tính.`));

    /* thẻ số */
    root.append(h('div', { class: 'grid kpis', style: { marginBottom: '14px' } },
      V.kpi({ title: 'Giá trị tồn kho', value: U.short(K.value), sub: `${U.int(K.stock)} cái`, hero: true }),
      V.kpi({ title: 'Mã cha có tồn', value: U.int(K.nParents), unit: 'mã cha', sub: `${U.int(nSku)} mã hàng có tồn` }),
      V.kpi({ title: 'Đủ bán', value: K.coverAll ? U.int(K.coverAll) : '–', unit: 'ngày', sub: `bán ${U.int(K.v * 7)} cái/tuần` }),
      V.kpi({ title: 'Tồn dư + không bán', value: U.pct0(idleVal / tot, 0), sub: `${U.short(idleVal)} nằm kho, khó quay vòng` }),
      V.kpi({ title: 'Đang cần nhập', value: U.int(nBy.out + nBy.crit + nBy.warn + nBy.part), unit: 'mã cha', sub: `nên nhập ${U.int(K.sugQty)} cái ≈ ${U.short(K.sugValue)}` }),
      transit ? V.kpi({ title: 'Đang chuyển / sắp nhận', value: U.int(transit), unit: 'cái', sub: 'hàng điều chuyển giữa các kho' }) : null));

    /* theo nhóm */
    const G = {};
    L.forEach((p) => {
      const o = (G[gName(p)] = G[gName(p)] || { g: gName(p), n: 0, stock: 0, value: 0, v: 0, need: 0, idle: 0, out: 0 });
      o.n++; o.stock += p.stock; o.value += p.value; o.v += p.v;
      if (p.status === 'out' || p.status === 'crit' || p.status === 'warn' || p.status === 'part') o.need++;
      if (p.status === 'out') o.out++;
      if (p.status === 'over' || p.status === 'slow') o.idle += p.value;
    });
    const GL = Object.values(G).sort((a, b) => b.value - a.value);
    GL.forEach((o) => { o.cover = o.v > 0 ? o.stock / o.v : o.stock > 0 ? Infinity : 0; });
    const gTop = GL.slice(0, 12);

    root.append(h('div', { class: 'grid g3', style: { marginBottom: '14px' } },
      V.card('Giá trị tồn theo tình trạng', 'Hàng đang khỏe hay đang nằm kho', U.chart({ type: 'doughnut', data: { labels: ST_ORDER.map((s) => C.STATUS[s].label), datasets: [{ data: ST_ORDER.map((s) => valBy[s]), backgroundColor: ST_ORDER.map((s) => ST_COL[s]) }] }, options: { plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${U.short(c.parsed)} (${U.pct0(c.parsed / tot, 0)}) · ${U.int(nBy[ST_ORDER[c.dataIndex]])} mã cha` } } } } }, 'sm')),
      V.card('Giá trị tồn theo nhóm hàng', 'Giá vốn, top 12 nhóm', U.chart({ type: 'bar', data: { labels: gTop.map((x) => x.g), datasets: [{ label: 'Tồn đang bán', data: gTop.map((x) => x.value - x.idle), backgroundColor: '#3fc1c9', borderRadius: 4 }, { label: 'Tồn dư / không bán', data: gTop.map((x) => x.idle), backgroundColor: '#6366f1', borderRadius: 4 }] }, options: { indexAxis: 'y', plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.short(c.parsed.x)}` } } }, scales: { x: { stacked: true, ticks: { callback: U.shortAxis } }, y: { stacked: true } } } }, 'sm')),
      V.card('Diễn biến tồn kho', hist.length > 1 ? 'Giá trị tồn theo từng lần cập nhật file tồn' : 'Mỗi lần import tồn kho mới sẽ thêm một điểm', hist.length > 1
        ? U.chart({ type: 'line', data: { labels: hist.map((x) => U.dateS(x.d)), datasets: [{ label: 'Giá trị tồn', data: hist.map((x) => x.v), borderColor: '#7a6cff', backgroundColor: '#7a6cff', tension: .2, pointRadius: 2 }] }, options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + U.short(c.parsed.y) } } }, scales: { y: { ticks: { callback: U.shortAxis } } } } }, 'sm')
        : h('div', { class: 'empty' }, `Mới có 1 điểm: ${U.dateVN(hist[0] ? hist[0].d : K.asOf)} · ${U.short(K.value)}`))));

    /* theo hạng ABC */
    const abcRows = ['A', 'B', 'C'].map((c) => {
      const ps = L.filter((p) => p._class === c);
      const stock = sum(ps, (p) => p.stock), v = sum(ps, (p) => p.v);
      return { c, n: ps.length, stock, value: sum(ps, (p) => p.value), cover: v > 0 ? stock / v : stock > 0 ? Infinity : 0, need: ps.filter((p) => ['out', 'crit', 'warn', 'part'].includes(p.status)).length, idle: sum(ps.filter((p) => p.status === 'over' || p.status === 'slow'), (p) => p.value) };
    });
    root.append(h('div', { class: 'grid g3', style: { marginBottom: '14px' } }, abcRows.map((a) =>
      h('div', { class: 'card kpi' },
        h('div', { class: 't' }, 'Hạng ' + a.c + { A: ' · bán chạy (80% doanh thu)', B: ' · trung bình', C: ' · đuôi dài' }[a.c]),
        h('div', { class: 'v' }, U.short(a.value), h('small', null, ` · ${U.int(a.n)} mã cha`)),
        h('div', { class: 'd' }, h('span', { class: 'mute' }, `${U.pct0(a.value / tot, 0)} giá trị tồn · đủ bán ${coverTxt(a.cover)} ngày · ${U.int(a.need)} mã cần nhập · tồn dư ${U.short(a.idle)}`))))));

    /* bảng theo nhóm */
    root.append(V.card('Tồn kho theo nhóm hàng', 'Bấm tiêu đề cột để sắp xếp. Đủ bán thấp = sắp hết, cao = tồn nhiều.', U.dataTable({
      rows: GL, sort: { k: 'value', dir: 'desc' }, pageSize: 30, csv: 'ton-kho-theo-nhom-' + K.asOf,
      cols: [
        { k: 'g', label: 'Nhóm hàng', get: (r) => r.g },
        { k: 'n', label: 'Mã cha', num: true, get: (r) => r.n, fmt: U.int },
        { k: 'stock', label: 'Tồn (cái)', num: true, get: (r) => r.stock, fmt: U.int },
        { k: 'value', label: 'Giá trị tồn', num: true, get: (r) => r.value, fmt: U.short },
        { k: 'sh', label: '% giá trị', num: true, get: (r) => r.value / tot, fmt: (v) => U.pct0(v, 1) },
        { k: 'v', label: 'Bán/tuần', num: true, get: (r) => r.v * 7, fmt: (v) => (v ? U.int(v) : '–') },
        { k: 'cover', label: 'Đủ bán (ngày)', num: true, get: (r) => r.cover, fmt: coverTxt },
        { k: 'need', label: 'Mã cần nhập', num: true, get: (r) => r.need, fmt: (v) => (v ? h('b', null, U.int(v)) : '') },
        { k: 'idle', label: 'Tồn dư / không bán', num: true, get: (r) => r.idle, fmt: (v) => (v ? U.short(v) : '') },
        { k: 'idlep', label: '% tồn dư', num: true, get: (r) => (r.value ? r.idle / r.value : 0), fmt: (v) => U.pct0(v, 0) },
      ],
      footer: (rs) => ['Tổng', U.int(sum(rs, (r) => r.n)), U.int(sum(rs, (r) => r.stock)), U.short(sum(rs, (r) => r.value)), '', '', '', U.int(sum(rs, (r) => r.need)), U.short(sum(rs, (r) => r.idle)), ''],
    }).el));

    /* top giá trị tồn + top tồn dư */
    const topCols = (extra) => [
      { k: 'code', label: 'Mã cha', get: (p) => p.code },
      { k: 'name', label: 'Tên', get: (p) => p.name, cls: 'wrap' },
      { k: 'group', label: 'Nhóm', get: (p) => gName(p) },
      { k: 'stock', label: 'Tồn', num: true, get: (p) => p.stock, fmt: U.int },
      { k: 'value', label: 'Giá trị tồn', num: true, get: (p) => p.value, fmt: U.short },
      { k: 'cover', label: 'Đủ bán (ngày)', num: true, get: (p) => (p.v > 0 ? p.cover : null), fmt: coverTxt },
      { k: 'st', label: 'Tình trạng', get: (p) => C.SEV[p.status], fmt: (_, p) => stTag(p.status) },
    ].concat(extra || []);
    const topBy = (arr, n) => arr.slice().sort((a, b) => b.value - a.value).slice(0, n);
    const mkTable = (rows, csv) => U.dataTable({ rows, sort: { k: 'value', dir: 'desc' }, pageSize: 10, csv, onRow: (p) => V.openProduct(S, p.code), cols: topCols() }).el;
    root.append(h('div', { class: 'grid g2', style: { marginTop: '14px' } },
      V.card('Top 10 mã cha tồn nhiều nhất (giá trị)', 'Vốn đang nằm ở đâu nhiều nhất. Bấm dòng để xem lịch sử bán.', mkTable(topBy(L, 10), 'top-gia-tri-ton')),
      V.card('Top 10 tồn dư / không bán', `Đủ bán trên ${st.overDays} ngày hoặc không bán trong ${K.window.days} ngày gần nhất`, mkTable(topBy(L.filter((p) => p.status === 'over' || p.status === 'slow'), 10), 'top-ton-du'))));

    return root;
  };
})();
