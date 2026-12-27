/* Trang Tổng quan */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;

  SD.views.overview = (S) => {
    const M = S.M, f = S.cur(), cf = S.cmpFlt();
    const T = C.totals(M, f);
    const T0 = cf ? C.totals(M, cf) : null;
    const cmpHasData = T0 && C.monthsBetween(cf.from, cf.to).some((m) => M.info[m]);
    const base = cmpHasData ? T0 : null;
    const ser = C.series(M, { cm: f.cm, groups: f.groups });
    const inPeriod = ser.filter((s) => s.m >= f.from && s.m <= f.to);
    const perDay = T.days ? T.r / T.days : 0;
    const perDay0 = base && base.days ? base.r / base.days : null;
    const online = T.r ? T.ch[5] / (T.ch[1] + T.ch[3] + T.ch[5]) : 0;
    /* biểu đồ nhỏ: các tháng trong kỳ; kỳ ngắn hơn 6 tháng thì lấy 12 tháng tính đến tháng cuối kỳ */
    const trail = inPeriod.length >= 6 ? inPeriod : ser.filter((s) => s.m <= f.to).slice(-12);
    const per = trail.map((s) => C.totals(M, Object.assign({}, f, { from: s.m, to: s.m })));
    const line = (get) => U.spark(per.map(get));
    const share = (t) => (t.r ? t.ch[5] / (t.ch[1] + t.ch[3] + t.ch[5]) : 0);
    const online0 = base && base.r ? base.ch[5] / (base.ch[1] + base.ch[3] + base.ch[5]) : null;
    /* tháng chưa hết: % và bảng so chỉ lấy cùng số ngày ở cả hai kỳ (A đang xem, B đối chiếu) */
    const same = base ? SD.sameDays.of(S, C.monthsBetween(f.from, f.to), C.monthsBetween(cf.from, cf.to), { sd: true }) : null;
    const cm = same ? same.M : M;
    const A = same ? C.totals(cm, f) : T, B = same ? C.totals(cm, cf) : base;
    const cmpText = !base ? '' : same ? `${same.label} so ${same.baseLabel}` : 'vs ' + S.cmpLabel();
    const cmpWord = same ? same.baseLabel : S.cmpLabel();

    const root = h('div');
    const lay = V.page(root);
    V.periodNotes(S).forEach((n) => lay.alert(n));

    const ctx = { S, f, cf: base ? cf : null, cmpName: base ? S.cmpLabel() : '', same };
    const card = (o, key) => SD.drill.kpi(o, () => Object.assign(SD.sundayDrill.period(ctx, key), { reports }));
    lay.kpi(V.kpiGrid({ marginBottom: '14px' },
      card({ hero: true, title: 'Doanh thu (chưa VAT)', value: U.short(T.r), sub: U.vnd(T.r) + ' đ', delta: B ? C.pct(A.r, B.r) : undefined, cmpText }, 'r'),
      card({ title: 'Doanh thu bình quân / ngày', value: U.short(perDay), sub: `${T.days} ngày có dữ liệu`, delta: perDay0 ? C.pct(A.r / A.days, B.r / B.days) : undefined, cmpText }, 'perDay'),
      card({ title: 'Số lượng bán', value: U.int(T.q), unit: 'cái', delta: B ? C.pct(A.q, B.q) : undefined, cmpText, spark: line((t) => t.q) }, 'q'),
      card({ title: 'Giá bán bình quân', value: U.vnd(T.q ? T.r / T.q : 0), unit: 'đ/cái', delta: B && B.q && A.q ? C.pct(A.r / A.q, B.r / B.q) : undefined, cmpText, spark: line((t) => (t.q ? t.r / t.q : 0)) }, 'price'),
      card({ title: 'Mã cha có bán', value: U.int(T.nParent), sub: `${U.int(T.nSku)} mã hàng`, delta: B ? C.pct(A.nParent, B.nParent) : undefined, cmpText }, 'parents'),
      card({ title: 'Tỷ trọng Online', value: U.pct0(online), delta: online0 !== null ? C.pct(share(A), share(B)) : undefined, cmpText, spark: line(share) }, 'online')));

    /* --- insight --- */
    const ins = [];
    const add = (kind, ic, ...t) => ins.push(h('div', { class: 'it ' + kind }, h('div', { class: 'ic' }, ic), h('div', null, ...t)));
    if (base) {
      const d = C.pct(A.r, B.r);
      if (d !== null) add(d >= 0 ? 'good' : 'bad', d >= 0 ? '▲' : '▼', same ? `Doanh thu ${same.label} ` : 'Doanh thu kỳ ', h('b', null, U.short(A.r)), ` — ${d >= 0 ? 'tăng' : 'giảm'} `, h('b', null, U.pct0(Math.abs(d))), ` so với ${cmpWord} (${U.short(B.r)}).`);
      if (perDay0 && T.partial && !same) {
        const dd = C.pct(perDay, perDay0);
        add(dd >= 0 ? 'good' : 'warn', '≈', 'Tính theo ngày (công bằng khi kỳ chưa đủ tháng): ', h('b', null, U.short(perDay) + '/ngày'), ` so với ${U.short(perDay0)}/ngày (${U.pctF(dd)}).`);
      }
    }
    const last = M.info[M.lastMonth];
    if (last.partial && f.to === M.lastMonth) {
      const s = ser[ser.length - 1];
      const proj = s.perDay * last.dim;
      const prevFull = ser.length > 1 ? ser[ser.length - 2] : null;
      add('info', 'i', `Ước tính ${U.monthVN(last.m)} nếu giữ tốc độ hiện tại (${U.short(s.perDay)}/ngày × ${last.dim} ngày): `, h('b', null, '≈ ' + U.short(proj)),
        prevFull ? ` — tháng trước ${U.short(prevFull.r)} (${U.pctF(C.pct(proj, prevFull.r))}). Chỉ là ngoại suy tuyến tính, chưa tính mùa vụ.` : '.');
    }
    const grp = C.groupBy(M, f, (F) => F.group).filter((g) => g.key !== C.OTHER_GROUP);
    if (grp.length) {
      grp.sort((a, b) => b.r - a.r);
      const share = grp[0].r / T.r;
      add('info', U.ico('star'), 'Nhóm lớn nhất: ', h('b', null, grp[0].key), ` (${U.pct0(share)} doanh thu). Top 3 nhóm chiếm ${U.pct0(grp.slice(0, 3).reduce((a, g) => a + g.r, 0) / T.r)}.`);
      if (cf && cmpHasData) {
        const g0 = new Map(C.groupBy(cm, cf, (F) => F.group).map((x) => [x.key, x.r]));
        const g1 = same ? C.groupBy(cm, f, (F) => F.group).filter((g) => g.key !== C.OTHER_GROUP) : grp;
        const mv = g1.map((g) => ({ k: g.key, d: g.r - (g0.get(g.key) || 0) })).sort((a, b) => b.d - a.d);
        if (mv[0] && mv[0].d > 0) add('good', '▲', 'Nhóm đóng góp tăng nhiều nhất: ', h('b', null, mv[0].k), ` (${U.short(mv[0].d)}).`);
        const w = mv[mv.length - 1];
        if (w && w.d < 0) add('bad', '▼', 'Nhóm giảm nhiều nhất: ', h('b', null, w.k), ` (${U.short(w.d)}).`);
      }
    }
    const par = C.groupBy(M, f, (F) => F.parent).filter((p) => !M.parents[p.key].isOther).sort((a, b) => b.r - a.r);
    if (par.length) {
      let cum = 0, n80 = 0;
      const tot = par.reduce((a, p) => a + Math.max(0, p.r), 0);
      for (const p of par) { cum += p.r; n80++; if (cum >= 0.8 * tot) break; }
      add('info', '◎', `${n80} mã cha tạo ra 80% doanh thu hàng hóa (trên tổng ${par.length} mã cha có bán). Top 10 chiếm ${U.pct0(par.slice(0, 10).reduce((a, p) => a + p.r, 0) / tot)}.`);
    }
    if (S.inv.rows.length) {
      const R = S.getR();
      const k = R.kpi.byStatus;
      const urgent = (k.out || 0) + (k.crit || 0);
      add(urgent ? 'warn' : 'good', urgent ? '!' : U.ico('check'), urgent ? [h('b', null, `${urgent} mã cha`), ` hết hàng hoặc sắp hết trước khi hàng mới về — `, h('a', { href: '#inventory' }, 'xem cảnh báo nhập hàng'), '.'] : 'Không có mã cha nào cần nhập gấp.');
      if (R.kpi.coverAll) add('info', '▣', `Tồn kho ${U.short(R.kpi.value)} (${U.int(R.kpi.stock)} cái), đủ bán khoảng ${U.int(R.kpi.coverAll)} ngày theo tốc độ ${R.kpi.window.days} ngày gần nhất.`);
    }

    reports(lay);

    /* biểu đồ và bảng của kỳ; popup chi tiết gọi lại đúng hàm này */
    function reports(lay) {
      /* --- biểu đồ tháng --- */
      const showN = Math.min(ser.length, Math.max(24, inPeriod.length));
      const view = ser.filter((s) => s.m <= f.to).slice(-showN); // dừng ở kỳ đang chọn
      const idx = new Map(ser.map((s, i) => [s.m, i]));
      const yoy = view.map((s) => { const i = idx.get(C.addMonths(s.m, -12)); return i === undefined ? null : ser[i].r; });
      const sh = (hex, p) => (p ? hex + '80' : hex);
      const mainChart = U.chart({
        data: { labels: view.map((s) => U.monthS(s.m)), datasets: [
          ...V.CH_ORDER.map((i) => ({ type: 'bar', label: V.CH_NAME[i], data: view.map((s) => s.ch[i * 2 + 1]), backgroundColor: view.map((s) => sh(V.CH_COL[i], s.partial)), stack: 's', order: 2 })),
          { type: 'line', label: 'Cùng tháng năm trước', data: yoy, borderColor: '#a3a8c7', borderDash: [5, 4], pointRadius: 0, borderWidth: 2, tension: .2, order: 1, spanGaps: true },
        ] },
        options: {
          interaction: { mode: 'index', intersect: false },
          plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.vnd(c.parsed.y)} đ`, footer: (it) => 'Tổng: ' + U.vnd(it.filter((x) => x.dataset.type === 'bar').reduce((a, x) => a + x.parsed.y, 0)) + ' đ' } } },
          scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: U.shortAxis } } },
        },
      }, 'lg');

      const gTop = grp.slice(0, 10);
      const grpChart = U.chart({
        type: 'bar',
        data: { labels: gTop.map((g) => g.key), datasets: [{ data: gTop.map((g) => g.r), backgroundColor: '#7a6cff', borderRadius: 4 }] },
        options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + U.vnd(c.parsed.x) + ' đ' } } }, scales: { x: { ticks: { callback: U.shortAxis } } } },
      }, 'sm');
      const chDonut = U.chart({
        type: 'doughnut',
        data: { labels: V.CH_ORDER.map((i) => V.CH_NAME[i]), datasets: [{ data: V.CH_ORDER.map((i) => T.ch[i * 2 + 1]), backgroundColor: V.CH_ORDER.map((i) => V.CH_COL[i]) }] },
        options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${U.vnd(c.parsed)} đ (${U.pct0(c.parsed / (T.ch[1] + T.ch[3] + T.ch[5]))})` } } } },
      }, 'sm');

      lay.chart(
        h('div', { class: 'grid g21', style: { marginBottom: '14px' } },
          V.card('Doanh thu theo tháng', 'Cột = từng kênh (cột nhạt = tháng chưa đủ ngày) · đường = cùng tháng năm trước', mainChart),
          V.card('Nhận định tự động', 'Rút ra từ số liệu của bộ lọc hiện tại', h('div', { class: 'ins' }, ins.map((x) => x.cloneNode(true))))),
        h('div', { class: 'grid g2', style: { marginBottom: '14px' } },
          V.card('Top 10 nhóm hàng', 'Doanh thu trong kỳ', grpChart),
          V.card('Cơ cấu kênh bán', 'Doanh thu trong kỳ', chDonut)));

      /* --- top mã cha --- */
      const par0 = cf && cmpHasData ? new Map(C.groupBy(M, cf, (F) => F.parent).map((x) => [x.key, x])) : null;
      const tot = par.reduce((a, p) => a + Math.max(0, p.r), 0) || 1;
      const rows = par.slice(0, 15);
      const sp = V.sparkMap(S, (F) => F.parent);
      lay.table(V.card('Top 15 mã cha bán chạy', 'Bấm vào một dòng để xem chi tiết biến thể, tồn kho và xu hướng', U.dataTable({
        rows, sort: { k: 'r', dir: 'desc' }, pageSize: 15, onRow: (r) => V.openProduct(S, r.key), csv: 'top-ma-cha',
        cols: [
          { k: 'i', label: '#', get: (r) => rows.indexOf(r) + 1, nosort: true },
          { k: 'key', label: 'Mã cha', get: (r) => r.key },
          { k: 'name', label: 'Tên', get: (r) => M.parents[r.key].name, cls: 'wrap' },
          { k: 'g', label: 'Nhóm', get: (r) => M.parents[r.key].group },
          { k: 'r', label: 'Doanh thu', num: true, get: (r) => r.r, fmt: U.vnd },
          { k: 'sh', label: '% Tổng', num: true, get: (r) => r.r / tot, fmt: (v) => U.pct0(v) },
          { k: 'q', label: 'SL', num: true, get: (r) => r.q, fmt: U.int },
          { k: 'chg', label: 'Δ DT', num: true, get: (r) => (par0 ? C.pct(r.r, (par0.get(r.key) || { r: 0 }).r) : null), fmt: (v) => (v === null ? '' : U.delta(v)) },
          { k: 'ch', label: 'Kênh', nosort: true, get: (r) => r.ch, fmt: (v) => V.chBar(v), noCsv: true },
          { k: 'sp', label: '12 tháng', nosort: true, get: (r) => r.key, fmt: (v) => U.spark(sp.get(v) || []), noCsv: true },
        ] }).el));
    }
    return root;
  };
})();
