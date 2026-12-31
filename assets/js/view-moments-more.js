/* Các mục con của moments, bố cục như các trang SUNDAY: Xu hướng & mùa vụ, Nhóm hàng, Mã hàng, Biến động.
   Số chính theo công tắc VAT (common/vat.js). Doanh thu món = thành tiền trừ khuyến mại, chỉ có ở các ngày CukCuk đã kéo chi tiết món. */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;

  const gap = { marginTop: '14px' };
  const gapB = { marginBottom: '14px' };
  const { hasItems: dayHasItems } = V;
  const pad = (n) => String(n).padStart(2, '0');
  const today = () => { const t = new Date(); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); };
  const signed = (v) => h('span', { class: v >= 0 ? 'up-t' : 'down-t' }, (v > 0 ? '+' : '') + U.vnd(v));
  const sum = (arr, k) => arr.reduce((a, x) => a + x[k], 0);

  /* nhóm hàng suy từ chữ cái đầu của mã món (CukCuk chưa gửi nhóm) */
  const GROUPS = {
    CF: 'Cà phê', CB: 'Cà phê', CT: 'Cocktail', RH: 'Cocktail', SC: 'Cocktail', MT: 'Mocktail', TE: 'Trà & kombucha',
    JU: 'Nước ép & sinh tố', SB: 'Nước ép & sinh tố', WI: 'Rượu vang', BE: 'Bia', SH: 'Rượu shot', SO: 'Nước ngọt & nước suối',
    DE: 'Tráng miệng & kem', MLCF: 'Tráng miệng & kem', PA: 'Bánh ngọt', BR: 'Bánh mì & brunch', SE: 'Bánh mì & brunch',
    SM: 'Đồ ăn vặt', SN: 'Đồ ăn vặt', COM: 'Combo', ME: 'Hàng mang về', EX: 'Món thêm', ET: 'Món thêm', OATMILK: 'Món thêm',
  };
  const NO_CODE = 'undefined'; // các dòng CukCuk không có mã bị gộp chung một khóa
  const groupOf = (code) => (code === NO_CODE ? 'Không có mã' : GROUPS[code.match(/^[A-Za-z]*/)[0].toUpperCase()] || 'Khác');
  const codeText = (code) => (code === NO_CODE ? '–' : code);

  const day = (j, k) => {
    let n = 0, x = 0, r = 0;
    for (const b of Object.values(j.days[k].b || {})) { n += b.n; x += b.amt - b.disc; r += b.tot || 0; }
    const [main, other] = SD.vat.pick(x, r); // x = số đang chọn xem, r = số còn lại
    return { d: k, n, x: main, r: other };
  };
  const hasItems = (j, k) => dayHasItems(j.days[k]);
  const itemDays = (j) => Object.keys(j.days).filter((k) => hasItems(j, k)).sort();
  /* gộp món của nhiều ngày */
  function itemsOf(j, days) {
    const m = {};
    days.forEach((k) => {
      for (const b of Object.values(j.days[k].b || {})) {
        const up = SD.vat.ratio(b.amt - b.disc, b.tot || 0);
        for (const [code, it] of Object.entries(b.it || {})) {
          const o = (m[code] = m[code] || { code, q: 0, x: 0 });
          o.name = code === NO_CODE ? 'Món không có mã (gộp nhiều món)' : it[0];
          o.group = groupOf(code);
          o.q += it[1]; o.x += (it[2] - it[3]) * up;
        }
      }
    });
    return Object.values(m);
  }
  const noItems = () => V.banner('info', 'Chưa có ngày nào kéo chi tiết món.');

  /* khung chung: tải dữ liệu moments rồi vẽ */
  const page = (paint) => (S) => {
    const root = h('div');
    let j = S.mom; // giữ bản đã tải: trang khác có thể xóa S.mom khi mã đăng nhập hết hạn
    const draw = () => {
      U.destroyCharts();
      root.replaceChildren();
      if (!Object.keys(j.days).length) { root.append(V.banner('info', 'Chưa có dữ liệu moments.')); return; }
      paint(j, root, draw);
    };
    if (j) draw();
    else {
      root.append(V.banner('info', 'Đang tải dữ liệu moments…'));
      SD.loadMoments(S).then(() => { j = S.mom; if (root.isConnected && j) draw(); }).catch((e) => {
        if (!root.isConnected) return;
        if (/Sai mã/.test(e.message)) { SD.momentsLogin(S, root); return; }
        root.replaceChildren(V.banner('warn', 'Không tải được dữ liệu moments: ' + e.message));
      });
    }
    return root;
  };

  /* ================= Xu hướng & mùa vụ ================= */
  let metric = 'r';
  SD.views['m-trends'] = page((j, root, draw) => {
    const days = Object.keys(j.days).sort().map((k) => { const o = day(j, k); return { d: o.d, r: o.x, gross: o.r, q: o.n }; });
    V.trendReport(root, { days, metric, onMetric: (k) => { metric = k; draw(); }, note: `Số tiền ${SD.vat.word()}. Ô có dấu * là tháng chưa đủ ngày.`,
      count: 'Số hóa đơn', countShort: 'Số HĐ', perCount: 'TB/HĐ', gross: true, csv: 'moments-doanh-thu-theo-thang',
      guide: [`Số chính ${SD.vat.word()}.`, 'Ngày chưa kéo từ CukCuk về làm tháng đó thấp hơn thực tế.'] });
  });

  /* ================= bộ lọc kỳ dùng cho ba trang theo món ================= */
  const catalogFlt = { preset: 'last', from: null, to: null, cmp: 'prev' };
  const moverFlt = { preset: 'd14', from: null, to: null, cmp: 'prev' };

  /* kỳ đếm theo ngày → số ngày của kỳ; kỳ khác xem theo tháng */
  const DAYS = { d7: 7, d14: 14, today: 1, yesterday: 1, week: 7, lastweek: 7 };

  /* từ bộ lọc ra: các ngày của kỳ này và kỳ so sánh, chỉ lấy ngày có chi tiết món, không tính hôm nay */
  function resolve(j, f) {
    const have = itemDays(j).filter((k) => k !== today());
    const months = [...new Set(have.map((k) => k.slice(0, 7)))];
    if (!have.length) return null;
    const range = (list) => (list.length ? (list.length === 1 ? U.dateVN(list[0]) : U.dateVN(list[0]) + '–' + U.dateVN(list[list.length - 1])) : '');
    const names = (list) => (list.length > 3 ? U.monthVN(list[0]) + ' → ' + U.monthVN(list[list.length - 1]) : list.map(U.monthVN).join(', '));
    let cur, prev = [], name, prevName = '';
    const n = DAYS[f.preset];
    if (n) {
      const q = SD.periods.range(f.preset);
      const to = q ? q.to : have[have.length - 1], from = q ? q.from : C.addDays(to, 1 - n);
      cur = have.filter((k) => k >= from && k <= to);
      name = range(cur);
      if (f.cmp === 'prev') prev = have.filter((k) => k >= C.addDays(from, -n) && k < from);
      if (f.cmp === 'yoy') { const set = new Set(cur.map((k) => (Number(k.slice(0, 4)) - 1) + k.slice(4))); prev = have.filter((k) => set.has(k)); }
      prevName = range(prev);
    } else {
      const quick = SD.periods.monthsIn(f.preset, months);
      if (quick.length) { f.from = quick[0]; f.to = quick[quick.length - 1]; }
      if (f.preset === 'last') { f.from = f.to = months[months.length - 1]; }
      if (f.preset === 'all') { f.from = months[0]; f.to = months[months.length - 1]; }
      if (!months.includes(f.from)) f.from = months[months.length - 1];
      if (!months.includes(f.to) || f.to < f.from) f.to = f.from;
      const inSel = months.filter((m) => m >= f.from && m <= f.to);
      cur = have.filter((k) => inSel.includes(k.slice(0, 7)));
      name = names(inSel);
      /* kỳ trước = các tháng có chi tiết liền trước đó; bỏ qua tháng trống và tháng chỉ có dưới 7 ngày */
      const before = months.filter((m) => m < f.from && have.filter((k) => k.slice(0, 7) === m).length >= 7).slice(-inSel.length);
      const pm = f.cmp === 'prev' ? before : f.cmp === 'yoy' ? inSel.map((m) => C.addMonths(m, -12)).filter((m) => months.includes(m)) : [];
      prev = have.filter((k) => pm.includes(k.slice(0, 7)));
      prevName = names(pm);
    }
    /* hai kỳ khác số ngày thì quy kỳ so sánh về cùng số ngày với kỳ này */
    return { cur, prev, name, prevName, months, have, scale: prev.length ? cur.length / prev.length : 0 };
  }

  function filterBar(j, f, p, draw) {
    const monthSel = (val, onPick) => V.select(p.months.slice().reverse().map((m) => [m, U.monthVN(m)]), val, (v) => { f.preset = 'custom'; onPick(v); draw(); });
    const byMonth = !DAYS[f.preset];
    /* chỉ đưa ra kỳ chọn nhanh đang có ngày bán (hôm nay không tính nên không hiện) */
    const has = (k) => { const q = SD.periods.range(k); return p.have.some((d) => d >= q.from && d <= q.to); };
    const quick = [...SD.periods.DAILY.filter(has), ...SD.periods.MONTHLY.filter((k) => SD.periods.monthsIn(k, p.months).length)];
    const home = f === moverFlt ? 'd14' : 'last'; // kỳ mặc định của trang
    return V.filterCard(
      V.fields(
        V.field('Kỳ', V.periodSelect(['last', ...quick, 'd7', 'd14', 'all', 'custom'], f.preset, (v) => { f.preset = v; draw(); })),
        byMonth ? V.field('Từ tháng', monthSel(f.from, (v) => { f.from = v; if (f.to < v) f.to = v; })) : null,
        byMonth ? V.field('Đến tháng', monthSel(f.to, (v) => { f.to = v; if (f.from > v) f.from = v; })) : null,
        V.field('So với', V.select(V.CMP, f.cmp, (v) => { f.cmp = v; draw(); }))),
      f.preset !== home || f.cmp !== 'prev' ? V.chipRow(null, V.clearBtn(() => { f.preset = home; f.cmp = 'prev'; draw(); })) : null);
  }

  function notes(j, f, p) {
    const gaps = 'Chi tiết món chỉ có ở: ' + p.months.map(U.monthVN).join(', ') + '.';
    const cmp = f.cmp === 'none' ? '' : p.prev.length
      ? ` So với ${p.prevName} (${p.prev.length} ngày)` + (p.cur.length !== p.prev.length ? `, quy về cùng ${p.cur.length} ngày.` : '.')
      : ' Kỳ so sánh không có chi tiết món nên không so được.';
    return V.banner('info', h('b', null, `Kỳ này: ${p.name} (${p.cur.length} ngày có chi tiết).`), cmp + ` Doanh thu món ${SD.vat.word()}. ` + gaps);
  }

  /* doanh thu bình quân/ngày theo từng tháng có chi tiết, cho biểu đồ nhỏ và hộp chi tiết */
  function history(j, months, have, keyFn) {
    const out = new Map();
    months.forEach((m, i) => {
      const days = have.filter((k) => k.slice(0, 7) === m);
      itemsOf(j, days).forEach((o) => {
        const k = keyFn(o);
        if (!out.has(k)) out.set(k, months.map(() => 0));
        out.get(k)[i] += o.x / days.length;
      });
    });
    return out;
  }
  const historyChart = (months, values) => U.chart({
    type: 'bar',
    data: { labels: months.map(U.monthS), datasets: [{ data: values.map((v) => Math.round(v)), backgroundColor: '#7a6cff', borderRadius: 4 }] },
    options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${U.vnd(c.parsed.y)} đ/ngày` } } }, scales: { y: { ticks: { callback: U.shortAxis } } } },
  }, 'sm');
  const sparkTitle = 'Doanh thu bình quân/ngày ở các tháng có chi tiết';

  /* ================= Nhóm hàng ================= */
  SD.views['m-groups'] = page((j, root, draw) => {
    const f = catalogFlt, p = resolve(j, f);
    const lay = V.page(root);
    if (!p) { lay.alert(noItems()); return; }
    lay.filter(filterBar(j, f, p, draw));
    lay.alert(h('div', { style: gapB }, notes(j, f, p)));
    const base = p.prev.length > 0;
    const items = itemsOf(j, p.cur), pitems = itemsOf(j, p.prev);
    const map = {};
    const g = (key) => (map[key] = map[key] || { key, r: 0, p: 0, q: 0, n: 0 });
    items.forEach((o) => { const t = g(o.group); t.r += o.x; t.q += o.q; t.n++; });
    pitems.forEach((o) => { g(o.group).p += o.x * p.scale; });
    const rows = Object.values(map).map((t) => Object.assign(t, { dAbs: t.r - t.p }));
    const T = sum(rows, 'r') || 1;
    const sp = history(j, p.months, p.have, (o) => o.group);

    const best = [...rows].sort((a, b) => b.r - a.r)[0];
    const sumR = sum(rows, 'r'), cmpText = base ? 'vs ' + p.prevName : '';
    lay.kpi(V.kpiGrid({},
      V.kpi({ hero: true, title: `Doanh thu món (${SD.vat.word()})`, value: U.short(sumR), sub: U.vnd(sumR) + ' đ', delta: base ? C.pct(sumR, sum(rows, 'p')) : undefined, cmpText }),
      V.kpi({ title: 'Số lượng bán', value: U.int(sum(rows, 'q')), unit: 'món' }),
      V.kpi({ title: 'Nhóm có bán', value: U.int(rows.filter((x) => x.r > 0).length) }),
      V.kpi({ title: 'Nhóm dẫn đầu', value: best ? best.key : '–', sub: best && sumR ? U.pct0(best.r / sumR) + ' doanh thu' : '' })));

    const open = (key) => U.modal('Nhóm hàng · ' + key, h('div', null,
      V.card('Doanh thu bình quân/ngày theo tháng', 'Các tháng có chi tiết món', historyChart(p.months, sp.get(key) || [])),
      h('div', { style: gap }, V.card('Món trong nhóm', 'Trong kỳ đang lọc', U.dataTable({
        rows: items.filter((o) => o.group === key), sort: { k: 'r', dir: 'desc' }, pageSize: 12, csv: 'moments-nhom-' + key,
        search: (o) => o.code + ' ' + o.name,
        cols: [
          { k: 'code', label: 'Mã', get: (o) => codeText(o.code) },
          { k: 'n', label: 'Tên món', get: (o) => o.name, cls: 'wrap' },
          { k: 'r', label: 'Doanh thu', num: true, get: (o) => o.x, fmt: U.vnd },
          { k: 'q', label: 'SL', num: true, get: (o) => o.q, fmt: U.int },
        ] }).el))), { width: '1100px' });

    const top = [...rows].sort((a, b) => b.r - a.r).slice(0, 12);
    const hbar = (list, data, colors, onClick) => U.chart({
      type: 'bar', data: { labels: list.map((x) => x.key), datasets: [{ data, backgroundColor: colors, borderRadius: 4 }] },
      options: { indexAxis: 'y', onClick, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + U.vnd(c.parsed.x) + ' đ' } } }, scales: { x: { ticks: { callback: U.shortAxis } } } },
    }, 'lg');
    const mv = [...rows].sort((a, b) => Math.abs(b.dAbs) - Math.abs(a.dAbs)).slice(0, 12).sort((a, b) => b.dAbs - a.dAbs);
    lay.chart(h('div', { class: 'grid g2', style: gapB },
      V.card('Doanh thu theo nhóm hàng', 'Top 12 nhóm — bấm vào cột để xem chi tiết nhóm', hbar(top, top.map((x) => x.r), '#7a6cff', (e, els) => { if (els.length) open(top[els[0].index].key); })),
      base ? V.card('Nhóm nào làm doanh thu thay đổi?', `Chênh lệch so với ${p.prevName} — xanh: tăng, đỏ: giảm`, hbar(mv, mv.map((x) => x.dAbs), mv.map((x) => (x.dAbs >= 0 ? '#34c27a' : '#f0527a'))))
        : V.card('Tỷ trọng nhóm hàng', null, U.chart({ type: 'doughnut', data: { labels: top.map((x) => x.key), datasets: [{ data: top.map((x) => x.r), backgroundColor: U.PAL }] }, options: { plugins: { legend: { position: 'right' } } } }, 'lg'))));

    lay.table(V.card('Bảng nhóm hàng', 'Bấm vào dòng để xem xu hướng và các món trong nhóm. Nhóm được suy từ chữ cái đầu của mã món.', U.dataTable({
      rows, sort: { k: 'r', dir: 'desc' }, pageSize: 30, onRow: (r) => open(r.key), csv: 'moments-nhom-hang', search: (r) => r.key,
      cols: [
        { k: 'key', label: 'Nhóm hàng', get: (r) => r.key },
        { k: 'r', label: 'Doanh thu', num: true, get: (r) => r.r, fmt: U.vnd },
        { k: 'sh', label: '% Tổng', num: true, get: (r) => r.r / T, fmt: (v) => U.pct0(v) },
        { k: 'p', label: 'Kỳ so sánh', num: true, get: (r) => (base ? r.p : null), fmt: (v) => (v === null ? '' : U.vnd(v)) },
        { k: 'dAbs', label: 'Chênh lệch', num: true, get: (r) => (base ? r.dAbs : null), fmt: (v) => (v === null ? '' : signed(v)) },
        { k: 'chg', label: 'Δ %', num: true, get: (r) => (base ? C.pct(r.r, r.p) : null), fmt: (v) => (v === null ? '' : U.delta(v)) },
        { k: 'q', label: 'SL', num: true, get: (r) => r.q, fmt: U.int },
        { k: 'asp', label: 'Giá TB', num: true, get: (r) => (r.q ? r.r / r.q : 0), fmt: U.vnd },
        { k: 'np', label: 'Món có bán', num: true, get: (r) => r.n, fmt: U.int },
        { k: 'sp', label: 'Theo tháng', title: sparkTitle, nosort: true, get: (r) => r.key, fmt: (v) => U.spark(sp.get(v) || []), noCsv: true },
      ],
      footer: (rs) => ['Tổng', U.vnd(sum(rs, 'r')), '', base ? U.vnd(sum(rs, 'p')) : '', '', '', U.int(sum(rs, 'q')), '', U.int(sum(rs, 'n')), ''],
    }).el));
  });

  /* ================= Mã hàng ================= */
  let iAbc = 'all', iGroup = 'all';
  SD.views['m-items'] = page((j, root, draw) => {
    const f = catalogFlt, p = resolve(j, f);
    const lay = V.page(root);
    if (!p) { lay.alert(noItems()); return; }
    lay.filter(filterBar(j, f, p, draw));
    lay.alert(h('div', { style: gapB }, notes(j, f, p)));
    const base = p.prev.length > 0;
    const items = C.abc(itemsOf(j, p.cur), (o) => o.x);
    const prevMap = new Map(itemsOf(j, p.prev).map((o) => [o.code, o.x * p.scale]));
    const total = sum(items, 'x') || 1;
    const groups = [...new Set(items.map((o) => o.group))].sort((a, b) => a.localeCompare(b, 'vi'));
    if (!groups.includes(iGroup)) iGroup = 'all';
    const sp = history(j, p.months, p.have, (o) => o.code);
    const chg = (o) => C.pct(o.x, prevMap.get(o.code) || 0);

    lay.kpi(h('div', { class: 'grid g3', style: gapB }, ['A', 'B', 'C'].map((c) => {
      const list = items.filter((o) => o._class === c), rev = list.reduce((a, o) => a + Math.max(0, o.x), 0);
      return h('div', Object.assign({ class: 'card kpi', role: 'button', style: { cursor: 'pointer', outline: iAbc === c ? '2px solid var(--brand)' : 'none' }, onclick: () => { iAbc = iAbc === c ? 'all' : c; draw(); } }, SD.press),
        h('div', { class: 't' }, 'Hạng ' + c + { A: ' · bán chạy (80% doanh thu)', B: ' · trung bình (15% tiếp)', C: ' · đuôi dài (5% cuối)' }[c]),
        h('div', { class: 'v' }, U.int(list.length), h('small', null, 'món')),
        h('div', { class: 'd' }, h('span', { class: 'mute' }, `${U.pct0(rev / total)} doanh thu · ${U.short(rev)}`)));
    })));

    const rows = items.filter((o) => (iAbc === 'all' || o._class === iAbc) && (iGroup === 'all' || o.group === iGroup));
    const cols = [
      { k: 'rank', label: '#', num: true, get: (o) => o._rank },
      { k: 'code', label: 'Mã', get: (o) => codeText(o.code) },
      { k: 'name', label: 'Tên món', get: (o) => o.name, cls: 'wrap' },
      { k: 'g', label: 'Nhóm', get: (o) => o.group },
      { k: 'r', label: 'Doanh thu', num: true, get: (o) => o.x, fmt: U.vnd },
      { k: 'sh', label: '% Tổng', num: true, get: (o) => o.x / total, fmt: (v) => U.pct0(v, 2) },
      { k: 'cum', label: 'Lũy kế', num: true, get: (o) => o._cum, fmt: (v) => U.pct0(v, 0), title: 'Tỷ lệ lũy kế theo thứ hạng (Pareto)' },
      { k: 'abc', label: 'ABC', get: (o) => o._class, fmt: (v) => h('span', { class: 'tg abc-' + v }, v) },
      { k: 'q', label: 'SL', num: true, get: (o) => o.q, fmt: U.int },
      { k: 'asp', label: 'Giá TB', num: true, get: (o) => (o.q ? o.x / o.q : 0), fmt: U.vnd },
      base ? { k: 'chg', label: 'Δ DT', num: true, title: 'So với ' + p.prevName, get: chg, fmt: (v) => (v === null ? h('span', { class: 'dl flat' }, 'mới') : U.delta(v)), val: (o) => { const c = chg(o); return c === null ? 9e9 : c; } } : null,
      { k: 'sp', label: 'Theo tháng', title: sparkTitle, nosort: true, get: (o) => o.code, fmt: (v) => U.spark(sp.get(v) || []), noCsv: true },
    ].filter(Boolean);
    lay.table(V.card('Danh sách món', 'Bấm một dòng để xem theo tháng', U.dataTable({
      rows, cols, sort: { k: 'r', dir: 'desc' }, pageSize: 30, csv: 'moments-mon',
      search: (o) => o.code + ' ' + o.name + ' ' + o.group, searchPh: 'Tìm mã, tên, nhóm…',
      onRow: (o) => U.modal(o.name, V.card('Doanh thu bình quân/ngày theo tháng', `Các tháng có chi tiết món, ${SD.vat.word()}`, historyChart(p.months, sp.get(o.code) || [])), { width: '700px' }),
      footer: (rs) => cols.map((c, i) => (i === 1 ? 'Tổng ' + U.int(rs.length) : c.k === 'r' ? U.vnd(sum(rs, 'x')) : c.k === 'q' ? U.int(sum(rs, 'q')) : '')),
      toolbar: [
        V.select([['all', 'Mọi hạng ABC'], ['A', 'Hạng A'], ['B', 'Hạng B'], ['C', 'Hạng C']], iAbc, (v) => { iAbc = v; draw(); }),
        V.select([['all', 'Mọi nhóm'], ...groups.map((x) => [x, x])], iGroup, (v) => { iGroup = v; draw(); }),
      ],
    }).el));
  });

  /* ================= Biến động ================= */
  SD.views['m-movers'] = page((j, root, draw) => {
    const f = moverFlt, p = resolve(j, f);
    const lay = V.page(root);
    if (!p) { lay.alert(noItems()); return; }
    lay.filter(filterBar(j, f, p, draw));
    lay.alert(h('div', { style: gapB }, notes(j, f, p)));
    if (!p.prev.length) {
      lay.alert(V.banner('info', 'Cần chọn "So với: Kỳ trước" hoặc "Cùng kỳ năm trước" và kỳ so sánh phải có chi tiết món để xem biến động.'));
      return;
    }
    const map = {};
    const get = (o) => (map[o.code] = map[o.code] || { code: o.code, name: o.name, a: 0, b: 0 });
    itemsOf(j, p.cur).forEach((o) => { get(o).a = o.x; });
    itemsOf(j, p.prev).forEach((o) => { get(o).b = o.x * p.scale; });
    const every = Object.values(map).map((o) => Object.assign(o, { d: o.a - o.b, p: C.pct(o.a, o.b) }));
    const Ta = sum(every, 'a'), Tb = sum(every, 'b');
    const all = every.filter((o) => o.code !== NO_CODE);
    const { up, down, nw, stop } = V.movers(all);
    const sp = history(j, p.months, p.have, (o) => o.code);

    lay.kpi(V.kpiGrid(gapB,
      V.kpi({ title: 'Thay đổi doanh thu', value: U.short(Ta - Tb), delta: C.pct(Ta, Tb), cmpText: 'vs ' + p.prevName }),
      V.kpi({ title: 'Món tăng', value: U.int(up.length), sub: '+' + U.short(sum(up, 'd')) }),
      V.kpi({ title: 'Món giảm', value: U.int(down.length), sub: U.short(sum(down, 'd')) }),
      V.kpi({ title: 'Món mới bán', value: U.int(nw.length), sub: '+' + U.short(sum(nw, 'a')) }),
      V.kpi({ title: 'Món ngừng bán', value: U.int(stop.length), sub: '-' + U.short(sum(stop, 'b')), invert: true })));

    const tbl = (title, hint, list, kind) => V.card(title, hint, U.dataTable({
      rows: list, sort: { k: kind === 'stop' ? 'b' : kind === 'new' ? 'a' : 'd', dir: kind === 'down' ? 'asc' : 'desc' }, pageSize: 10, csv: 'moments-bien-dong-' + kind,
      search: (r) => r.code + ' ' + r.name,
      cols: [
        { k: 'key', label: 'Mã', get: (r) => r.code },
        { k: 'n', label: 'Tên món', get: (r) => r.name, cls: 'wrap' },
        { k: 'a', label: 'Kỳ này', num: true, get: (r) => r.a, fmt: U.vnd },
        { k: 'b', label: 'Kỳ so sánh', num: true, get: (r) => r.b, fmt: U.vnd },
        { k: 'd', label: 'Chênh lệch', num: true, get: (r) => r.d, fmt: signed },
        kind === 'up' || kind === 'down' ? { k: 'p', label: 'Δ %', num: true, get: (r) => r.p, fmt: (v) => (v === null ? '' : U.delta(v)) } : null,
        { k: 'sp', label: 'Theo tháng', title: sparkTitle, nosort: true, noCsv: true, get: (r) => r.code, fmt: (v, r) => U.spark(sp.get(r.code) || []) },
      ].filter(Boolean) }).el);
    lay.table(h('div', { class: 'grid g2' },
      tbl('Tăng mạnh nhất', 'Đóng góp tăng doanh thu lớn nhất (món có bán ở cả hai kỳ)', up, 'up'),
      tbl('Giảm mạnh nhất', 'Mất doanh thu nhiều nhất (món còn bán)', down, 'down'),
      tbl('Món mới bán', 'Không có doanh thu ở kỳ so sánh, nay đã bán', nw, 'new'),
      tbl('Món ngừng bán', 'Có doanh thu ở kỳ so sánh, kỳ này không còn bán', stop, 'stop')));
  });
})();
