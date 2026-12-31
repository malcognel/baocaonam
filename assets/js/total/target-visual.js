/* Phần trực quan của trang Mục tiêu (để trình bày): biểu đồ tròn, cột theo cửa hàng và theo quý, lũy kế, bản đồ nhiệt.
   TG.visual({ year, parts: [{ src, plan, rows }], rows: 12 tháng đã gộp }) → { top: [phần tử], bottom: [phần tử] } */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const { h } = U;
  const TG = SD.target;
  const QUARTERS = ['Quý 1', 'Quý 2', 'Quý 3', 'Quý 4'];
  const GRADE_BG = { ok: 'var(--up-bg)', near: 'var(--warn-bg)', bad: 'var(--down-bg)' };

  const sum = (list) => list.reduce((a, v) => a + (v || 0), 0);
  const name = (src) => TG.SOURCES[src].name;
  const color = (src) => SD.total.SOURCES.find((x) => x.k === src).color;
  const quarters = (rows) => QUARTERS.map((_, q) => sum(rows.slice(q * 3, q * 3 + 3).map((r) => r.target)));
  const money = { y: { beginAtZero: true, ticks: { callback: (v) => U.shortAxis(v) } } };
  const bottomLegend = { legend: { display: true, position: 'bottom' }, tooltip: U.moneyTip };

  /* biểu đồ tròn: chú thích ghi luôn phần trăm để in ra vẫn đọc được */
  function donut(title, hint, labels, data, colors) {
    const all = sum(data) || 1;
    return SD.vc.card(title, hint, U.chart({
      type: 'doughnut',
      data: { labels: labels.map((l, i) => `${l} · ${U.pct0(data[i] / all)}`), datasets: [{ data, backgroundColor: colors }] },
      options: { cutout: '58%', plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.label} · ${U.vnd(c.parsed)} đ` } } } },
    }, 'sm'));
  }

  function donuts({ year, parts, rows }) {
    const target = sum(rows.map((r) => r.target));
    const actual = sum(rows.map((r) => r.actual));
    const stores = parts.length > 1;
    return h('div', { class: 'grid g3', style: { marginBottom: '14px' } },
      stores ? donut(`Ai gánh mục tiêu ${year}`, 'Tỷ trọng mục tiêu năm theo cửa hàng',
        parts.map((p) => name(p.src)), parts.map((p) => sum(p.rows.map((r) => r.target))), parts.map((p) => color(p.src))) : '',
      donut('Mục tiêu dồn vào quý nào', `Tổng ${U.short(target)}`, QUARTERS, quarters(rows), U.PAL.slice(0, 4)),
      actual ? donut(`Tiến độ ${year}`, `Đã đạt ${U.short(actual)} / ${U.short(target)}`, ['Đã đạt', 'Còn lại'], [actual, Math.max(0, target - actual)], [U.PAL[0], 'rgba(140,140,170,.3)'])
        : stores ? donut('Nền 12 tháng theo cửa hàng', 'Doanh thu đang có, để so với tỷ trọng mục tiêu',
          parts.map((p) => name(p.src)), parts.map((p) => (p.plan ? p.plan.base : 0)), parts.map((p) => color(p.src))) : '');
  }

  function columns({ year, parts }) {
    const actual = parts.map((p) => sum(p.rows.map((r) => r.actual)) || null);
    const byStore = SD.vc.card(`Cửa hàng: đang ở đâu, ${year} cần tới đâu`, 'Cột nhạt = nền 12 tháng, cột đậm = mục tiêu năm', U.chart({
      type: 'bar',
      data: {
        labels: parts.map((p) => name(p.src)),
        datasets: [
          { label: 'Nền 12 tháng', data: parts.map((p) => (p.plan ? p.plan.base : null)), backgroundColor: 'rgba(140,140,170,.4)' },
          { label: `Mục tiêu ${year}`, data: parts.map((p) => sum(p.rows.map((r) => r.target)) || null), backgroundColor: U.PAL[0] },
          ...(actual.some(Boolean) ? [{ label: 'Đã đạt', data: actual, backgroundColor: U.PAL[1] }] : []),
        ],
      },
      options: { plugins: bottomLegend, scales: money },
    }));
    const byQuarter = SD.vc.card(`Mục tiêu từng quý ${year}`, 'Cột chồng theo cửa hàng, chưa VAT', U.chart({
      type: 'bar',
      data: { labels: QUARTERS, datasets: parts.map((p) => ({ label: name(p.src), data: quarters(p.rows), backgroundColor: color(p.src) })) },
      options: { plugins: bottomLegend, scales: { x: { stacked: true }, y: Object.assign({ stacked: true }, money.y) } },
    }));
    return h('div', { class: 'grid g2', style: { marginBottom: '14px' } }, byStore, byQuarter);
  }

  function monthly({ year, parts, rows }) {
    const labels = rows.map((r) => 'T' + Number(r.m.slice(5)));
    const running = (k) => rows.reduce((list, r) => list.concat(r[k] === null ? null : (list.filter((v) => v !== null).pop() || 0) + r[k]), []);
    const stack = SD.vc.card(`Mục tiêu từng tháng ${year}`, 'Mỗi cột chia phần đóng góp của từng cửa hàng', U.chart({
      type: 'bar',
      data: { labels, datasets: parts.map((p) => ({ label: name(p.src), data: p.rows.map((r) => r.target), backgroundColor: color(p.src) })) },
      options: { plugins: bottomLegend, scales: { x: { stacked: true }, y: Object.assign({ stacked: true }, money.y) } },
    }));
    const cum = SD.vc.card(`Đường lũy kế ${year}`, 'Cộng dồn từ tháng 1: thực đạt nằm trên đường mục tiêu là đang vượt', U.chart({
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'Mục tiêu lũy kế', data: running('target'), borderColor: U.PAL[1], backgroundColor: U.PAL[1], tension: 0.2 },
          { label: 'Thực đạt lũy kế', data: running('actual'), borderColor: U.PAL[0], backgroundColor: U.PAL[0], borderWidth: 4, tension: 0.2 },
          { label: 'Cùng kỳ năm trước', data: running('ly'), borderColor: 'rgba(140,140,170,.7)', backgroundColor: 'rgba(140,140,170,.7)', borderDash: [5, 4], tension: 0.2 },
        ],
      },
      options: { interaction: { mode: 'index', intersect: false }, plugins: bottomLegend, scales: money },
    }));
    return h('div', { class: 'grid g2', style: { marginBottom: '14px' } }, stack, cum);
  }

  /* bản đồ nhiệt cửa hàng × tháng. cell(dòng tháng, nguồn) → { text, bg } | null */
  function heat(title, hint, parts, cell, top) {
    return SD.vc.card(title, hint, [top || null, h('div', { class: 'tw heat', style: { maxHeight: 'none', marginTop: top ? '10px' : null } }, h('table', { class: 't' },
      h('thead', null, h('tr', null, h('th', null, 'Cửa hàng'), parts[0].rows.map((r) => h('th', { class: 'num' }, 'T' + Number(r.m.slice(5)))))),
      h('tbody', null, parts.map((p) => h('tr', null, h('td', null, h('b', null, name(p.src))), p.rows.map((r) => {
        const c = cell(r, p);
        return h('td', { class: 'h', style: c ? { background: c.bg } : null }, c ? c.text : '–');
      }))))))]);
  }

  /* mục tiêu từng tháng đặt cạnh cùng tháng các năm trước, theo nguồn đang chọn ở bộ lọc */
  function history({ year, parts, rows }) {
    const month = (y, i) => {
      const k = `${y}-${String(i + 1).padStart(2, '0')}`;
      const v = parts.map((p) => p.ser[k]).filter((x) => x !== undefined);
      return v.length ? sum(v) : null;
    };
    const tone = ['rgba(140,140,170,.45)', U.PAL[3], U.PAL[2]];
    const years = [year - 3, year - 2, year - 1].map((y, i) => ({ y, color: tone[i], data: rows.map((_, m) => month(y, m)) })).filter((x) => x.data.some((v) => v !== null));
    return SD.vc.card(`Mục tiêu ${year} so cùng tháng các năm trước`, `${parts.map((p) => name(p.src)).join(', ')}. Chưa VAT; tháng chưa trọn để trống`, U.chart({
      type: 'line',
      data: {
        labels: rows.map((r) => 'T' + Number(r.m.slice(5))),
        datasets: [
          ...years.map((x) => ({ label: 'Năm ' + x.y, data: x.data, borderColor: x.color, backgroundColor: x.color, pointRadius: 2, borderWidth: 2, tension: 0.2 })),
          { label: 'Mục tiêu ' + year, data: rows.map((r) => r.target), borderColor: U.PAL[0], backgroundColor: U.PAL[0], borderWidth: 4, tension: 0.2 },
        ],
      },
      options: { interaction: { mode: 'index', intersect: false }, plugins: bottomLegend, scales: money },
    }));
  }

  /* bản đồ số tiền mục tiêu có công tắc VAT; bản đồ mức đạt là tỷ lệ nên không cần */
  function targetMap(year, parts, bg) {
    const box = h('div');
    const draw = () => box.replaceChildren(heat(`Bản đồ nhiệt: mục tiêu ${year}`, `Màu đậm = tháng cao điểm của chính cửa hàng đó. ${SD.vc.vat.on() ? 'Gồm VAT' : 'Chưa VAT'}`, parts,
      (r, p) => (r.target ? { text: U.short(SD.vc.vat.of(r.target)), bg: bg(p)(r.target) } : null), SD.vc.vat.chips(draw)));
    draw();
    return box;
  }

  TG.visual = (o) => {
    const { year, parts } = o;
    const peak = parts.map((p) => [p, Math.max(...p.rows.map((r) => r.target || 0))]);
    const bg = (p) => SD.vc.heatBg(peak.find((x) => x[0] === p)[1]);
    const done = (r) => (r.actual !== null && r.target ? r.actual / (r.target * (r.state === 'now' ? r.share || 1 : 1)) : null);
    return {
      top: [h('div', { style: { marginBottom: '14px' } }, history(o)), donuts(o), columns(o)],
      bottom: [
        monthly(o),
        targetMap(year, parts, bg),
        parts.some((p) => p.rows.some((r) => done(r) !== null))
          ? heat(`Bản đồ nhiệt: mức đạt ${year}`, `Xanh = đạt, vàng = từ ${U.pct0(TG.LIMITS.pace)}, đỏ = chưa đạt. Tháng đang chạy so theo nhịp`, parts,
            (r) => (done(r) === null ? null : { text: U.pct0(done(r)), bg: GRADE_BG[TG.grade(done(r))[2]] })) : '',
      ],
    };
  };
})();
