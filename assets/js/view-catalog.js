/* Trang Nhóm hàng, Mã cha & mã hàng, Biến động */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;

  const hasCmp = (S, cf) => cf && C.monthsBetween(cf.from, cf.to).some((m) => S.M.info[m]);

  /* ---------- Nhóm hàng ---------- */
  function openGroup(S, g) {
    const M = S.M, f = S.cur();
    const ser = C.series(M, { cm: f.cm, groups: new Set([g]) });
    const par = C.groupBy(M, Object.assign({}, f, { groups: new Set([g]) }), (F) => F.parent).sort((a, b) => b.r - a.r);
    const body = h('div',
      V.card('Doanh thu nhóm theo tháng', 'Toàn bộ lịch sử', U.chart({
        type: 'bar', data: { labels: ser.map((s) => U.monthS(s.m)), datasets: [{ label: 'Doanh thu', data: ser.map((s) => s.r), backgroundColor: ser.map((s) => (s.partial ? '#bdb5ff' : '#7a6cff')) }] },
        options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + U.vnd(c.parsed.y) + ' đ' } } }, scales: { y: { ticks: { callback: U.shortAxis } }, x: { ticks: { maxTicksLimit: 14 } } } },
      }, 'sm')),
      h('div', { style: { marginTop: '14px' } }, V.card('Mã cha trong nhóm', 'Trong kỳ đang lọc', U.dataTable({
        rows: par, sort: { k: 'r', dir: 'desc' }, pageSize: 12, onRow: (r) => V.openProduct(S, r.key), csv: 'nhom-' + g, search: (r) => r.key + ' ' + M.parents[r.key].name,
        cols: [
          { k: 'key', label: 'Mã cha', get: (r) => r.key },
          { k: 'n', label: 'Tên', get: (r) => M.parents[r.key].name, cls: 'wrap' },
          { k: 'r', label: 'Doanh thu', num: true, get: (r) => r.r, fmt: U.vnd },
          { k: 'q', label: 'SL', num: true, get: (r) => r.q, fmt: U.int },
          { k: 'ch', label: 'Kênh', nosort: true, get: (r) => r.ch, fmt: V.chBar, noCsv: true },
          V.sparkCol(S, (r) => r.key),
        ] }).el)));
    U.modal('Nhóm hàng · ' + g, body, { width: '1100px' });
  }

  SD.views.groups = (S) => {
    const M = S.M, f = S.cur(), cf = S.cmpFlt();
    const base = hasCmp(S, cf);
    const cur = C.groupBy(M, f, (F) => F.group);
    const prev = base ? new Map(C.groupBy(M, cf, (F) => F.group).map((x) => [x.key, x])) : null;
    const T = C.totals(M, f);
    const sp = V.sparkMap(S, (F) => F.group);
    const parCnt = {};
    C.groupBy(M, f, (F) => F.parent).forEach((p) => { if (p.r > 0) { const g = M.parents[p.key].group; parCnt[g] = (parCnt[g] || 0) + 1; } });
    const rows = cur.filter((g) => g.r !== 0 || (prev && prev.has(g.key))).map((g) => {
      const p = prev && prev.get(g.key);
      return Object.assign(g, { p: p ? p.r : 0, dAbs: g.r - (p ? p.r : 0), nPar: parCnt[g.key] || 0 });
    });
    const root = h('div');
    const lay = V.page(root);
    V.periodNotes(S).forEach((n) => lay.alert(n));
    const top = [...rows].sort((a, b) => b.r - a.r).slice(0, 12);
    const T0 = base ? C.totals(M, cf) : null;
    const cmpText = base ? 'vs ' + S.cmpLabel() : '';
    lay.kpi(V.kpiGrid({},
      V.kpi({ hero: true, title: 'Doanh thu', value: U.short(T.r), sub: U.vnd(T.r) + ' đ', delta: base ? C.pct(T.r, T0.r) : undefined, cmpText }),
      V.kpi({ title: 'Số lượng bán', value: U.int(T.q), unit: 'cái', delta: base ? C.pct(T.q, T0.q) : undefined, cmpText }),
      V.kpi({ title: 'Nhóm có bán', value: U.int(rows.filter((g) => g.r > 0).length) }),
      V.kpi({ title: 'Nhóm dẫn đầu', value: top[0] ? top[0].key : '–', sub: top[0] && T.r ? U.pct0(top[0].r / T.r) + ' doanh thu' : '' })));
    lay.chart(h('div', { class: 'grid g2', style: { marginBottom: '14px' } },
      V.card('Doanh thu theo nhóm hàng', 'Top 12 nhóm — bấm vào cột để xem chi tiết nhóm', U.chart({
        type: 'bar', data: { labels: top.map((g) => g.key), datasets: [{ data: top.map((g) => g.r), backgroundColor: '#7a6cff', borderRadius: 4 }] },
        options: { indexAxis: 'y', onClick: (e, els) => { if (els.length) openGroup(S, top[els[0].index].key); }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + U.vnd(c.parsed.x) + ' đ' } } }, scales: { x: { ticks: { callback: U.shortAxis } } } },
      }, 'lg')),
      base ? V.card('Nhóm nào làm doanh thu thay đổi?', `Chênh lệch doanh thu so với ${S.cmpLabel()} — xanh: tăng, đỏ: giảm`, (() => {
        const mv = [...rows].sort((a, b) => Math.abs(b.dAbs) - Math.abs(a.dAbs)).slice(0, 12).sort((a, b) => b.dAbs - a.dAbs);
        return U.chart({ type: 'bar', data: { labels: mv.map((g) => g.key), datasets: [{ data: mv.map((g) => g.dAbs), backgroundColor: mv.map((g) => (g.dAbs >= 0 ? '#34c27a' : '#f0527a')), borderRadius: 4 }] },
          options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + U.vnd(c.parsed.x) + ' đ' } } }, scales: { x: { ticks: { callback: U.shortAxis } } } } }, 'lg');
      })()) : V.card('Tỷ trọng nhóm hàng', null, U.chart({ type: 'doughnut', data: { labels: top.map((g) => g.key), datasets: [{ data: top.map((g) => g.r), backgroundColor: U.PAL }] }, options: { plugins: { legend: { position: 'right' } } } }, 'lg'))));
    lay.table(V.card('Bảng nhóm hàng', 'Bấm vào dòng để xem xu hướng và các mã cha trong nhóm', U.dataTable({
      rows, sort: { k: 'r', dir: 'desc' }, pageSize: 20, onRow: (r) => openGroup(S, r.key), csv: 'nhom-hang', search: (r) => r.key,
      cols: [
        { k: 'key', label: 'Nhóm hàng', get: (r) => r.key },
        { k: 'r', label: 'Doanh thu', num: true, get: (r) => r.r, fmt: U.vnd },
        { k: 'sh', label: '% Tổng', num: true, get: (r) => (T.r ? r.r / T.r : 0), fmt: (v) => U.pct0(v) },
        { k: 'p', label: 'Kỳ so sánh', num: true, get: (r) => (base ? r.p : null), fmt: (v) => (v === null ? '' : U.vnd(v)) },
        { k: 'dAbs', label: 'Chênh lệch', num: true, get: (r) => (base ? r.dAbs : null), fmt: (v) => (v === null ? '' : h('span', { class: v >= 0 ? 'up-t' : 'down-t' }, (v > 0 ? '+' : '') + U.vnd(v))) },
        { k: 'chg', label: 'Δ %', num: true, get: (r) => (base ? C.pct(r.r, r.p) : null), fmt: (v) => (v === null ? '' : U.delta(v)), val: (r) => (base ? C.pct(r.r, r.p) : null) },
        { k: 'q', label: 'SL', num: true, get: (r) => r.q, fmt: U.int },
        { k: 'asp', label: 'Giá TB', num: true, get: (r) => (r.q ? r.r / r.q : 0), fmt: U.vnd },
        { k: 'np', label: 'Mã cha có bán', num: true, get: (r) => r.nPar, fmt: U.int },
        { k: 'ch', label: 'Kênh', nosort: true, get: (r) => r.ch, fmt: V.chBar, noCsv: true },
        { k: 'sp', label: '12 tháng', nosort: true, get: (r) => r.key, fmt: (v) => U.spark(sp.get(v) || []), noCsv: true },
      ],
      footer: (rs) => ['Tổng', U.vnd(rs.reduce((a, r) => a + r.r, 0)), '', '', '', '', U.int(rs.reduce((a, r) => a + r.q, 0)), '', U.int(rs.reduce((a, r) => a + r.nPar, 0)), '', ''],
    }).el));
    return root;
  };

  /* ---------- Mã cha & mã hàng ---------- */
  let pMode = 'parent', pAbc = 'all', pOther = false, pStock = 'all';
  SD.views.products = (S) => {
    const M = S.M, f = S.cur(), cf = S.cmpFlt();
    const base = hasCmp(S, cf);
    const root = h('div');
    const draw = () => {
      root.replaceChildren();
      const lay = V.page(root);
      V.periodNotes(S).forEach((n) => lay.alert(n));
      const R = S.inv.rows.length ? S.getR() : null;
      const rmap = R ? new Map(R.list.map((p) => [p.code, p])) : new Map();
      const kmap = new Map();
      if (R) R.list.forEach((p) => p.kids.forEach((k) => kmap.set(k.sku, k)));
      const keyFn = pMode === 'parent' ? (F) => F.parent : (F) => F.sku;
      let cur = C.groupBy(M, f, keyFn);
      const prev = base ? new Map(C.groupBy(M, cf, keyFn).map((x) => [x.key, x])) : null;
      const isOther = (k) => (pMode === 'parent' ? M.parents[k].isOther : M.prod[k].isOther);
      if (!pOther) cur = cur.filter((x) => !isOther(x.key));
      cur = cur.filter((x) => x.r !== 0 || x.q !== 0);
      const tot = cur.reduce((a, x) => a + Math.max(0, x.r), 0) || 1;
      C.abc(cur, (x) => x.r);
      const counts = { A: 0, B: 0, C: 0 }, revs = { A: 0, B: 0, C: 0 };
      cur.forEach((x) => { counts[x._class]++; revs[x._class] += Math.max(0, x.r); });
      const sp = V.sparkMap(S, keyFn);
      const rec = V.recentMap(M, f.cm, keyFn);
      const recSku = pMode === 'parent' ? V.recentMap(M, f.cm, (F) => F.sku) : rec;
      let rows = cur;
      if (pAbc !== 'all') rows = rows.filter((x) => x._class === pAbc);
      if (pStock !== 'all' && R) rows = rows.filter((x) => { const s = pMode === 'parent' ? (rmap.get(x.key) || {}).status : (kmap.get(x.key) || {}).status; return pStock === 'alert' ? ['out', 'crit', 'warn', 'part'].includes(s) : s === pStock; });
      const name = (k) => (pMode === 'parent' ? M.parents[k].name : M.prod[k].name);
      const grp = (k) => (pMode === 'parent' ? M.parents[k].group : M.prod[k].group);

      lay.kpi(h('div', { class: 'grid g3', style: { marginBottom: '14px' } }, ['A', 'B', 'C'].map((c) =>
        h('div', Object.assign({ class: 'card kpi', role: 'button', style: { cursor: 'pointer', outline: pAbc === c ? '2px solid var(--brand)' : 'none' }, onclick: () => { pAbc = pAbc === c ? 'all' : c; draw(); } }, SD.press),
          h('div', { class: 't' }, 'Hạng ' + c + { A: ' · bán chạy (80% doanh thu)', B: ' · trung bình (15% tiếp)', C: ' · đuôi dài (5% cuối)' }[c]),
          h('div', { class: 'v' }, U.int(counts[c]), h('small', null, pMode === 'parent' ? 'mã cha' : 'mã hàng')),
          h('div', { class: 'd' }, h('span', { class: 'mute' }, `${U.pct0(revs[c] / tot)} doanh thu · ${U.short(revs[c])}`))))));

      const cols = [
        { k: 'rank', label: '#', get: (r) => r._rank, num: true },
        { k: 'key', label: pMode === 'parent' ? 'Mã cha' : 'Mã hàng', get: (r) => r.key },
        { k: 'name', label: 'Tên', get: (r) => name(r.key), cls: 'wrap' },
        pMode === 'sku' ? { k: 'par', label: 'Mã cha', get: (r) => M.prod[r.key].parent } : null,
        { k: 'g', label: 'Nhóm', get: (r) => grp(r.key) },
        { k: 'r', label: 'Doanh thu', num: true, get: (r) => r.r, fmt: U.vnd },
        { k: 'sh', label: '% Tổng', num: true, get: (r) => r.r / tot, fmt: (v) => U.pct0(v, 2) },
        { k: 'cum', label: 'Lũy kế', num: true, get: (r) => r._cum, fmt: (v) => U.pct0(v, 0), title: 'Tỷ lệ lũy kế theo thứ hạng (Pareto)' },
        { k: 'abc', label: 'ABC', get: (r) => r._class, fmt: (v) => h('span', { class: 'tg abc-' + v }, v) },
        { k: 'q', label: 'SL', num: true, get: (r) => r.q, fmt: U.int },
        { k: 'asp', label: 'Giá TB', num: true, get: (r) => (r.q ? r.r / r.q : 0), fmt: U.vnd },
        ...V.recentCols(M, rec),
        base ? { k: 'chg', label: 'Δ DT', num: true, title: 'So với ' + S.cmpLabel(), get: (r) => C.pct(r.r, (prev.get(r.key) || { r: 0 }).r), fmt: (v) => (v === null ? h('span', { class: 'dl flat' }, 'mới') : U.delta(v)), val: (r) => { const p = C.pct(r.r, (prev.get(r.key) || { r: 0 }).r); return p === null ? 9e9 : p; } } : null,
        { k: 'ch', label: 'Kênh', nosort: true, get: (r) => r.ch, fmt: V.chBar, noCsv: true },
        { k: 'sp', label: '12 tháng', nosort: true, get: (r) => r.key, fmt: (v) => U.spark(sp.get(v) || []), noCsv: true },
        R ? { k: 'stock', label: 'Tồn', num: true, cls: 'stk', get: (r) => { const o = pMode === 'parent' ? rmap.get(r.key) : kmap.get(r.key); return o ? o.stock : null; }, fmt: (v) => (v === null ? '–' : U.int(v)) } : null,
        R ? { k: 'cover', label: 'Ngày tồn', num: true, get: (r) => { const o = pMode === 'parent' ? rmap.get(r.key) : kmap.get(r.key); return o ? o.cover : null; }, fmt: (v) => (v === null ? '' : v === Infinity ? '∞' : U.int(v)) } : null,
        R ? { k: 'st', label: 'Cảnh báo', get: (r) => { const o = pMode === 'parent' ? rmap.get(r.key) : kmap.get(r.key); return o ? o.status : null; }, fmt: (v) => (v ? h('span', { class: 'tg ' + C.STATUS[v].cls }, C.STATUS[v].label) : '') } : null,
      ].filter(Boolean);

      const kidTable = (r) => {
        const ks = C.groupBy(M, Object.assign({}, f, { parent: r.key }), (F) => F.sku).sort((a, b) => b.r - a.r);
        const kp = base ? new Map(C.groupBy(M, Object.assign({}, cf, { parent: r.key }), (F) => F.sku).map((x) => [x.key, x])) : null;
        return h('div', { class: 'kidwrap' }, h('table', { class: 't kid' },
          h('thead', null, h('tr', null, ['Mã hàng', 'Tên', 'Doanh thu', 'SL', V.m1(), '3T', '6T', base ? 'Δ DT' : null, R ? 'Tồn' : null, R ? 'Ngày tồn' : null, R ? 'Cảnh báo' : null].filter(Boolean).map((x, i) => h('th', { class: i > 1 ? 'num' : '' }, x)))),
          h('tbody', null, ks.map((k) => {
            const o = kmap.get(k.key);
            return h('tr', null,
              h('td', null, k.key), h('td', { class: 'wrap' }, M.prod[k.key].name), h('td', { class: 'num' }, U.vnd(k.r)), h('td', { class: 'num' }, U.int(k.q)),
              ...(recSku.get(k.key) || [0, 0, 0]).map((x) => h('td', { class: 'num' }, U.int(x))),
              base ? h('td', { class: 'num' }, (() => { const p = C.pct(k.r, (kp.get(k.key) || { r: 0 }).r); return p === null ? h('span', { class: 'dl flat' }, 'mới') : U.delta(p); })()) : null,
              R ? h('td', { class: 'num stk' }, o ? U.int(o.stock) : '–') : null,
              R ? h('td', { class: 'num' }, o ? (o.cover === Infinity ? '∞' : U.int(o.cover)) : '') : null,
              R ? h('td', { class: 'num' }, o ? h('span', { class: 'tg ' + C.STATUS[o.status].cls }, C.STATUS[o.status].label) : '') : null);
          })),
          (() => {
            const sm = (f) => ks.reduce((a, k) => a + f(k), 0);
            const sr = (i) => ks.reduce((a, k) => a + ((recSku.get(k.key) || [0, 0, 0])[i] || 0), 0);
            return h('tfoot', null, h('tr', null, h('td', null, 'Tổng cộng'), h('td', null), h('td', { class: 'num' }, U.vnd(sm((k) => k.r))), h('td', { class: 'num' }, U.int(sm((k) => k.q))),
              h('td', { class: 'num' }, U.int(sr(0))), h('td', { class: 'num' }, U.int(sr(1))), h('td', { class: 'num' }, U.int(sr(2))),
              base ? h('td') : null, R ? h('td', { class: 'num' }, U.int(sm((k) => (kmap.get(k.key) || {}).stock || 0))) : null, R ? h('td') : null, R ? h('td') : null));
          })()));
      };

      const tbl = U.dataTable({
        rows, sort: { k: 'r', dir: 'desc' }, pageSize: 30, csv: pMode === 'parent' ? 'ma-cha' : 'ma-hang',
        search: (r) => r.key + ' ' + name(r.key) + ' ' + grp(r.key), searchPh: 'Tìm mã, tên, nhóm…',
        onRow: pMode === 'parent' ? (r) => V.openProduct(S, r.key) : (r) => V.openProduct(S, M.prod[r.key].parent),
        expand: pMode === 'parent' ? kidTable : null, rowId: (r) => r.key, canExpand: (r) => M.parents[r.key].skus.length > 1,
        cols,
        footer: (rs) => cols.map((c, i) => (i === 1 ? 'Tổng ' + U.int(rs.length) : c.k === 'r' ? U.vnd(rs.reduce((a, r) => a + r.r, 0)) : c.k === 'q' ? U.int(rs.reduce((a, r) => a + r.q, 0)) : '')),
        toolbar: [
          V.select([['parent', 'Xem theo mã cha'], ['sku', 'Xem theo mã hàng (SKU)']], pMode, (v) => { pMode = v; draw(); }),
          V.select([['all', 'Mọi hạng ABC'], ['A', 'Hạng A'], ['B', 'Hạng B'], ['C', 'Hạng C']], pAbc, (v) => { pAbc = v; draw(); }),
          R ? V.select([['all', 'Mọi trạng thái tồn'], ['alert', 'Cần nhập (hết / gấp / sắp)'], ['over', 'Tồn dư'], ['ok', 'Đủ hàng'], ['slow', 'Không bán']], pStock, (v) => { pStock = v; draw(); }) : null,
          V.toggle('Hiện "Nhóm khác"', pOther, () => { pOther = !pOther; draw(); }, 'Phí giao hàng, "Hàng bán trên Shopee" gộp, phụ thu…'),
        ],
      });
      lay.table(V.card(pMode === 'parent' ? 'Danh sách mã cha' : 'Danh sách mã hàng', pMode === 'parent' ? 'Bấm + để xổ các biến thể (màu/size), bấm dòng để xem chi tiết' : 'Từng mã hàng (SKU) riêng lẻ', tbl.el));
    };
    draw();
    return root;
  };

  /* ---------- Biến động ---------- */
  SD.views.movers = (S) => {
    const M = S.M, f = S.cur(), cf = S.cmpFlt();
    const root = h('div');
    const lay = V.page(root);
    V.periodNotes(S).forEach((n) => lay.alert(n));
    if (!hasCmp(S, cf)) {
      lay.alert(V.banner('info', 'Cần chọn "So với: Kỳ trước" hoặc "Cùng kỳ năm trước" và kỳ so sánh phải có dữ liệu để xem biến động.'));
      return root;
    }
    const cur = new Map(C.groupBy(M, f, (F) => F.parent).map((x) => [x.key, x]));
    const prev = new Map(C.groupBy(M, cf, (F) => F.parent).map((x) => [x.key, x]));
    const keys = new Set([...cur.keys(), ...prev.keys()]);
    const all = [];
    for (const k of keys) {
      if (M.parents[k].isOther) continue;
      const a = cur.get(k) ? cur.get(k).r : 0, b = prev.get(k) ? prev.get(k).r : 0;
      all.push({ key: k, a, b, d: a - b, p: C.pct(a, b), qa: cur.get(k) ? cur.get(k).q : 0, ch: (cur.get(k) || prev.get(k)).ch });
    }
    const T = C.totals(M, f), T0 = C.totals(M, cf);
    const { up, down, nw, stop } = V.movers(all);
    const sum = (arr, k) => arr.reduce((a, x) => a + x[k], 0);

    lay.kpi(V.kpiGrid({ marginBottom: '14px' },
      V.kpi({ title: 'Thay đổi doanh thu', value: U.short(T.r - T0.r), delta: C.pct(T.r, T0.r), cmpText: 'vs ' + S.cmpLabel() }),
      V.kpi({ title: 'Mã cha tăng', value: U.int(up.length), sub: '+' + U.short(sum(up, 'd')) }),
      V.kpi({ title: 'Mã cha giảm', value: U.int(down.length), sub: U.short(sum(down, 'd')) }),
      V.kpi({ title: 'Hàng mới bán', value: U.int(nw.length), sub: '+' + U.short(sum(nw, 'a')) }),
      V.kpi({ title: 'Hàng ngừng bán', value: U.int(stop.length), sub: '-' + U.short(sum(stop, 'b')), invert: true })));

    const tbl = (title, hint, list, kind) => V.card(title, hint, U.dataTable({
      rows: list, sort: { k: kind === 'stop' ? 'b' : kind === 'new' ? 'a' : 'd', dir: kind === 'down' ? 'asc' : 'desc' }, pageSize: 10, csv: 'bien-dong-' + kind, onRow: (r) => V.openProduct(S, r.key), search: (r) => r.key + ' ' + M.parents[r.key].name,
      cols: [
        { k: 'key', label: 'Mã cha', get: (r) => r.key },
        { k: 'n', label: 'Tên', get: (r) => M.parents[r.key].name, cls: 'wrap' },
        { k: 'a', label: 'Kỳ này', num: true, get: (r) => r.a, fmt: U.vnd },
        { k: 'b', label: 'Kỳ so sánh', num: true, get: (r) => r.b, fmt: U.vnd },
        { k: 'd', label: 'Chênh lệch', num: true, get: (r) => r.d, fmt: (v) => h('span', { class: v >= 0 ? 'up-t' : 'down-t' }, (v > 0 ? '+' : '') + U.vnd(v)) },
        kind === 'up' || kind === 'down' ? { k: 'p', label: 'Δ %', num: true, get: (r) => r.p, fmt: (v) => (v === null ? '' : U.delta(v)) } : null,
        { k: 'ch', label: 'Kênh', title: kind === 'stop' ? 'Chia kênh ở kỳ so sánh' : 'Chia kênh ở kỳ này', nosort: true, noCsv: true, get: (r) => r.ch, fmt: V.chBar },
        V.sparkCol(S, (r) => r.key),
      ].filter(Boolean) }).el);
    lay.table(h('div', { class: 'grid g2' },
      tbl('Tăng mạnh nhất', 'Đóng góp tăng doanh thu lớn nhất (mã có bán ở cả hai kỳ)', up, 'up'),
      tbl('Giảm mạnh nhất', 'Mất doanh thu nhiều nhất (mã còn bán)', down, 'down'),
      tbl('Hàng mới bán', 'Không có doanh thu ở kỳ so sánh, nay đã bán', nw, 'new'),
      tbl('Hàng ngừng bán', 'Có doanh thu ở kỳ so sánh, kỳ này không còn bán', stop, 'stop')));
    return root;
  };
})();
