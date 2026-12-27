/* Trang Xu hướng & mùa vụ + Kênh bán */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;
  let metric = 'r';

  SD.views.trends = (S) => {
    const months = C.series(S.M, { cm: S.flt.cm, groups: S.flt.groups });
    const root = h('div');
    const channel = (k, label, i) => ({ k, label, num: true, get: (r) => r.s.ch[i], fmt: U.vnd });
    const draw = () => {
      U.destroyCharts();
      root.replaceChildren();
      V.trendReport(root, { months, metric, onMetric: (k) => { metric = k; draw(); },
        note: 'Áp dụng bộ lọc kênh / nhóm hàng ở trên. Ô có dấu * là tháng chưa đủ ngày.',
        count: 'Số lượng', countShort: 'SL', perCount: 'Giá TB', csv: 'doanh-thu-theo-thang',
        /* file doanh thu SUNDAY: từ 01/2026 là số chưa VAT, trước đó là số đã gồm VAT */
        noteOf: (s) => (s.m.slice(0, 4) === '2026' ? ['So với 2025 bị thấp hơn thực tế khoảng 7–8%: số 2026 chưa VAT, số 2025 gồm VAT.'] : []),
        guide: ['Từ 01/2026 số trong file là chưa VAT, trước đó gồm VAT 8%.'],
        extraCols: [channel('c0', V.CH_NAME[0], 1), channel('c1', 'Ký gửi', 3), channel('c2', 'Online', 5),
          { k: 'po', label: '% Online', num: true, get: (r) => (r.s.r ? r.s.ch[5] / r.s.r : 0), fmt: (v) => U.pct0(v) }] });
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
    const lay = V.page(root);
    V.periodNotes(S).forEach((n) => lay.alert(n));
    const tot = T.ch[1] + T.ch[3] + T.ch[5] || 1;
    lay.kpi(h('div', { class: 'grid g3', style: { marginBottom: '14px' } }, [0, 1, 2].map((i) => {
      const r = T.ch[i * 2 + 1], q = T.ch[i * 2];
      return V.kpi({ title: V.CH_NAME[i], value: U.short(r), sub: `${U.pct0(r / tot)} doanh thu · ${U.int(q)} cái · ${U.vnd(q ? r / q : 0)} đ/cái`, delta: T0 ? C.pct(r, T0.ch[i * 2 + 1]) : undefined, cmpText: T0 ? 'vs ' + S.cmpLabel() : '' });
    })));
    const ser = C.series(M, { cm: 7, groups: S.flt.groups });
    const view = ser.filter((s) => s.m <= f.to).slice(-Math.max(24, C.monthsBetween(f.from, f.to).length)); // dừng ở kỳ đang chọn
    lay.chart(h('div', { class: 'grid g2', style: { marginBottom: '14px' } },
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
    lay.table(V.card('Nhóm hàng theo kênh', 'Doanh thu từng nhóm chia theo kênh trong kỳ', U.dataTable({
      rows: g, sort: { k: 'r', dir: 'desc' }, pageSize: 15, csv: 'nhom-hang-theo-kenh', search: (r) => r.key,
      cols: [
        { k: 'key', label: 'Nhóm hàng', get: (r) => r.key },
        { k: 'r', label: 'Tổng DT', num: true, get: (r) => r.r, fmt: U.vnd },
        { k: 'c0', label: V.CH_NAME[0], num: true, get: (r) => r.ch[1], fmt: U.vnd },
        { k: 'c1', label: 'Ký gửi', num: true, get: (r) => r.ch[3], fmt: U.vnd },
        { k: 'c2', label: 'Online', num: true, get: (r) => r.ch[5], fmt: U.vnd },
        { k: 'mix', label: 'Cơ cấu', nosort: true, get: (r) => r.ch, fmt: (v) => V.chBar(v), noCsv: true },
        { k: 'po', label: '% Online', num: true, get: (r) => (r.r ? r.ch[5] / r.r : 0), fmt: (v) => U.pct0(v) },
      ] }).el));

    // top mã cha mỗi kênh
    const par = C.groupBy(M, f0, (F) => F.parent).filter((p) => !M.parents[p.key].isOther);
    lay.table(h('div', { class: 'grid g3', style: { marginTop: '14px' } }, [0, 1, 2].map((i) => {
      const top = [...par].sort((a, b) => b.ch[i * 2 + 1] - a.ch[i * 2 + 1]).slice(0, 10).filter((x) => x.ch[i * 2 + 1] > 0);
      return V.card('Top 10 mã cha · ' + V.CH_NAME[i], null, h('div', { class: 'tw', style: { maxHeight: 'none' } }, h('table', { class: 't' }, h('tbody', null, top.map((x, k) =>
        h('tr', { class: 'click', onclick: () => V.openProduct(S, x.key) }, h('td', null, k + 1), h('td', { class: 'wrap', title: x.key }, M.parents[x.key].name), h('td', { class: 'num' }, U.short(x.ch[i * 2 + 1])))), h('tfoot', null, h('tr', null, h('td'), h('td', null, 'Tổng cộng'), h('td', { class: 'num' }, U.short(top.reduce((a, x) => a + x.ch[i * 2 + 1], 0)))))))));
    })));
    return root;
  };
})();
