/* Các mục con của moments, bố cục như các trang SUNDAY: Xu hướng & mùa vụ, Nhóm hàng, Mã hàng, Biến động.
   Chưa VAT là số chính. Doanh thu món = thành tiền trừ khuyến mại (chưa VAT), chỉ có ở các ngày CukCuk đã kéo chi tiết món. */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;

  const gap = { marginTop: '14px' };
  const gapB = { marginBottom: '14px' };
  const MON = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];
  const WD = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const YCOL = ['#a3a8c7', '#3fc1c9', '#ffb26b', '#7a6cff', '#ec5fb4', '#a78bfa']; // cùng bảng màu năm với trang SUNDAY, bắt đầu từ 2023
  const yColor = (y) => YCOL[(Number(y) - 2023 + YCOL.length) % YCOL.length];
  const pad = (n) => String(n).padStart(2, '0');
  const addDays = (d, n) => new Date(new Date(d + 'T12:00:00Z').getTime() + n * 86400000).toISOString().slice(0, 10);
  const wdIndex = (d) => (new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7;
  const dimOf = (m) => new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate();
  const today = () => { const t = new Date(); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); };
  const sel = (value, options, onPick) => h('select', { class: 'sel', onchange: (e) => onPick(e.target.value) },
    options.map(([v, l]) => h('option', { value: v, selected: v === value }, l)));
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
  const METRICS = { r: ['Doanh thu', U.vnd, U.shortAxis], d: ['Doanh thu / ngày', U.vnd, U.shortAxis], q: ['Số hóa đơn', U.int, (v) => U.int(v)] };
  const mval = (s, m) => (m === 'r' ? s.r : m === 'q' ? s.q : s.perDay);

  SD.views['m-trends'] = page((j, root, draw) => {
    const all = Object.keys(j.days).sort().map((k) => day(j, k));
    const byYM = {};
    all.forEach((o) => {
      const m = o.d.slice(0, 7);
      const s = (byYM[m] = byYM[m] || { m, r: 0, gross: 0, q: 0, days: 0 });
      s.r += o.x; s.gross += o.r; s.q += o.n; s.days++;
    });
    const ser = Object.keys(byYM).sort().map((m) => byYM[m]);
    ser.forEach((s) => { s.perDay = s.r / s.days; s.partial = s.days < dimOf(s.m); });
    const years = [...new Set(ser.map((s) => s.m.slice(0, 4)))];
    const at = (y, mi) => byYM[y + '-' + pad(mi + 1)];
    const mt = METRICS[metric];
    const money = metric !== 'q';

    root.append(h('div', { class: 'tb' },
      h('span', { class: 'lbl' }, 'Chỉ số'),
      ...Object.keys(METRICS).map((k) => h('span', { class: 'chip ' + (metric === k ? 'on' : ''), onclick: () => { metric = k; draw(); } }, METRICS[k][0])),
      h('span', { class: 'sp' }),
      h('span', { class: 'mute' }, 'Số tiền chưa VAT. Ô có dấu * là tháng chưa đủ ngày.')));

    /* bản đồ nhiệt */
    let mx = 0;
    ser.forEach((s) => { if (!s.partial) mx = Math.max(mx, mval(s, metric)); });
    const heatBg = (v) => `rgba(37,99,235,${(0.06 + 0.5 * Math.min(1, v / (mx || 1))).toFixed(3)})`;
    const head = h('tr', null, h('th', null, 'Năm'), MON.map((m) => h('th', { class: 'num' }, m)), h('th', { class: 'num' }, metric === 'd' ? 'TB/ngày' : 'Cả năm'), h('th', { class: 'num' }, 'So với năm trước'));
    const bold = { fontWeight: 700 };
    const body = years.map((y, yi) => {
      let tot = 0, days = 0, qq = 0;
      const tds = MON.map((_, mi) => {
        const s = at(y, mi);
        if (!s) return h('td', { class: 'h mute' }, '–');
        const v = mval(s, metric);
        tot += s.r; days += s.days; qq += s.q;
        return h('td', { class: 'h', style: { background: heatBg(v) }, title: `${U.monthVN(s.m)}: ${U.vnd(s.r)} đ (gồm VAT ${U.vnd(s.gross)} đ) · ${s.days} ngày` }, money ? U.short(v) : U.int(v), s.partial ? '*' : '');
      });
      const prev = years[yi - 1];
      let yoy = null;
      if (prev) {
        // so cùng các tháng đã có dữ liệu; tháng đang dở thì quy tháng năm trước về cùng số ngày
        let a = 0, b = 0;
        MON.forEach((_, mi) => {
          const s = at(y, mi), p = at(prev, mi);
          if (!s) return;
          a += s.r;
          if (p) b += s.partial ? p.perDay * s.days : p.r;
        });
        yoy = C.pct(a, b);
      }
      const totShow = metric === 'r' ? tot : metric === 'q' ? qq : days ? tot / days : 0;
      return h('tr', null, h('td', { class: 'h', style: { textAlign: 'left', fontWeight: 700 } }, y), tds, h('td', { class: 'h', style: bold }, money ? U.short(totShow) : U.int(totShow)), h('td', { class: 'h' }, yoy === null ? '' : U.delta(yoy)));
    });
    const agg = (list) => { const a = list.reduce((x, s) => ({ r: x.r + s.r, q: x.q + s.q, d: x.d + s.days }), { r: 0, q: 0, d: 0 }); return metric === 'r' ? a.r : metric === 'q' ? a.q : a.d ? a.r / a.d : 0; };
    const fm = (v) => (money ? U.short(v) : U.int(v));
    const foot = h('tfoot', null, h('tr', null, h('td', { class: 'h', style: { textAlign: 'left', fontWeight: 700 } }, 'Tổng cộng'),
      MON.map((_, mi) => { const l = years.map((y) => at(y, mi)).filter(Boolean); return h('td', { class: 'h', style: bold }, l.length ? fm(agg(l)) : '–'); }),
      h('td', { class: 'h', style: bold }, fm(agg(ser))), h('td', { class: 'h' })));
    root.append(V.card('Bản đồ nhiệt theo tháng × năm', `${mt[0]} — màu đậm = cao. Cột cuối so cùng số tháng đã có dữ liệu.`, h('div', { class: 'tw heat', style: { maxHeight: 'none' } }, h('table', { class: 't' }, h('thead', null, head), h('tbody', null, body), foot))));

    /* so sánh các năm + lũy kế */
    const line = (y, data, extra) => Object.assign({ label: y, data, borderColor: yColor(y), backgroundColor: yColor(y), borderWidth: y === years[years.length - 1] ? 3 : 2 }, extra);
    const lineDs = years.map((y) => line(y, MON.map((_, mi) => (at(y, mi) ? mval(at(y, mi), metric) : null)), { tension: 0.25, pointRadius: 3, spanGaps: false }));
    const cumDs = years.map((y) => {
      let acc = 0;
      return line(y, MON.map((_, mi) => { const s = at(y, mi); if (!s) return null; acc += mval(s, metric === 'd' ? 'r' : metric); return acc; }), { tension: 0.15, pointRadius: 2 });
    });
    const yScale = { ticks: { callback: mt[2] } };
    const tip = { callbacks: { label: (c) => ` ${c.dataset.label}: ${mt[1](c.parsed.y)}` } };
    const lines = (datasets) => U.chart({ type: 'line', data: { labels: MON, datasets }, options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: tip }, scales: { y: yScale } } });
    root.append(h('div', { class: 'grid g2', style: gap },
      V.card('So sánh các năm theo tháng', mt[0], lines(lineDs)),
      V.card('Lũy kế từ đầu năm', metric === 'd' ? 'Doanh thu lũy kế' : mt[0], lines(cumDs))));

    /* mùa vụ: chỉ số theo tháng và theo thứ trong tuần */
    const cards = [];
    const fullYears = years.filter((y) => MON.every((_, mi) => at(y, mi) && !at(y, mi).partial));
    if (fullYears.length) {
      const idx = MON.map((_, mi) => fullYears.reduce((a, y) => a + at(y, mi).r / (MON.reduce((t, __, k) => t + at(y, k).r, 0) / 12), 0) / fullYears.length);
      cards.push(V.card('Chỉ số mùa vụ', `Doanh thu từng tháng so với trung bình tháng của năm (100% = bình thường). Các năm đủ 12 tháng: ${fullYears.join(', ')}.`, U.chart({
        type: 'bar', data: { labels: MON, datasets: [{ data: idx.map((x) => x * 100), backgroundColor: idx.map((x) => (x >= 1 ? '#3fc1c9' : '#ffb26b')), borderRadius: 4 }] },
        options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + c.parsed.y.toFixed(0) + '%' } } }, scales: { y: { ticks: { callback: (v) => v + '%' } } } },
      }, 'sm')));
    }
    cards.push(V.card('Theo thứ trong tuần', (money ? 'Doanh thu' : 'Số hóa đơn') + ' bình quân mỗi ngày bán, từng năm', U.chart({
      type: 'bar',
      data: { labels: WD, datasets: years.map((y) => ({ label: y, backgroundColor: yColor(y), borderRadius: 3,
        data: WD.map((_, w) => {
          const list = all.filter((o) => o.d.slice(0, 4) === y && wdIndex(o.d) === w && o.n > 0);
          return list.length ? sum(list, money ? 'x' : 'n') / list.length : null;
        }) })) },
      options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.vnd(c.parsed.y)}` } } }, scales: { y: { ticks: { callback: money ? U.shortAxis : (v) => U.int(v) } } } },
    }, 'sm')));
    root.append(h('div', { class: cards.length > 1 ? 'grid g2' : '', style: gap }, cards));

    /* bảng chi tiết */
    const rows = ser.map((s, i) => {
      const prev = ser[i - 1], ly = byYM[C.addMonths(s.m, -12)];
      return { s, mom: prev ? C.pct(s.perDay, prev.perDay) : null, yoy: ly ? C.pct(s.perDay, ly.perDay) : null, yoyTot: ly ? C.pct(s.r, ly.r) : null };
    });
    const pct = (v) => (v === null ? '' : U.delta(v));
    root.append(h('div', { style: gap }, V.card('Chi tiết từng tháng', 'MoM / YoY so theo doanh thu bình quân mỗi ngày để tháng chưa đủ ngày vẫn so sánh được. "YoY tổng" so tổng tháng.', U.dataTable({
      rows, sort: { k: 'm', dir: 'desc' }, pageSize: 24, csv: 'moments-doanh-thu-theo-thang',
      cols: [
        { k: 'm', label: 'Tháng', get: (r) => r.s.m, fmt: (v, r) => U.monthVN(v) + (r.s.partial ? ' *' : '') },
        { k: 'd', label: 'Ngày DL', num: true, get: (r) => r.s.days, fmt: (v, r) => (r.s.partial ? `${v}/${dimOf(r.s.m)}` : v) },
        { k: 'r', label: 'Doanh thu', num: true, get: (r) => r.s.r, fmt: U.vnd },
        { k: 'gross', label: 'Gồm VAT', num: true, get: (r) => r.s.gross, fmt: U.vnd },
        { k: 'pd', label: 'DT/ngày', num: true, get: (r) => r.s.perDay, fmt: U.vnd },
        { k: 'q', label: 'Số HĐ', num: true, get: (r) => r.s.q, fmt: U.int },
        { k: 'asp', label: 'TB/HĐ', num: true, sum: false, get: (r) => (r.s.q ? r.s.r / r.s.q : 0), fmt: U.vnd },
        { k: 'mom', label: 'MoM/ngày', num: true, get: (r) => r.mom, fmt: pct },
        { k: 'yoy', label: 'YoY/ngày', num: true, get: (r) => r.yoy, fmt: pct },
        { k: 'yoyT', label: 'YoY tổng', num: true, get: (r) => r.yoyTot, fmt: pct },
      ] }).el)));
  });

  /* ================= bộ lọc kỳ dùng cho ba trang theo món ================= */
  const catalogFlt = { preset: 'last', from: null, to: null, cmp: 'prev' };
  const moverFlt = { preset: 'd14', from: null, to: null, cmp: 'prev' };

  /* từ bộ lọc ra: các ngày của kỳ này và kỳ so sánh, chỉ lấy ngày có chi tiết món, không tính hôm nay */
  function resolve(j, f) {
    const have = itemDays(j).filter((k) => k !== today());
    const months = [...new Set(have.map((k) => k.slice(0, 7)))];
    if (!have.length) return null;
    const range = (list) => (list.length ? (list.length === 1 ? U.dateVN(list[0]) : U.dateVN(list[0]) + '–' + U.dateVN(list[list.length - 1])) : '');
    const names = (list) => (list.length > 3 ? U.monthVN(list[0]) + ' → ' + U.monthVN(list[list.length - 1]) : list.map(U.monthVN).join(', '));
    let cur, prev = [], name, prevName = '';
    if (f.preset === 'd7' || f.preset === 'd14') {
      const n = Number(f.preset.slice(1)), cut = addDays(have[have.length - 1], -n);
      cur = have.filter((k) => k > cut);
      name = range(cur);
      if (f.cmp === 'prev') prev = have.filter((k) => k <= cut && k > addDays(cut, -n));
      if (f.cmp === 'yoy') { const set = new Set(cur.map((k) => (Number(k.slice(0, 4)) - 1) + k.slice(4))); prev = have.filter((k) => set.has(k)); }
      prevName = range(prev);
    } else {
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
    const monthSel = (val, onPick) => sel(val, p.months.slice().reverse().map((m) => [m, U.monthVN(m)]), (v) => { f.preset = 'custom'; onPick(v); draw(); });
    const byMonth = f.preset !== 'd7' && f.preset !== 'd14';
    /* display đặt tại chỗ: .filters bị ẩn trên điện thoại vì dành cho thanh trên cùng */
    return h('div', { class: 'filters', style: { display: 'flex', marginTop: 0, marginBottom: '14px' } },
      h('span', { class: 'lbl' }, 'Kỳ'),
      sel(f.preset, [['last', 'Tháng mới nhất'], ['d7', '7 ngày gần nhất'], ['d14', '14 ngày gần nhất'], ['all', 'Toàn bộ'], ['custom', 'Tùy chọn…']], (v) => { f.preset = v; draw(); }),
      byMonth ? monthSel(f.from, (v) => { f.from = v; if (f.to < v) f.to = v; }) : null,
      byMonth ? h('span', { class: 'mute' }, '→') : null,
      byMonth ? monthSel(f.to, (v) => { f.to = v; if (f.from > v) f.from = v; }) : null,
      h('span', { class: 'lbl', style: { marginLeft: '8px' } }, 'So với'),
      sel(f.cmp, [['prev', 'Kỳ trước'], ['yoy', 'Cùng kỳ năm trước'], ['none', 'Không so sánh']], (v) => { f.cmp = v; draw(); }));
  }

  function notes(j, f, p) {
    const gaps = 'Chi tiết món chỉ có ở: ' + p.months.map(U.monthVN).join(', ') + '.';
    const cmp = f.cmp === 'none' ? '' : p.prev.length
      ? ` So với ${p.prevName} (${p.prev.length} ngày)` + (p.cur.length !== p.prev.length ? `, quy về cùng ${p.cur.length} ngày.` : '.')
      : ' Kỳ so sánh không có chi tiết món nên không so được.';
    return V.banner('info', h('b', null, `Kỳ này: ${p.name} (${p.cur.length} ngày có chi tiết).`), cmp + ' Doanh thu món chưa VAT. ' + gaps);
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
    if (!p) { root.append(noItems()); return; }
    root.append(filterBar(j, f, p, draw), h('div', { style: gapB }, notes(j, f, p)));
    const base = p.prev.length > 0;
    const items = itemsOf(j, p.cur), pitems = itemsOf(j, p.prev);
    const map = {};
    const g = (key) => (map[key] = map[key] || { key, r: 0, p: 0, q: 0, n: 0 });
    items.forEach((o) => { const t = g(o.group); t.r += o.x; t.q += o.q; t.n++; });
    pitems.forEach((o) => { g(o.group).p += o.x * p.scale; });
    const rows = Object.values(map).map((t) => Object.assign(t, { dAbs: t.r - t.p }));
    const T = sum(rows, 'r') || 1;
    const sp = history(j, p.months, p.have, (o) => o.group);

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
    root.append(h('div', { class: 'grid g2', style: gapB },
      V.card('Doanh thu theo nhóm hàng', 'Top 12 nhóm — bấm vào cột để xem chi tiết nhóm', hbar(top, top.map((x) => x.r), '#7a6cff', (e, els) => { if (els.length) open(top[els[0].index].key); })),
      base ? V.card('Nhóm nào làm doanh thu thay đổi?', `Chênh lệch so với ${p.prevName} — xanh: tăng, đỏ: giảm`, hbar(mv, mv.map((x) => x.dAbs), mv.map((x) => (x.dAbs >= 0 ? '#34c27a' : '#f0527a'))))
        : V.card('Tỷ trọng nhóm hàng', null, U.chart({ type: 'doughnut', data: { labels: top.map((x) => x.key), datasets: [{ data: top.map((x) => x.r), backgroundColor: U.PAL }] }, options: { plugins: { legend: { position: 'right' } } } }, 'lg'))));

    root.append(V.card('Bảng nhóm hàng', 'Bấm vào dòng để xem xu hướng và các món trong nhóm. Nhóm được suy từ chữ cái đầu của mã món.', U.dataTable({
      rows, sort: { k: 'r', dir: 'desc' }, pageSize: 30, onRow: (r) => open(r.key), csv: 'moments-nhom-hang', search: (r) => r.key,
      cols: [
        { k: 'key', label: 'Nhóm hàng', get: (r) => r.key },
        { k: 'r', label: 'Doanh thu', num: true, get: (r) => r.r, fmt: U.vnd },
        { k: 'sh', label: '% tổng', num: true, get: (r) => r.r / T, fmt: (v) => U.pct0(v) },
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
    if (!p) { root.append(noItems()); return; }
    root.append(filterBar(j, f, p, draw), h('div', { style: gapB }, notes(j, f, p)));
    const base = p.prev.length > 0;
    const items = C.abc(itemsOf(j, p.cur), (o) => o.x);
    const prevMap = new Map(itemsOf(j, p.prev).map((o) => [o.code, o.x * p.scale]));
    const total = sum(items, 'x') || 1;
    const groups = [...new Set(items.map((o) => o.group))].sort((a, b) => a.localeCompare(b, 'vi'));
    if (!groups.includes(iGroup)) iGroup = 'all';
    const sp = history(j, p.months, p.have, (o) => o.code);
    const chg = (o) => C.pct(o.x, prevMap.get(o.code) || 0);

    root.append(h('div', { class: 'grid g3', style: gapB }, ['A', 'B', 'C'].map((c) => {
      const list = items.filter((o) => o._class === c), rev = list.reduce((a, o) => a + Math.max(0, o.x), 0);
      return h('div', { class: 'card kpi', style: { cursor: 'pointer', outline: iAbc === c ? '2px solid var(--brand)' : 'none' }, onclick: () => { iAbc = iAbc === c ? 'all' : c; draw(); } },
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
      { k: 'sh', label: '% tổng', num: true, get: (o) => o.x / total, fmt: (v) => U.pct0(v, 2) },
      { k: 'cum', label: 'Lũy kế', num: true, get: (o) => o._cum, fmt: (v) => U.pct0(v, 0), title: 'Tỷ lệ lũy kế theo thứ hạng (Pareto)' },
      { k: 'abc', label: 'ABC', get: (o) => o._class, fmt: (v) => h('span', { class: 'tg abc-' + v }, v) },
      { k: 'q', label: 'SL', num: true, get: (o) => o.q, fmt: U.int },
      { k: 'asp', label: 'Giá TB', num: true, get: (o) => (o.q ? o.x / o.q : 0), fmt: U.vnd },
      base ? { k: 'chg', label: 'Δ DT', num: true, title: 'So với ' + p.prevName, get: chg, fmt: (v) => (v === null ? h('span', { class: 'dl flat' }, 'mới') : U.delta(v)), val: (o) => { const c = chg(o); return c === null ? 9e9 : c; } } : null,
      { k: 'sp', label: 'Theo tháng', title: sparkTitle, nosort: true, get: (o) => o.code, fmt: (v) => U.spark(sp.get(v) || []), noCsv: true },
    ].filter(Boolean);
    root.append(V.card('Danh sách món', 'Bấm một dòng để xem theo tháng', U.dataTable({
      rows, cols, sort: { k: 'r', dir: 'desc' }, pageSize: 30, csv: 'moments-mon',
      search: (o) => o.code + ' ' + o.name + ' ' + o.group, searchPh: 'Tìm mã, tên, nhóm…',
      onRow: (o) => U.modal(o.name, V.card('Doanh thu bình quân/ngày theo tháng', 'Các tháng có chi tiết món, chưa VAT', historyChart(p.months, sp.get(o.code) || [])), { width: '700px' }),
      footer: (rs) => cols.map((c, i) => (i === 1 ? 'Tổng ' + U.int(rs.length) : c.k === 'r' ? U.vnd(sum(rs, 'x')) : c.k === 'q' ? U.int(sum(rs, 'q')) : '')),
      toolbar: [
        sel(iAbc, [['all', 'Mọi hạng ABC'], ['A', 'Hạng A'], ['B', 'Hạng B'], ['C', 'Hạng C']], (v) => { iAbc = v; draw(); }),
        sel(iGroup, [['all', 'Mọi nhóm'], ...groups.map((x) => [x, x])], (v) => { iGroup = v; draw(); }),
      ],
    }).el));
  });

  /* ================= Biến động ================= */
  SD.views['m-movers'] = page((j, root, draw) => {
    const f = moverFlt, p = resolve(j, f);
    if (!p) { root.append(noItems()); return; }
    root.append(filterBar(j, f, p, draw), h('div', { style: gapB }, notes(j, f, p)));
    if (!p.prev.length) {
      root.append(V.banner('info', 'Cần chọn "So với: Kỳ trước" hoặc "Cùng kỳ năm trước" và kỳ so sánh phải có chi tiết món để xem biến động.'));
      return;
    }
    const map = {};
    const get = (o) => (map[o.code] = map[o.code] || { code: o.code, name: o.name, a: 0, b: 0 });
    itemsOf(j, p.cur).forEach((o) => { get(o).a = o.x; });
    itemsOf(j, p.prev).forEach((o) => { get(o).b = o.x * p.scale; });
    const every = Object.values(map).map((o) => Object.assign(o, { d: o.a - o.b, p: C.pct(o.a, o.b) }));
    const Ta = sum(every, 'a'), Tb = sum(every, 'b');
    const all = every.filter((o) => o.code !== NO_CODE);
    const up = all.filter((x) => x.b > 0 && x.a > 0 && x.d > 0).sort((a, b) => b.d - a.d);
    const down = all.filter((x) => x.b > 0 && x.d < 0 && x.a > 0).sort((a, b) => a.d - b.d);
    const nw = all.filter((x) => x.b <= 0 && x.a > 0).sort((a, b) => b.a - a.a);
    const stop = all.filter((x) => x.a <= 0 && x.b > 0).sort((a, b) => b.b - a.b);

    root.append(h('div', { class: 'grid kpis', style: gapB },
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
      ].filter(Boolean) }).el);
    root.append(h('div', { class: 'grid g2' },
      tbl('Tăng mạnh nhất', 'Đóng góp tăng doanh thu lớn nhất (món có bán ở cả hai kỳ)', up, 'up'),
      tbl('Giảm mạnh nhất', 'Mất doanh thu nhiều nhất (món còn bán)', down, 'down'),
      tbl('Món mới bán', 'Không có doanh thu ở kỳ so sánh, nay đã bán', nw, 'new'),
      tbl('Món ngừng bán', 'Có doanh thu ở kỳ so sánh, kỳ này không còn bán', stop, 'stop')));
  });
})();
