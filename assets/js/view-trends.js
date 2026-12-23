/* Trang Xu hướng & mùa vụ + Kênh bán */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;
  const MON = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];
  const YCOL = ['#a3a8c7', '#3fc1c9', '#ffb26b', '#7a6cff', '#ec5fb4', '#a78bfa'];

  let metric = 'r';
  const METRICS = { r: ['Doanh thu', U.vnd, U.shortAxis], d: ['Doanh thu / ngày', U.vnd, U.shortAxis], q: ['Số lượng', U.int, (v) => U.int(v)] };
  const mval = (s, m) => (m === 'r' ? s.r : m === 'q' ? s.q : s.perDay);

  SD.views.trends = (S) => {
    const M = S.M;
    const ser = C.series(M, { cm: S.flt.cm, groups: S.flt.groups });
    const years = [...new Set(ser.map((s) => s.m.slice(0, 4)))];
    const byYM = {};
    ser.forEach((s) => (byYM[s.m] = s));
    const root = h('div');
    const draw = () => {
      root.replaceChildren();
      const mt = METRICS[metric];
      root.append(h('div', { class: 'tb' },
        h('span', { class: 'lbl' }, 'Chỉ số'),
        ...Object.keys(METRICS).map((k) => h('span', { class: 'chip ' + (metric === k ? 'on' : ''), onclick: () => { metric = k; draw(); } }, METRICS[k][0])),
        h('span', { class: 'sp' }),
        h('span', { class: 'mute' }, 'Áp dụng bộ lọc kênh / nhóm hàng ở trên. Ô có dấu * là tháng chưa đủ ngày.')));

      /* heatmap */
      let mx = 0;
      ser.forEach((s) => { if (!s.partial) mx = Math.max(mx, mval(s, metric)); });
      const heatBg = (v) => `rgba(37,99,235,${(0.06 + 0.5 * Math.min(1, v / (mx || 1))).toFixed(3)})`;
      const head = h('tr', null, h('th', null, 'Năm'), MON.map((m) => h('th', { class: 'num' }, m)), h('th', { class: 'num' }, metric === 'd' ? 'TB/ngày' : 'Cả năm'), h('th', { class: 'num' }, 'So với năm trước'));
      const body = years.map((y, yi) => {
        let tot = 0, days = 0, qq = 0;
        const tds = MON.map((_, mi) => {
          const s = byYM[y + '-' + String(mi + 1).padStart(2, '0')];
          if (!s) return h('td', { class: 'h mute' }, '–');
          const v = mval(s, metric);
          tot += s.r; days += s.days; qq += s.q;
          return h('td', { class: 'h', style: { background: heatBg(v) }, title: `${U.monthVN(s.m)}: ${U.vnd(s.r)} đ · ${s.days} ngày` }, mt[1] === U.vnd ? U.short(v) : mt[1](v), s.partial ? '*' : '');
        });
        const prev = years[yi - 1];
        let yoy = null;
        if (prev) {
          // so sánh cùng số tháng đã có dữ liệu
          let a = 0, b = 0;
          for (let mi = 1; mi <= 12; mi++) {
            const k = String(mi).padStart(2, '0');
            if (byYM[y + '-' + k]) { a += mval(byYM[y + '-' + k], 'r'); b += byYM[prev + '-' + k] ? mval(byYM[prev + '-' + k], 'r') : 0; }
          }
          yoy = C.pct(a, b);
        }
        const totShow = metric === 'r' ? tot : metric === 'q' ? qq : days ? tot / days : 0;
        return h('tr', null, h('td', { class: 'h', style: { textAlign: 'left', fontWeight: 700 } }, y), tds, h('td', { class: 'h', style: { fontWeight: 700 } }, metric === 'q' ? U.int(totShow) : U.short(totShow)), h('td', { class: 'h' }, yoy === null ? '' : U.delta(yoy)));
      });
      root.append(V.card('Bản đồ nhiệt theo tháng × năm', `${mt[0]} — màu đậm = cao. Cột cuối so cùng số tháng đã có dữ liệu.`, h('div', { class: 'tw heat', style: { maxHeight: 'none' } }, h('table', { class: 't' }, h('thead', null, head), h('tbody', null, body), (() => {
        // dòng tổng cộng: cộng các năm theo từng tháng (bình quân/ngày thì lấy tổng doanh thu chia tổng số ngày)
        const agg = (list) => { const a = list.reduce((x, s) => ({ r: x.r + s.r, q: x.q + s.q, d: x.d + s.days }), { r: 0, q: 0, d: 0 }); return metric === 'r' ? a.r : metric === 'q' ? a.q : a.d ? a.r / a.d : 0; };
        const fm = (v) => (metric === 'q' ? U.int(v) : U.short(v));
        const all = [];
        const cells = MON.map((_, mi) => { const l = years.map((y) => byYM[y + '-' + String(mi + 1).padStart(2, '0')]).filter(Boolean); all.push(...l); return h('td', { class: 'h', style: { fontWeight: 700 } }, l.length ? fm(agg(l)) : '–'); });
        return h('tfoot', null, h('tr', null, h('td', { class: 'h', style: { textAlign: 'left', fontWeight: 700 } }, 'Tổng cộng'), cells, h('td', { class: 'h', style: { fontWeight: 700 } }, fm(agg(all))), h('td', { class: 'h' })));
      })()))));

      /* line chart theo năm + lũy kế */
      const lineDs = years.map((y, i) => ({
        label: y,
        data: MON.map((_, mi) => { const s = byYM[y + '-' + String(mi + 1).padStart(2, '0')]; return s ? mval(s, metric) : null; }),
        borderColor: YCOL[i % YCOL.length], backgroundColor: YCOL[i % YCOL.length], tension: .25, pointRadius: 3, borderWidth: y === years[years.length - 1] ? 3 : 2, spanGaps: false,
      }));
      const cumDs = years.map((y, i) => {
        let acc = 0;
        return { label: y, data: MON.map((_, mi) => { const s = byYM[y + '-' + String(mi + 1).padStart(2, '0')]; if (!s) return null; acc += mval(s, metric === 'd' ? 'r' : metric); return acc; }), borderColor: YCOL[i % YCOL.length], backgroundColor: YCOL[i % YCOL.length], tension: .15, pointRadius: 2, borderWidth: y === years[years.length - 1] ? 3 : 2 };
      });
      const yScale = { ticks: { callback: mt[2] } };
      const tip = { callbacks: { label: (c) => ` ${c.dataset.label}: ${mt[1](c.parsed.y)}` } };
      root.append(h('div', { class: 'grid g2', style: { marginTop: '14px' } },
        V.card('So sánh các năm theo tháng', mt[0], U.chart({ type: 'line', data: { labels: MON, datasets: lineDs }, options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: tip }, scales: { y: yScale } } })),
        V.card('Lũy kế từ đầu năm', metric === 'd' ? 'Doanh thu lũy kế' : mt[0], U.chart({ type: 'line', data: { labels: MON, datasets: cumDs }, options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: tip }, scales: { y: yScale } } }))));

      /* mùa vụ */
      const fullYears = years.filter((y) => MON.every((_, mi) => byYM[y + '-' + String(mi + 1).padStart(2, '0')] && !byYM[y + '-' + String(mi + 1).padStart(2, '0')].partial));
      if (fullYears.length) {
        const idx = MON.map((_, mi) => {
          const v = fullYears.map((y) => { const tot = MON.reduce((a, __, k) => a + byYM[y + '-' + String(k + 1).padStart(2, '0')].r, 0); return byYM[y + '-' + String(mi + 1).padStart(2, '0')].r / (tot / 12); });
          return v.reduce((a, b) => a + b, 0) / v.length;
        });
        root.append(h('div', { style: { marginTop: '14px' } }, V.card('Chỉ số mùa vụ', `Trung bình doanh thu từng tháng so với trung bình tháng của cả năm (100% = bình thường). Tính trên các năm đủ 12 tháng: ${fullYears.join(', ')}.`, U.chart({
          type: 'bar', data: { labels: MON, datasets: [{ data: idx.map((x) => x * 100), backgroundColor: idx.map((x) => (x >= 1 ? '#3fc1c9' : '#ffb26b')), borderRadius: 4 }] },
          options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + c.parsed.y.toFixed(0) + '%' } } }, scales: { y: { ticks: { callback: (v) => v + '%' } } } },
        }, 'sm'))));
      }

      /* bảng chi tiết */
      const rows = ser.map((s, i) => {
        const prev = ser[i - 1], ly = byYM[C.addMonths(s.m, -12)];
        return { s, mom: prev ? C.pct(s.perDay, prev.perDay) : null, yoy: ly ? C.pct(s.perDay, ly.perDay) : null, yoyTot: ly ? C.pct(s.r, ly.r) : null };
      });
      root.append(h('div', { style: { marginTop: '14px' } }, V.card('Chi tiết từng tháng', 'MoM / YoY so theo doanh thu bình quân mỗi ngày để tháng chưa đủ ngày vẫn so sánh được. "YoY tổng" so tổng tháng.', U.dataTable({
        rows, sort: { k: 'm', dir: 'desc' }, pageSize: 24, csv: 'doanh-thu-theo-thang',
        cols: [
          { k: 'm', label: 'Tháng', get: (r) => r.s.m, fmt: (v, r) => U.monthVN(v) + (r.s.partial ? ' *' : '') },
          { k: 'd', label: 'Ngày DL', num: true, get: (r) => r.s.days, fmt: (v, r) => (r.s.partial ? `${v}/${r.s.m && C.dIM(r.s.m)}` : v) },
          { k: 'r', label: 'Doanh thu', num: true, get: (r) => r.s.r, fmt: U.vnd },
          { k: 'pd', label: 'DT/ngày', num: true, get: (r) => r.s.perDay, fmt: U.vnd },
          { k: 'q', label: 'SL', num: true, get: (r) => r.s.q, fmt: U.int },
          { k: 'asp', label: 'Giá TB', num: true, get: (r) => (r.s.q ? r.s.r / r.s.q : 0), fmt: U.vnd },
          { k: 'mom', label: 'MoM/ngày', num: true, get: (r) => r.mom, fmt: (v) => (v === null ? '' : U.delta(v)) },
          { k: 'yoy', label: 'YoY/ngày', num: true, get: (r) => r.yoy, fmt: (v) => (v === null ? '' : U.delta(v)) },
          { k: 'yoyT', label: 'YoY tổng', num: true, get: (r) => r.yoyTot, fmt: (v) => (v === null ? '' : U.delta(v)) },
          { k: 'c0', label: 'Offline', num: true, get: (r) => r.s.ch[1], fmt: U.vnd },
          { k: 'c1', label: 'Ký gửi', num: true, get: (r) => r.s.ch[3], fmt: U.vnd },
          { k: 'c2', label: 'Online', num: true, get: (r) => r.s.ch[5], fmt: U.vnd },
          { k: 'po', label: '% Online', num: true, get: (r) => (r.s.r ? r.s.ch[5] / r.s.r : 0), fmt: (v) => U.pct0(v) },
        ] }).el)));
    };
    draw();
    return root;
  };

  /* ================= KÊNH BÁN ================= */
  SD.views.channels = (S) => {
    const M = S.M, f = S.cur(), cf = S.cmpFlt();
    const f0 = Object.assign({}, f, { cm: 7 });
    const T = C.totals(M, f0);
    const T0 = cf && C.monthsBetween(cf.from, cf.to).some((m) => M.info[m]) ? C.totals(M, Object.assign({}, cf, { cm: 7 })) : null;
    const root = h('div');
    V.periodNotes(S).forEach((n) => root.append(n));
    const tot = T.ch[1] + T.ch[3] + T.ch[5] || 1;
    root.append(h('div', { class: 'grid g3', style: { marginBottom: '14px' } }, [0, 1, 2].map((i) => {
      const r = T.ch[i * 2 + 1], q = T.ch[i * 2];
      return V.kpi({ title: V.CH_NAME[i], value: U.short(r), sub: `${U.pct0(r / tot)} doanh thu · ${U.int(q)} cái · ${U.vnd(q ? r / q : 0)} đ/cái`, delta: T0 ? C.pct(r, T0.ch[i * 2 + 1]) : undefined, cmpText: T0 ? 'vs ' + S.cmpLabel() : '' });
    })));
    const ser = C.series(M, { cm: 7, groups: S.flt.groups });
    const view = ser.filter((s) => s.m <= f.to).slice(-Math.max(24, C.monthsBetween(f.from, f.to).length)); // dừng ở kỳ đang chọn
    root.append(h('div', { class: 'grid g2', style: { marginBottom: '14px' } },
      V.card('Doanh thu từng kênh theo tháng', 'Đường — cho thấy kênh nào đang tăng, kênh nào đang giảm', U.chart({
        type: 'line', data: { labels: view.map((s) => U.monthS(s.m)), datasets: [0, 1, 2].map((i) => ({ label: V.CH_NAME[i], data: view.map((s) => s.ch[i * 2 + 1]), borderColor: V.CH_COL[i], backgroundColor: V.CH_COL[i], tension: .25, pointRadius: 1.5 })) },
        options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.vnd(c.parsed.y)} đ` } } }, scales: { y: { ticks: { callback: U.shortAxis } } } },
      })),
      V.card('Tỷ trọng kênh theo tháng', '100% = tổng doanh thu tháng', U.chart({
        type: 'bar', data: { labels: view.map((s) => U.monthS(s.m)), datasets: [0, 1, 2].map((i) => ({ label: V.CH_NAME[i], data: view.map((s) => (s.r ? (s.ch[i * 2 + 1] / s.r) * 100 : 0)), backgroundColor: V.CH_COL[i], stack: 's' })) },
        options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${c.parsed.y.toFixed(1)}%` } } }, scales: { x: { stacked: true }, y: { stacked: true, max: 100, ticks: { callback: (v) => v + '%' } } } },
      }))));

    // nhóm hàng × kênh
    const g = C.groupBy(M, f0, (F) => F.group).filter((x) => x.r !== 0).sort((a, b) => b.r - a.r);
    root.append(V.card('Nhóm hàng theo kênh', 'Doanh thu từng nhóm chia theo kênh trong kỳ', U.dataTable({
      rows: g, sort: { k: 'r', dir: 'desc' }, pageSize: 15, csv: 'nhom-hang-theo-kenh', search: (r) => r.key,
      cols: [
        { k: 'key', label: 'Nhóm hàng', get: (r) => r.key },
        { k: 'r', label: 'Tổng DT', num: true, get: (r) => r.r, fmt: U.vnd },
        { k: 'c0', label: 'Offline', num: true, get: (r) => r.ch[1], fmt: U.vnd },
        { k: 'c1', label: 'Ký gửi', num: true, get: (r) => r.ch[3], fmt: U.vnd },
        { k: 'c2', label: 'Online', num: true, get: (r) => r.ch[5], fmt: U.vnd },
        { k: 'mix', label: 'Cơ cấu', nosort: true, get: (r) => r.ch, fmt: (v) => V.chBar(v), noCsv: true },
        { k: 'po', label: '% Online', num: true, get: (r) => (r.r ? r.ch[5] / r.r : 0), fmt: (v) => U.pct0(v) },
      ] }).el));

    // top mã cha mỗi kênh
    const par = C.groupBy(M, f0, (F) => F.parent).filter((p) => !M.parents[p.key].isOther);
    root.append(h('div', { class: 'grid g3', style: { marginTop: '14px' } }, [0, 1, 2].map((i) => {
      const top = [...par].sort((a, b) => b.ch[i * 2 + 1] - a.ch[i * 2 + 1]).slice(0, 10).filter((x) => x.ch[i * 2 + 1] > 0);
      return V.card('Top 10 mã cha · ' + V.CH_NAME[i], null, h('div', { class: 'tw', style: { maxHeight: 'none' } }, h('table', { class: 't' }, h('tbody', null, top.map((x, k) =>
        h('tr', { class: 'click', onclick: () => V.openProduct(S, x.key) }, h('td', null, k + 1), h('td', { class: 'wrap', title: x.key }, M.parents[x.key].name), h('td', { class: 'num' }, U.short(x.ch[i * 2 + 1])))), h('tfoot', null, h('tr', null, h('td'), h('td', null, 'Tổng cộng'), h('td', { class: 'num' }, U.short(top.reduce((a, x) => a + x.ch[i * 2 + 1], 0)))))))));
    })));
    return root;
  };
})();
