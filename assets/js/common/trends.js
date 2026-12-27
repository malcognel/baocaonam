/* Xu hướng & mùa vụ: bản đồ nhiệt, so sánh năm, lũy kế, mùa vụ, thứ trong tuần, bảng từng tháng.
   Dùng cho SUNDAY, moments và Doanh số Online. Cách dùng: COMPONENTS.md
   o = { days: [{ d, r, q, gross }] xếp theo ngày, HOẶC months: [{ m, r, q, days, partial }] khi nguồn chỉ có số theo tháng,
         metric 'r'|'d'|'q', onMetric(k), note, count, countShort, perCount, gross, csv, extraCols,
         metrics (khóa được chọn, mặc định cả ba), noteOf(tháng) → [lưu ý của riêng tháng đó], guide [lưu ý chung của nguồn] }
   Hộp rê chuột ở trend-hover.js */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;
  const { MON, YCOL, mval } = V;

  const gap = { marginTop: '14px' };
  const WD = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const yColor = (y) => YCOL[(Number(y) - 2023 + YCOL.length) % YCOL.length];
  const pad = (n) => String(n).padStart(2, '0');
  const wdIndex = (d) => (new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7;
  const sum = (arr, k) => arr.reduce((a, x) => a + x[k], 0);
  /* tháng gộp từ các nguồn khác nhau (src) thì không so được với nhau */
  const same = (a, b) => (a.src || '') === (b.src || '');

  /* các ngày của một tháng, mới nhất ở trên */
  function daysTable(o, m) {
    const head = [['Ngày'], ['Thứ'], ['Doanh thu', true], o.gross ? ['Gồm VAT', true] : null, [o.countShort, true], [o.perCount, true]].filter(Boolean);
    const num = (v) => h('td', { class: 'num' }, v);
    const rows = o.days.filter((x) => x.d.slice(0, 7) === m).slice().reverse().map((x) => h('tr', null, h('td', null, U.datePlain(x.d)), h('td', null, SD.dayWord(x.d)),
      num(U.vnd(x.r)), o.gross ? num(U.vnd(x.gross)) : null, num(U.int(x.q)), num(x.q ? U.vnd(x.r / x.q) : '–')));
    return U.sheet.table(head, rows);
  }

  V.trendReport = (root, o) => {
    const METRICS = { r: ['Doanh thu', U.vnd, U.shortAxis], d: ['Doanh thu / ngày', U.vnd, U.shortAxis], q: [o.count, U.int, (v) => U.int(v)] };
    const metric = o.metric;
    const picks = o.metrics ? Object.fromEntries(o.metrics.map((k) => [k, METRICS[k]])) : METRICS;
    const byYM = {};
    if (o.months) o.months.forEach((s) => (byYM[s.m] = s));
    else o.days.forEach((x) => {
      const m = x.d.slice(0, 7);
      const s = (byYM[m] = byYM[m] || { m, r: 0, gross: 0, q: 0, days: 0 });
      s.r += x.r; s.gross += x.gross || 0; s.q += x.q; s.days++;
    });
    const ser = Object.keys(byYM).sort().map((m) => byYM[m]);
    if (!o.months) ser.forEach((s) => { s.perDay = s.r / s.days; s.partial = s.days < C.dIM(s.m); });
    const years = [...new Set(ser.map((s) => s.m.slice(0, 4)))];
    const at = (y, mi) => byYM[y + '-' + pad(mi + 1)];
    const mt = METRICS[metric];
    const money = metric !== 'q';

    root.append(V.metricBar(picks, metric, o.onMetric, o.note));
    const H = V.trendHover(ser, { metric, noteOf: o.noteOf, gross: o.gross });
    const guide = (...lines) => V.trendGuide(lines.concat(o.guide || []));

    /* bản đồ nhiệt */
    let mx = 0;
    ser.forEach((s) => { if (!s.partial) mx = Math.max(mx, mval(s, metric)); });
    const heatBg = V.heatBg(mx);
    const head = V.heatHead(metric);
    const bold = { fontWeight: 700 };
    const body = years.map((y, yi) => {
      let tot = 0, days = 0, qq = 0;
      const tds = MON.map((_, mi) => {
        const s = at(y, mi);
        if (!s) return h('td', { class: 'h mute' }, '–');
        const v = mval(s, metric);
        tot += s.r; days += s.days; qq += s.q;
        return H.cell(h('td', { class: 'h', style: { background: heatBg(v) } }, money ? U.short(v) : U.int(v), s.partial ? '*' : ''), s);
      });
      const prev = years[yi - 1];
      let yoy = null;
      if (prev) {
        // so cùng các tháng đã có dữ liệu; tháng đang dở thì quy tháng năm trước về cùng số ngày
        let a = 0, b = 0;
        MON.forEach((_, mi) => {
          const s = at(y, mi), p = at(prev, mi);
          if (!s || (p && !same(s, p))) return;
          a += s.r;
          if (p) b += s.partial ? p.perDay * s.days : p.r;
        });
        yoy = b ? C.pct(a, b) : null;
      }
      const totShow = metric === 'r' ? tot : metric === 'q' ? qq : days ? tot / days : 0;
      return h('tr', null, h('td', { class: 'h', style: { textAlign: 'left', fontWeight: 700 } }, y), tds, h('td', { class: 'h', style: bold }, money ? U.short(totShow) : U.int(totShow)), h('td', { class: 'h' }, yoy === null ? '' : U.delta(yoy)));
    });
    const agg = V.heatAgg(metric);
    const fm = (v) => (money ? U.short(v) : U.int(v));
    const foot = h('tfoot', null, h('tr', null, h('td', { class: 'h', style: { textAlign: 'left', fontWeight: 700 } }, 'Tổng cộng'),
      MON.map((_, mi) => { const l = years.map((y) => at(y, mi)).filter(Boolean); return h('td', { class: 'h', style: bold }, l.length ? fm(agg(l)) : '–'); }),
      h('td', { class: 'h', style: bold }, fm(agg(ser))), h('td', { class: 'h' })));
    root.append(V.card('Bản đồ nhiệt theo tháng × năm', `${mt[0]} — màu đậm = cao. Cột cuối so cùng số tháng đã có dữ liệu.`, h('div', { class: 'tw heat', style: { maxHeight: 'none' } }, h('table', { class: 't' }, h('thead', null, head), h('tbody', null, body), foot)),
      guide('Màu càng đậm thì số càng cao.', 'Ô có dấu * là tháng chưa đủ ngày: tổng thấp hơn thực tế cả tháng.', 'Rê chuột hoặc chạm vào ô để xem so tháng trước, cùng kỳ, lũy kế.')));

    /* so sánh các năm + lũy kế */
    const line = (y, data, extra) => Object.assign({ label: y, data, borderColor: yColor(y), backgroundColor: yColor(y), borderWidth: y === years[years.length - 1] ? 3 : 2 }, extra);
    const lineDs = years.map((y) => line(y, MON.map((_, mi) => (at(y, mi) ? mval(at(y, mi), metric) : null)), { tension: 0.25, pointRadius: 3, spanGaps: false }));
    const cumDs = years.map((y) => {
      let acc = 0;
      return line(y, MON.map((_, mi) => { const s = at(y, mi); if (!s) return null; acc += mval(s, metric === 'd' ? 'r' : metric); return acc; }), { tension: 0.15, pointRadius: 2 });
    });
    root.append(h('div', { class: 'grid g2', style: gap },
      V.card('So sánh các năm theo tháng', mt[0], V.yearChart(lineDs, mt, H.chart('line')),
        guide('Mỗi đường là một năm; hai đường cách nhau ở cùng một tháng là chênh lệch cùng kỳ.', 'Tháng đang dở sẽ tụt xuống khi xem tổng. Chọn Doanh thu / ngày để so công bằng.', 'Tết rơi vào tháng 1 hoặc 2 tùy năm nên hai tháng này hay lệch.')),
      V.card('Lũy kế từ đầu năm', metric === 'd' ? 'Doanh thu lũy kế' : mt[0], V.yearChart(cumDs, mt, H.chart('cum')),
        guide('Đường nằm trên nghĩa là tính đến cùng tháng đang bán được nhiều hơn năm kia.', 'Điểm cuối có tháng đang dở; phần trăm trong hộp đã quy năm trước về cùng số ngày.', 'Một đợt lớn đầu năm giữ khoảng cách đến cuối năm, nên xem thêm từng tháng.'))));

    /* mùa vụ: chỉ số theo tháng và theo thứ trong tuần */
    const cards = [];
    const fullYears = years.filter((y) => MON.every((_, mi) => at(y, mi) && !at(y, mi).partial && same(at(y, mi), at(y, 0))));
    if (fullYears.length) {
      const idx = MON.map((_, mi) => fullYears.reduce((a, y) => a + at(y, mi).r / (MON.reduce((t, __, k) => t + at(y, k).r, 0) / 12), 0) / fullYears.length);
      cards.push(V.card('Chỉ số mùa vụ', `Doanh thu từng tháng so với trung bình tháng của năm (100% = bình thường). Các năm đủ 12 tháng: ${fullYears.join(', ')}.`, U.chart({
        type: 'bar', data: { labels: MON, datasets: [{ data: idx.map((x) => x * 100), backgroundColor: idx.map((x) => (x >= 1 ? '#3fc1c9' : '#ffb26b')), borderRadius: 4 }] },
        options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + c.parsed.y.toFixed(0) + '%' } } }, scales: { y: { ticks: { callback: (v) => v + '%' } } } },
      }, o.days ? 'sm' : ''), guide('100% là tháng bình thường của năm.', 'Chỉ tính các năm đủ 12 tháng; ít năm thì một đợt bất thường đủ làm lệch chỉ số.')));
    }
    if (o.days) cards.push(V.card('Theo thứ trong tuần', (money ? 'Doanh thu' : o.count) + ' bình quân mỗi ngày bán, từng năm', U.chart({
      type: 'bar',
      data: { labels: WD, datasets: years.map((y) => ({ label: y, backgroundColor: yColor(y), borderRadius: 3,
        data: WD.map((_, w) => {
          const list = o.days.filter((x) => x.d.slice(0, 4) === y && wdIndex(x.d) === w && x.q > 0);
          return list.length ? sum(list, money ? 'r' : 'q') / list.length : null;
        }) })) },
      options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.vnd(c.parsed.y)}` } } }, scales: { y: { ticks: { callback: money ? U.shortAxis : (v) => U.int(v) } } } },
    }, 'sm'), guide('Bình quân mỗi ngày có bán, không phải tổng.', 'Ngày lễ, Tết và đợt khuyến mại làm lệch thứ tương ứng.')));
    root.append(h('div', { class: cards.length > 1 ? 'grid g2' : '', style: gap }, cards));

    /* bảng chi tiết */
    const rows = ser.map((s, i) => {
      const before = ser[i - 1], year = byYM[C.addMonths(s.m, -12)];
      const prev = before && same(s, before) ? before : null, ly = year && same(s, year) ? year : null;
      return { s, mom: prev ? C.pct(s.perDay, prev.perDay) : null, yoy: ly ? C.pct(s.perDay, ly.perDay) : null, yoyTot: ly ? C.pct(s.r, ly.r) : null };
    });
    const pct = (v) => (v === null ? '' : U.delta(v));
    const counted = !o.metrics || o.metrics.includes('q');
    root.append(h('div', { style: gap }, V.card('Chi tiết từng tháng', (o.days ? 'Bấm dấu + ở đầu dòng để xem từng ngày. ' : '') + 'MoM / YoY so theo doanh thu bình quân mỗi ngày để tháng chưa đủ ngày vẫn so sánh được. "YoY tổng" so tổng tháng.', U.dataTable({
      rows, sort: { k: 'm', dir: 'desc' }, pageSize: 24, csv: o.csv, rowId: (r) => r.s.m, expand: o.days ? (r) => daysTable(o, r.s.m) : undefined,
      cols: [
        { k: 'm', label: 'Tháng', get: (r) => r.s.m, fmt: (v, r) => U.monthVN(v) + (r.s.partial ? ' *' : '') },
        { k: 'd', label: 'Ngày DL', num: true, get: (r) => r.s.dataDays || r.s.days, fmt: (v, r) => (r.s.partial ? `${v}/${C.dIM(r.s.m)}` : v) },
        { k: 'r', label: 'Doanh thu', num: true, get: (r) => r.s.r, fmt: U.vnd },
        o.gross ? { k: 'gross', label: 'Gồm VAT', num: true, get: (r) => r.s.gross, fmt: U.vnd } : null,
        { k: 'pd', label: 'DT/ngày', num: true, get: (r) => r.s.perDay, fmt: U.vnd },
        counted ? { k: 'q', label: o.countShort, num: true, get: (r) => r.s.q, fmt: U.int } : null,
        counted ? { k: 'asp', label: o.perCount, num: true, sum: false, get: (r) => (r.s.q ? r.s.r / r.s.q : 0), fmt: U.vnd } : null,
        { k: 'mom', label: 'MoM/ngày', num: true, get: (r) => r.mom, fmt: pct },
        { k: 'yoy', label: 'YoY/ngày', num: true, get: (r) => r.yoy, fmt: pct },
        { k: 'yoyT', label: 'YoY tổng', num: true, get: (r) => r.yoyTot, fmt: pct },
        ...(o.extraCols || []),
      ].filter(Boolean) }).el)));
  };
})();
