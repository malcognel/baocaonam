/* Các mục con của moments: Xu hướng & mùa vụ, Nhóm hàng, Mã hàng, Biến động.
   Chưa VAT là số chính. Doanh thu món = thành tiền trừ khuyến mại (chưa VAT), chỉ có ở các ngày CukCuk đã kéo chi tiết món. */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;

  const gap = { marginTop: '14px' };
  const WD = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const addDays = (d, n) => new Date(new Date(d + 'T12:00:00Z').getTime() + n * 86400000).toISOString().slice(0, 10);
  const wdIndex = (d) => (new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7;
  const dimOf = (m) => new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate();
  const today = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
  const small = (text) => h('small', { class: 'mute', style: { display: 'block' } }, text);
  const sel = (value, options, onPick) => h('select', { class: 'sel', onchange: (e) => onPick(e.target.value) },
    options.map(([v, l]) => h('option', { value: v, selected: v === value }, l)));
  const field = (label, control) => h('label', { class: 'sf' }, h('span', { class: 'lbl' }, label), control);
  const filterCard = (fields, note) => h('div', { class: 'card sfbar' }, h('div', { class: 'sfgrid' }, fields), note ? h('div', { class: 'sfsum' }, h('span', { class: 'mute' }, note)) : null);

  /* nhóm hàng suy từ chữ cái đầu của mã món (CukCuk chưa gửi nhóm) */
  const GROUPS = {
    CF: 'Cà phê', CB: 'Cà phê', CT: 'Cocktail', RH: 'Cocktail', SC: 'Cocktail', MT: 'Mocktail', TE: 'Trà & kombucha',
    JU: 'Nước ép & sinh tố', SB: 'Nước ép & sinh tố', WI: 'Rượu vang', BE: 'Bia', SH: 'Rượu shot', SO: 'Nước ngọt & nước suối',
    DE: 'Tráng miệng & kem', MLCF: 'Tráng miệng & kem', PA: 'Bánh ngọt', BR: 'Bánh mì & brunch', SE: 'Bánh mì & brunch',
    SM: 'Đồ ăn vặt', SN: 'Đồ ăn vặt', COM: 'Combo', ME: 'Hàng mang về', EX: 'Món thêm', ET: 'Món thêm', OATMILK: 'Món thêm',
  };
  const NO_CODE = 'undefined'; // các dòng CukCuk không có mã bị gộp chung một khóa
  const groupOf = (code) => (code === NO_CODE ? 'Không có mã' : GROUPS[code.match(/^[A-Za-z]*/)[0].toUpperCase()] || 'Khác');

  const day = (j, k) => {
    let n = 0, x = 0, r = 0;
    for (const b of Object.values(j.days[k].b || {})) { n += b.n; x += b.amt - b.disc; r += b.tot || 0; }
    return { d: k, n, x, r };
  };
  const hasItems = (j, k) => Object.values(j.days[k].b || {}).some((b) => b.it && Object.keys(b.it).length);
  const itemDays = (j) => Object.keys(j.days).filter((k) => hasItems(j, k)).sort();
  /* gộp món của nhiều ngày */
  function itemsOf(j, days) {
    const m = {};
    days.forEach((k) => {
      for (const b of Object.values(j.days[k].b || {})) {
        for (const [code, it] of Object.entries(b.it || {})) {
          const o = (m[code] = m[code] || { code, q: 0, x: 0 });
          o.name = code === NO_CODE ? 'Món không có mã (gộp nhiều món)' : it[0];
          o.group = groupOf(code);
          o.q += it[1]; o.x += it[2] - it[3];
        }
      }
    });
    return Object.values(m);
  }
  const detailMonths = (j) => [...new Set(itemDays(j).map((k) => k.slice(0, 7)))];
  const monthDays = (j, m) => itemDays(j).filter((k) => k.slice(0, 7) === m);
  const monthOpt = (j, m) => [m, `${U.monthVN(m)} (${monthDays(j, m).length}/${dimOf(m)} ngày)`];
  const coverNote = (j) => V.banner('info', h('b', null, 'Chi tiết món chỉ có ở một số ngày: '),
    detailMonths(j).map((m) => U.monthVN(m)).join(', ') + '. Các tháng khác mới kéo tổng doanh thu nên không xem được theo món.');
  const noItems = () => V.banner('info', 'Chưa có ngày nào kéo chi tiết món.');

  /* khung chung: tải dữ liệu moments rồi vẽ */
  const page = (paint) => (S) => {
    const root = h('div');
    const draw = () => {
      U.destroyCharts();
      root.replaceChildren();
      if (!Object.keys(S.mom.days).length) { root.append(V.banner('info', 'Chưa có dữ liệu moments.')); return; }
      paint(S.mom, root, draw);
    };
    if (S.mom) draw();
    else {
      root.append(V.banner('info', 'Đang tải dữ liệu moments…'));
      SD.loadMoments(S).then(() => { if (root.isConnected) draw(); }).catch((e) => {
        if (!root.isConnected) return;
        if (/Sai mã/.test(e.message)) { SD.momentsLogin(S, root); return; }
        root.replaceChildren(V.banner('warn', 'Không tải được dữ liệu moments: ' + e.message));
      });
    }
    return root;
  };

  /* ================= Xu hướng & mùa vụ ================= */
  let metric = 'rev';
  const METRICS = { rev: 'Doanh thu', n: 'Số hóa đơn', bill: 'Trung bình mỗi hóa đơn' };
  /* giá trị chính (chưa VAT) và phụ (gồm VAT) của một nhóm ngày */
  function measure(list) {
    if (!list.length) return null;
    const s = list.reduce((a, o) => ({ n: a.n + o.n, x: a.x + o.x, r: a.r + o.r }), { n: 0, x: 0, r: 0 });
    if (metric === 'n') return { v: s.n, sub: null, days: list.length };
    if (metric === 'bill') return s.n ? { v: s.x / s.n, sub: s.r / s.n, days: list.length } : null;
    return { v: s.x, sub: s.r, days: list.length };
  }
  const valueCell = (m) => (m ? [U.vnd(m.v), m.sub === null ? null : small(U.vnd(m.sub))] : '–');

  SD.views['m-trends'] = page((j, root, draw) => {
    const all = Object.keys(j.days).sort().map((k) => day(j, k));
    const years = [...new Set(all.map((o) => o.d.slice(0, 4)))];
    const cur = years[years.length - 1], prev = String(Number(cur) - 1);
    const colors = ['#c7cbe0', '#ffb26b', '#1f8f98'].slice(-years.length);
    const color = (i) => colors[i] || U.PAL[i];
    const of = (y, mm) => all.filter((o) => o.d.slice(0, 4) === y && o.d.slice(5, 7) === mm);
    const lastMD = all[all.length - 1].d.slice(5);
    const additive = metric !== 'bill';
    /* kỳ chưa đủ ngày thì so bình quân/ngày */
    const yoy = (a, b, mm) => {
      if (!a || !b) return { d: null };
      const perDay = additive && (a.days < dimOf(cur + '-' + mm) || b.days < dimOf(prev + '-' + mm));
      return { d: C.pct(perDay ? a.v / a.days : a.v, perDay ? b.v / b.days : b.v), perDay };
    };
    const rows = Array.from({ length: 12 }, (_, i) => {
      const mm = String(i + 1).padStart(2, '0');
      const row = { mm };
      years.forEach((y) => { row[y] = measure(of(y, mm)); });
      row.yoy = yoy(row[cur], row[prev], mm);
      return row;
    });

    root.append(filterCard([field('Chỉ số', sel(metric, Object.entries(METRICS), (v) => { metric = v; draw(); }))],
      metric === 'n' ? 'Nguồn CukCuk (moments).' : 'Số chính chưa VAT, số nhỏ gồm VAT. Nguồn CukCuk (moments).'));

    const fmtTip = { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.vnd(c.parsed.y)}` } };
    const axis = { ticks: { callback: U.shortAxis } };
    root.append(h('div', { style: gap }, V.card(METRICS[metric] + ' theo tháng giữa các năm', metric === 'n' ? null : 'Chưa VAT. Tháng chưa đủ ngày sẽ thấp.', U.chart({
      type: 'bar',
      data: { labels: rows.map((r) => 'T' + Number(r.mm)), datasets: years.map((y, i) => ({ label: y, data: rows.map((r) => (r[y] ? r[y].v : null)), backgroundColor: color(i), borderRadius: 3 })) },
      options: { plugins: { legend: { position: 'bottom' }, tooltip: fmtTip }, scales: { y: axis } },
    }))));

    const weekday = U.chart({
      type: 'bar',
      data: { labels: WD, datasets: years.map((y, i) => ({ label: y, backgroundColor: color(i), borderRadius: 3,
        data: WD.map((_, w) => {
          const list = all.filter((o) => o.d.slice(0, 4) === y && wdIndex(o.d) === w && o.n > 0);
          const m = measure(list);
          return m ? (additive ? m.v / list.length : m.v) : null;
        }) })) },
      options: { plugins: { legend: { position: 'bottom' }, tooltip: fmtTip }, scales: { y: axis } },
    }, 'sm');
    const cum = additive ? U.chart({
      type: 'line',
      data: { labels: rows.map((r) => 'T' + Number(r.mm)), datasets: years.map((y, i) => {
        let t = 0;
        return { label: y, borderColor: color(i), backgroundColor: color(i), pointRadius: 2, tension: 0.15, data: rows.map((r) => { if (!r[y]) return null; t += r[y].v; return t; }) };
      }) },
      options: { plugins: { legend: { position: 'bottom' }, tooltip: fmtTip }, scales: { y: axis } },
    }, 'sm') : null;
    root.append(h('div', { class: 'grid g2', style: gap },
      V.card('Theo thứ trong tuần', additive ? 'Bình quân mỗi ngày bán, từng năm' : 'Từng năm', weekday),
      cum ? V.card('Lũy kế trong năm', 'Cộng dồn từ tháng 1', cum) : null));

    /* bảng tháng × năm; dòng tổng so cùng khoảng ngày đầu năm đến ngày mới nhất */
    const total = {};
    years.forEach((y) => { total[y] = measure(all.filter((o) => o.d.slice(0, 4) === y)); });
    const ytdCur = measure(all.filter((o) => o.d.slice(0, 4) === cur)), ytdPrev = measure(all.filter((o) => o.d.slice(0, 4) === prev && o.d.slice(5) <= lastMD));
    const chg = (d, perDay) => (d === null || d === undefined ? '–' : [U.delta(d), perDay ? small('BQ/ngày') : null]);
    const cols = [{ k: 'mm', label: 'Tháng', get: (r) => r.mm, fmt: (v) => 'Tháng ' + Number(v) },
      ...years.map((y) => ({ k: y, label: y, num: true, get: (r) => (r[y] ? r[y].v : null), fmt: (v, r) => valueCell(r[y]) }))];
    if (years.includes(prev)) cols.push({ k: 'yoy', label: `${cur} so ${prev}`, num: true, get: (r) => r.yoy.d, fmt: (d, r) => chg(d, r.yoy.perDay) });
    root.append(h('div', { style: gap }, V.card('Bảng theo tháng', 'Bấm tiêu đề cột để sắp xếp', U.dataTable({
      rows, cols, sort: { k: 'mm', dir: 'asc' }, pageSize: 12, csv: 'moments-xu-huong-' + metric,
      footer: () => [metric === 'bill' ? 'Cả năm' : 'Tổng', ...years.map((y) => valueCell(total[y])),
        ...(years.includes(prev) ? [ytdCur && ytdPrev ? [U.delta(C.pct(ytdCur.v, ytdPrev.v)), small('đến ' + lastMD.slice(3) + '/' + lastMD.slice(0, 2))] : '–'] : [])],
    }).el)));
  });

  /* ================= Nhóm hàng ================= */
  let gMonth = null, gCmp = null;
  SD.views['m-groups'] = page((j, root, draw) => {
    const months = detailMonths(j);
    if (!months.length) { root.append(noItems()); return; }
    if (!months.includes(gMonth)) gMonth = months[months.length - 1];
    const others = months.filter((m) => m !== gMonth);
    if (gCmp !== 'none' && !others.includes(gCmp)) gCmp = others.filter((m) => m < gMonth).pop() || 'none';
    const days = monthDays(j, gMonth), pdays = gCmp === 'none' ? [] : monthDays(j, gCmp);
    const items = itemsOf(j, days), pitems = itemsOf(j, pdays);
    const total = items.reduce((a, o) => a + o.x, 0) || 1;
    const m = {};
    const g = (name) => (m[name] = m[name] || { name, codes: 0, q: 0, x: 0, px: 0 });
    items.forEach((o) => { const t = g(o.group); t.codes++; t.q += o.q; t.x += o.x; });
    pitems.forEach((o) => { g(o.group).px += o.x; });
    const rows = Object.values(m).map((t) => Object.assign(t, { per: t.x / days.length, pper: pdays.length ? t.px / pdays.length : 0 }));
    rows.forEach((t) => { t.chg = pdays.length && t.pper ? C.pct(t.per, t.pper) : null; });
    const bySize = rows.filter((t) => t.x > 0).sort((a, b) => b.x - a.x);

    root.append(filterCard([
      field('Tháng', sel(gMonth, months.slice().reverse().map((k) => monthOpt(j, k)), (v) => { gMonth = v; gCmp = null; draw(); })),
      field('So với', sel(gCmp, [['none', 'Không so sánh'], ...others.slice().reverse().map((k) => monthOpt(j, k))], (v) => { gCmp = v; draw(); })),
    ], 'Doanh thu món, chưa VAT. Nhóm được suy từ chữ cái đầu của mã món. So sánh theo bình quân/ngày có chi tiết.'));
    root.append(h('div', { style: gap }, coverNote(j)));

    root.append(h('div', { class: 'grid g2', style: gap },
      V.card('Cơ cấu nhóm hàng', U.monthVN(gMonth), U.chart({
        type: 'doughnut',
        data: { labels: bySize.map((t) => t.name), datasets: [{ data: bySize.map((t) => t.x), backgroundColor: bySize.map((_, i) => U.PAL[i % U.PAL.length]) }] },
        options: { plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${U.vnd(c.parsed)} đ (${U.pct0(c.parsed / total, 1)})` } } } },
      })),
      V.card('Bình quân mỗi ngày theo nhóm', pdays.length ? `${U.monthVN(gMonth)} so với ${U.monthVN(gCmp)}` : U.monthVN(gMonth), U.chart({
        type: 'bar',
        data: { labels: bySize.map((t) => t.name), datasets: [
          ...(pdays.length ? [{ label: U.monthVN(gCmp), data: bySize.map((t) => Math.round(t.pper)), backgroundColor: '#c7cbe0' }] : []),
          { label: U.monthVN(gMonth), data: bySize.map((t) => Math.round(t.per)), backgroundColor: '#1f8f98' }] },
        options: { indexAxis: 'y', plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.vnd(c.parsed.x)} đ/ngày` } } }, scales: { x: { ticks: { callback: U.shortAxis } } } },
      }))));

    const open = (t) => U.modal(`${t.name} · ${U.monthVN(gMonth)}`, U.dataTable({
      rows: items.filter((o) => o.group === t.name), sort: { k: 'x', dir: 'desc' }, pageSize: 25,
      cols: [
        { k: 'code', label: 'Mã', get: (o) => (o.code === NO_CODE ? '–' : o.code) },
        { k: 'name', label: 'Tên món', get: (o) => o.name, cls: 'wrap' },
        { k: 'q', label: 'SL', num: true, get: (o) => o.q, fmt: U.int },
        { k: 'x', label: 'Doanh thu', num: true, get: (o) => o.x, fmt: (v) => U.vnd(v) },
      ],
    }).el, { width: '900px' });
    const cols = [
      { k: 'name', label: 'Nhóm', get: (t) => t.name },
      { k: 'codes', label: 'Số món', num: true, get: (t) => t.codes, fmt: U.int },
      { k: 'q', label: 'SL', num: true, get: (t) => t.q, fmt: U.int },
      { k: 'x', label: 'Doanh thu', num: true, get: (t) => t.x, fmt: (v) => U.vnd(v) },
      { k: 'sh', label: '% tổng', num: true, get: (t) => t.x / total, fmt: (v) => U.pct0(v, 1) },
      { k: 'per', label: 'Bình quân/ngày', num: true, get: (t) => t.per, fmt: (v) => U.vnd(v) },
    ];
    if (pdays.length) cols.push(
      { k: 'pper', label: 'Bình quân/ngày ' + U.monthVN(gCmp), num: true, get: (t) => t.pper, fmt: (v) => U.vnd(v) },
      { k: 'chg', label: 'Thay đổi', num: true, sum: false, get: (t) => t.chg, fmt: (d) => (d === null || d === undefined ? '–' : U.delta(d)) });
    root.append(h('div', { style: gap }, V.card('Chi tiết nhóm hàng', 'Bấm một dòng để xem các món trong nhóm', U.dataTable({ rows, cols, sort: { k: 'x', dir: 'desc' }, pageSize: 30, csv: 'moments-nhom-hang-' + gMonth, onRow: open }).el)));
  });

  /* ================= Mã hàng ================= */
  let iMonth = null, iGroup = 'all';
  SD.views['m-items'] = page((j, root, draw) => {
    const months = detailMonths(j);
    if (!months.length) { root.append(noItems()); return; }
    if (iMonth !== 'all' && !months.includes(iMonth)) iMonth = months[months.length - 1];
    const days = iMonth === 'all' ? itemDays(j) : monthDays(j, iMonth);
    const every = itemsOf(j, days);
    const groups = [...new Set(every.map((o) => o.group))].sort((a, b) => a.localeCompare(b, 'vi'));
    if (!groups.includes(iGroup)) iGroup = 'all';
    const items = C.abc(every.filter((o) => iGroup === 'all' || o.group === iGroup), (o) => o.x);
    const total = items.reduce((a, o) => a + o.x, 0) || 1;
    const per = iMonth === 'all' ? `${days.length} ngày có chi tiết` : U.monthVN(iMonth);

    root.append(filterCard([
      field('Kỳ', sel(iMonth, [...months.slice().reverse().map((k) => monthOpt(j, k)), ['all', 'Tất cả ngày có chi tiết']], (v) => { iMonth = v; draw(); })),
      field('Nhóm', sel(iGroup, [['all', 'Tất cả nhóm'], ...groups.map((x) => [x, x])], (v) => { iGroup = v; draw(); })),
    ], 'Doanh thu món, chưa VAT. Hạng A = 80% doanh thu đầu, B = 15% tiếp theo, C = còn lại.'));
    root.append(h('div', { style: gap }, coverNote(j)));

    const history = (o) => {
      const rows = months.map((k) => { const t = itemsOf(j, monthDays(j, k)).find((x) => x.code === o.code); return { k, per: t ? t.x / monthDays(j, k).length : 0 }; });
      U.modal(o.name, h('div', null, h('div', { class: 'mute', style: { marginBottom: '8px' } }, 'Doanh thu bình quân/ngày ở các tháng có chi tiết (chưa VAT)'), U.chart({
        type: 'bar',
        data: { labels: rows.map((r) => U.monthS(r.k)), datasets: [{ data: rows.map((r) => Math.round(r.per)), backgroundColor: '#3fc1c9', borderRadius: 4 }] },
        options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${U.vnd(c.parsed.y)} đ/ngày` } } }, scales: { y: { ticks: { callback: U.shortAxis } } } },
      }, 'sm')), { width: '700px' });
    };
    root.append(h('div', { style: gap }, V.card('Mã hàng · ' + per, 'Bấm tiêu đề cột để sắp xếp, gõ để tìm, bấm một dòng để xem theo tháng', U.dataTable({
      rows: items, sort: { k: 'x', dir: 'desc' }, pageSize: 50, csv: 'moments-ma-hang-' + iMonth, onRow: history,
      search: (o) => o.code + ' ' + o.name + ' ' + o.group,
      cols: [
        { k: 'code', label: 'Mã', get: (o) => (o.code === NO_CODE ? '–' : o.code) },
        { k: 'name', label: 'Tên món', get: (o) => o.name, cls: 'wrap' },
        { k: 'group', label: 'Nhóm', get: (o) => o.group },
        { k: 'q', label: 'SL', num: true, get: (o) => o.q, fmt: U.int },
        { k: 'x', label: 'Doanh thu', num: true, get: (o) => o.x, fmt: (v) => U.vnd(v) },
        { k: 'sh', label: '% tổng', num: true, get: (o) => o.x / total, fmt: (v) => U.pct0(v, 1) },
        { k: 'price', label: 'Giá bán TB', num: true, get: (o) => (o.q ? o.x / o.q : null), fmt: (v) => (v === null ? '–' : U.vnd(v)) },
        { k: 'abc', label: 'Hạng', get: (o) => o._class },
      ],
    }).el)));
  });

  /* ================= Biến động ================= */
  let span = '7', by = 'x', mA = null, mB = null;
  SD.views['m-movers'] = page((j, root, draw) => {
    const have = itemDays(j).filter((k) => k !== today()); // hôm nay chưa hết ngày
    const months = detailMonths(j);
    if (!have.length) { root.append(noItems()); return; }
    if (!months.includes(mA)) mA = months[months.length - 1];
    if (!months.includes(mB) || mB === mA) mB = months.filter((m) => m < mA).pop() || months.find((m) => m !== mA) || mA;
    let cur, prev, curName, prevName;
    const range = (list) => (list.length ? U.dateVN(list[0]).slice(0, 5) + '–' + U.dateVN(list[list.length - 1]).slice(0, 5) : 'không có dữ liệu');
    if (span === 'month') {
      cur = have.filter((k) => k.slice(0, 7) === mA); prev = have.filter((k) => k.slice(0, 7) === mB);
      curName = U.monthVN(mA); prevName = U.monthVN(mB);
    } else {
      const n = Number(span), end = have[have.length - 1], cut = addDays(end, -n);
      cur = have.filter((k) => k > cut);
      prev = have.filter((k) => k <= cut && k > addDays(cut, -n));
      curName = range(cur); prevName = range(prev);
    }

    const fields = [
      field('So sánh', sel(span, [['7', '7 ngày gần nhất'], ['14', '14 ngày gần nhất'], ['month', 'Theo tháng']], (v) => { span = v; draw(); })),
      span === 'month' ? field('Tháng', sel(mA, months.slice().reverse().map((k) => monthOpt(j, k)), (v) => { mA = v; mB = null; draw(); })) : null,
      span === 'month' ? field('Với tháng', sel(mB, months.filter((k) => k !== mA).reverse().map((k) => monthOpt(j, k)), (v) => { mB = v; draw(); })) : null,
      field('Theo', sel(by, [['x', 'Doanh thu'], ['q', 'Số lượng']], (v) => { by = v; draw(); })),
    ];
    root.append(filterCard(fields, `Bình quân mỗi ngày có chi tiết món: ${curName} (${cur.length} ngày) so với ${prevName} (${prev.length} ngày). Doanh thu chưa VAT. Không tính hôm nay.`));
    if (!cur.length || !prev.length) { root.append(h('div', { style: gap }, V.banner('warn', 'Một trong hai kỳ không có chi tiết món nên chưa so sánh được.'))); return; }

    const m = {};
    const get = (o) => (m[o.code] = m[o.code] || { code: o.code, name: o.name, group: o.group, a: 0, b: 0 });
    itemsOf(j, cur).forEach((o) => { get(o).a = o[by] / cur.length; });
    itemsOf(j, prev).forEach((o) => { get(o).b = o[by] / prev.length; });
    const rows = Object.values(m).filter((o) => o.code !== NO_CODE).map((o) => Object.assign(o, { dv: o.a - o.b }));
    const sumA = rows.reduce((t, o) => t + o.a, 0), sumB = rows.reduce((t, o) => t + o.b, 0);
    const up = rows.filter((o) => o.dv > 0 && o.a > 0 && o.b > 0).sort((a, b) => b.dv - a.dv);
    const down = rows.filter((o) => o.dv < 0 && o.a > 0 && o.b > 0).sort((a, b) => a.dv - b.dv);
    const fresh = rows.filter((o) => o.a > 0 && !o.b).sort((a, b) => b.a - a.a);
    const gone = rows.filter((o) => o.b > 0 && !o.a).sort((a, b) => b.b - a.b);
    const fmt = (v) => (by === 'x' ? U.vnd(v) : (Math.round(v * 10) / 10).toLocaleString('vi-VN'));

    root.append(h('div', { class: 'grid kpis', style: gap },
      V.kpi({ hero: true, title: (by === 'x' ? 'Doanh thu món' : 'Số lượng') + ' mỗi ngày', value: by === 'x' ? U.short(sumA) : fmt(sumA), delta: sumB ? C.pct(sumA, sumB) : undefined, cmpText: 'vs ' + prevName }),
      V.kpi({ title: 'Món tăng', value: U.int(up.length) }),
      V.kpi({ title: 'Món giảm', value: U.int(down.length) }),
      V.kpi({ title: 'Mới bán / ngừng bán', value: U.int(fresh.length) + ' / ' + U.int(gone.length) })));

    const table = (title, list, csv) => V.card(title, null, list.length ? U.dataTable({
      rows: list, pageSize: 10, csv, footer: false,
      cols: [
        { k: 'name', label: 'Tên món', get: (o) => o.name, cls: 'wrap' },
        { k: 'b', label: 'Trước', num: true, get: (o) => o.b, fmt },
        { k: 'a', label: 'Kỳ này', num: true, get: (o) => o.a, fmt },
        { k: 'dv', label: 'Chênh lệch', num: true, get: (o) => o.dv, fmt: (v) => (v > 0 ? '+' : '') + fmt(v) },
      ],
    }).el : h('div', { class: 'mute' }, 'Không có món nào.'));
    root.append(h('div', { class: 'grid g2', style: gap }, table('Tăng mạnh nhất', up, 'moments-mon-tang'), table('Giảm mạnh nhất', down, 'moments-mon-giam')));
    root.append(h('div', { class: 'grid g2', style: gap }, table('Mới có bán', fresh, 'moments-mon-moi'), table('Không còn bán', gone, 'moments-mon-ngung')));
  });
})();
