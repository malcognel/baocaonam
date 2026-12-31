/* Tổng hợp doanh thu SUNDAY (Offline Hội An, Ký gửi, Online) + moments theo tháng, quý hoặc năm.
   Mặc định tháng gần nhất. Chưa VAT là số chính, gồm VAT ghi kèm. Cột Tổng đứng đầu. */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;
  const D = SD.data;

  const { CHAN, MOM, OTH, SOURCES, add, sumRows, daily, change } = SD.total;
  const monthRow = (S, m) => SD.total.monthRow(S, m, flt);

  /* đơn vị xem: len = số tháng trong một kỳ */
  const UNITS = {
    month: { name: 'Tháng', low: 'tháng', len: 1, key: (m) => m, start: (k) => k, label: (k) => U.monthVN(k), short: (k) => U.monthS(k) },
    quarter: { name: 'Quý', low: 'quý', len: 3, key: (m) => m.slice(0, 4) + '-Q' + Math.ceil(Number(m.slice(5)) / 3),
      start: (k) => k.slice(0, 4) + '-' + String(Number(k.slice(6)) * 3 - 2).padStart(2, '0'), label: (k) => k.slice(5) + '/' + k.slice(0, 4), short: (k) => k.slice(5) + '/' + k.slice(2, 4) },
    year: { name: 'Năm', low: 'năm', len: 12, key: (m) => m.slice(0, 4), start: (k) => k + '-01', label: (k) => 'Năm ' + k, short: (k) => k },
  };

  /* preset 'range': khoảng ngày dayFrom..dayTo (total/range.js) */
  const flt = { unit: 'month', preset: 'last', from: null, to: null, dayFrom: null, dayTo: null, cmp: 'prev', src: new Set(SOURCES.map((s) => s.k)), groups: null, year: 'all' };

  const cell = (v, strong) => (v
    ? [h(strong ? 'b' : 'div', { style: { display: 'block' } }, U.vnd(v.x)), h('small', { class: 'mute', style: { display: 'block' }, title: SD.vat.Alt() }, U.vnd(v.r))]
    : '–');

  SD.views.total = (S) => {
    const root = h('div');
    let failed = null;

    const draw = () => {
      U.destroyCharts();
      root.replaceChildren();
      const lay = V.page(root);
      const momMonths = S.mom ? Object.keys(S.mom.days).map((k) => k.slice(0, 7)) : [];
      const months = [...new Set([...S.M.months, ...momMonths])].sort();
      const last = months[months.length - 1];
      const first = months[0];
      const unit = UNITS[flt.unit];
      /* các tháng thuộc một kỳ, chỉ lấy trong khoảng đã có dữ liệu */
      const monthsOf = (k) => C.monthsBetween(unit.start(k), C.addMonths(unit.start(k), unit.len - 1)).filter((m) => m >= first && m <= last);
      const periodRow = (k) => {
        const list = monthsOf(k);
        const r = Object.assign(sumRows(list.map((m) => monthRow(S, m))), { key: k });
        if (list.length && list.length < unit.len) {
          r.partial = true;
          if (list[list.length - 1] === last) r.notes.unshift(`chưa hết ${unit.low}: đến ${U.monthVN(last)}`);
        }
        return r;
      };
      const periods = [...new Set(months.map(unit.key))];
      if (flt.preset === 'last') { flt.from = flt.to = periods[periods.length - 1]; }
      if (flt.preset === 'lastfull') { flt.from = flt.to = [...periods].reverse().find((k) => !periodRow(k).partial) || periods[periods.length - 1]; }
      /* kỳ chọn nhanh: chỉ những kỳ không nhỏ hơn đơn vị đang xem và đang có dữ liệu */
      const fits = { month: SD.periods.MONTHLY, quarter: ['quarter', 'lastquarter', 'year', 'lyear'], year: ['year', 'lyear'] };
      const quickKeys = fits[flt.unit].filter((k) => SD.periods.monthsIn(k, months).length);
      if (quickKeys.includes(flt.preset)) { const q = SD.periods.monthsIn(flt.preset, months); flt.from = unit.key(q[0]); flt.to = unit.key(q[q.length - 1]); }

      /* khoảng ngày: data là dữ liệu đã cắt, mọi số bên dưới cộng lại từ nó */
      const R = flt.preset === 'range' ? SD.totalRange.of(S, flt) : null;
      const data = R ? R.S : S;
      const selKeys = R ? [] : periods.filter((k) => k >= flt.from && k <= flt.to);
      const shift = R ? 0 : flt.cmp === 'prev' ? -selKeys.length * unit.len : flt.cmp === 'yoy' ? -12 : 0;
      const cmpKeys = shift ? selKeys.map((k) => unit.key(C.addMonths(unit.start(k), shift))) : [];
      const sel = R ? R.months : selKeys.flatMap(monthsOf);
      SD.total.rankStores(data, sel, flt.groups); // tính trên mọi cửa hàng để bấm lọc không làm chip nhảy chỗ
      const tot = sumRows(sel.map((m) => monthRow(data, m)));
      const prev = R ? R.cmp && R.cmp.base : shift ? sumRows(cmpKeys.flatMap(monthsOf).map((m) => monthRow(S, m))) : null;
      const perDay = !R && (tot.partial || (prev ? prev.partial || tot.n !== prev.n : false));
      const cmpName = flt.cmp === 'yoy' ? 'cùng kỳ năm trước' : 'kỳ trước';
      const cmp = R ? R.cmp : shift ? SD.total.compare(S, flt, sel, cmpKeys.flatMap(monthsOf)) : null;
      const vs = cmp && cmp.same ? `${cmp.label} so ${cmp.baseLabel}` : 'vs ' + cmpName;
      const cmpText = cmp && cmp.same ? vs : (perDay ? 'BQ/ngày ' : '') + vs;
      const moved = (k, f) => (cmp ? change(cmp.cur, cmp.base, k, f) : null);
      const span = (a, b) => (a === b ? unit.label(a) : unit.label(a) + ' → ' + unit.label(b));
      const selName = R ? R.label : span(flt.from, flt.to);

      /* --- bộ lọc --- */
      const periodSel = (val, onPick) => V.select(periods.slice().reverse().map((k) => [k, unit.label(k)]), val,
        (v) => { flt.preset = 'custom'; flt.year = 'all'; onPick(v); draw(); });
      /* chọn khoảng ngày: mở sẵn đúng kỳ đang xem để đổi tiếp */
      const pickKind = (v) => {
        if (v === 'range') {
          const d = SD.totalRange.start(S, unit.start(flt.from), C.addMonths(unit.start(flt.to), unit.len - 1));
          Object.assign(flt, { dayFrom: d.from, dayTo: d.to, unit: 'month' });
        } else if (flt.preset === 'range') flt.from = flt.to = periods[periods.length - 1];
        flt.preset = v; flt.year = 'all'; draw();
      };
      const dayBox = (key) => V.dateInput(flt[key], (v) => { flt[key] = v; if (flt.dayFrom > flt.dayTo) flt[key === 'dayFrom' ? 'dayTo' : 'dayFrom'] = v; draw(); }, R.limits);
      const dirty = flt.unit !== 'month' || flt.preset !== 'last' || flt.cmp !== 'prev' || flt.groups || flt.src.size !== SOURCES.length;

      lay.filter(V.filterCard(
        V.fields(
          R ? null : V.field('Xem theo', V.select(Object.entries(UNITS).map(([v, u]) => [v, u.name]), flt.unit, (v) => { flt.unit = v; if (flt.preset !== 'lastfull') flt.preset = 'last'; draw(); })),
          V.field('Kỳ', V.periodSelect(['last', ...quickKeys, 'lastfull', 'range', 'custom'], flt.preset, pickKind, { last: unit.name + ' mới nhất', lastfull: unit.name + ' đủ gần nhất' })),
          R ? V.field('Từ ngày', dayBox('dayFrom'), { tag: 'div' }) : V.field('Từ ' + unit.low, periodSel(flt.from, (v) => { flt.from = v; if (flt.to < v) flt.to = v; })),
          R ? V.field('Đến ngày', dayBox('dayTo'), { tag: 'div' }) : V.field('Đến ' + unit.low, periodSel(flt.to, (v) => { flt.to = v; if (flt.from > v) flt.from = v; })),
          V.field('So với', V.select(V.CMP, flt.cmp, (v) => { flt.cmp = v; draw(); }))),
        SD.total.sourceRow(S, flt, draw,
          dirty ? V.clearBtn(() => { flt.unit = 'month'; flt.preset = 'last'; flt.cmp = 'prev'; flt.groups = null; SOURCES.forEach((s) => flt.src.add(s.k)); draw(); }) : null),
        V.filterSum(h('span', { class: 'mute' }, `Số chính ${SD.vat.word()}, số nhỏ ${SD.vat.alt()} (VAT 8%). SUNDAY trước 01/2026: chưa VAT = số trong file chia 1,08 (ước tính).`))));

      /* --- cảnh báo --- */
      if (failed) lay.alert(V.banner('warn', 'Không tải được dữ liệu moments: ' + failed + '. Tổng bên dưới chỉ có SUNDAY.'));
      else if (!S.mom) lay.alert(V.banner('info', 'Đang tải dữ liệu moments… Tổng bên dưới tạm thời chỉ có SUNDAY.'));
      if (R) R.notes.forEach((n) => lay.alert(V.banner(n[0], n[1])));
      if (CHAN.some((c) => flt.src.has(c.k)) && sel.some((m) => !data.M.info[m])) lay.alert(V.banner('warn', 'SUNDAY chưa có dữ liệu: ' + sel.filter((m) => !data.M.info[m]).map(U.monthVN).join(', ') + '.'));
      if (flt.groups && flt.src.has('mo')) lay.alert(V.banner('info', 'Đang lọc nhóm hàng SUNDAY nên không tính moments.'));

      /* --- chỉ số --- */
      /* hai hàng thẻ giống nhau: số đang chọn xem (f = 'x') ở trên, số còn lại (f = 'r') ở dưới */
      const ctx = { S: data, flt, months: sel, tot, prev, cmpName, cmp };
      /* hàng trên kèm: so cùng kỳ năm trước (khi đang so kỳ trước) và tiến độ mục tiêu (khi xem một tháng) */
      const goal = SD.total.goalLine(S, flt, !R && flt.unit === 'month' && sel.length === 1 ? sel[0] : null);
      const extra = (k) => {
        const d = flt.cmp === 'prev' && cmp && cmp.ly ? change(cmp.ly.cur, cmp.ly.base, k, 'x') : null;
        const g = goal(k);
        return d === null && !g ? null : h('div', null, d === null ? null : h('div', { class: 'd' }, U.delta(d), h('span', { class: 'mute' }, 'so cùng kỳ năm trước')), g);
      };
      const kpiRow = (f, vat) => {
        const kpi = (title, k, hero) => {
          const v = tot[k], d = moved(k, f);
          const only = k === 'all' ? null : k === 'sd' ? CHAN.map((c) => c.k) : [MOM.k];
          return SD.drill.kpi({ hero, title: title + ' ' + vat, value: v ? U.short(v[f]) : '–', delta: d === null ? undefined : d, cmpText, sub: v ? undefined : 'không có dữ liệu', extra: f === 'x' ? extra(k) : null }, () => Object.assign(SD.totalDrill.period(ctx, k, f), { reports: (l) => reports(l, only) }));
        };
        const dayNow = daily(tot, 'all', f);
        const dayCmp = moved('all', f) !== null ? C.pct(daily(cmp.cur, 'all', f), daily(cmp.base, 'all', f)) : null;
        return V.kpiGrid({ marginTop: '14px' },
          kpi('Tổng', 'all', true), kpi('SUNDAY', 'sd'), kpi('moments', 'mo'),
          SD.drill.kpi({ title: 'Bình quân/ngày ' + vat, value: dayNow ? U.short(dayNow) : '–', delta: dayCmp === null ? undefined : dayCmp, cmpText: vs }, () => Object.assign(SD.totalDrill.perDay(ctx, f), { reports: (l) => reports(l, null) })));
      };
      lay.kpi(kpiRow('x', SD.vat.word()), kpiRow('r', SD.vat.alt()));

      tables(lay, true);
      /* ngay dưới bản đồ nhiệt: bán gì trong kỳ, gộp các nguồn đang chọn; popup chi tiết không có */
      const soldCtx = { S: data, months: sel, src: flt.src, groups: flt.groups, label: selName, total: tot.all && tot.all.x, delta: moved('all', 'x'), cmpText };
      for (const card of [SD.soldPeriod.card(soldCtx), SD.soldPeriod.dayChart(soldCtx), SD.soldPeriod.dayCard(soldCtx)]) if (card) lay.chart(h('div', { style: { marginTop: '14px' } }, card));

      /* popup chi tiết gọi lại với một nguồn: đổi tạm nguồn đang chọn, số trong bảng và biểu đồ tính ngay lúc dựng */
      function reports(box, keys) {
        const was = flt.src;
        if (keys) flt.src = new Set(keys.filter((k) => was.has(k)));
        try { tables(box); } finally { flt.src = was; }
      }
      function tables(lay, main) {
        if (R && !main) return; // popup chi tiết: biểu đồ theo tháng không khớp khoảng ngày
        /* --- bảng: tất cả các kỳ, Tổng đứng đầu, sắp xếp theo cột, lọc theo năm --- */
        /* mỗi dòng so với kỳ liền trước hoặc cùng kỳ năm trước của chính nó */
        const step = flt.cmp === 'prev' ? -unit.len : flt.cmp === 'yoy' ? -12 : 0;
        const all = periods.slice().reverse().map((k) => {
          const r = periodRow(k);
          if (step) {
            const p = periodRow(unit.key(C.addMonths(unit.start(k), step)));
            const c = r.partial ? SD.total.compare(S, flt, monthsOf(k), monthsOf(p.key)) : null;
            r.chg = c && c.same ? change(c.cur, c.base, 'all') : change(r, p, 'all');
            r.chgNote = c && c.same ? 'cùng số ngày' : r.partial || p.partial || r.n !== p.n ? 'BQ/ngày' : '';
          }
          return r;
        });
        const cols = [{ k: 'all', name: 'Tổng', strong: true },
          ...SD.total.ranked().filter((c) => flt.src.has(c.k)),
          ...(all.some((r) => r.oth) ? [OTH] : []),
          ...(CHAN.some((c) => flt.src.has(c.k)) ? [{ k: 'sd', name: 'SUNDAY', strong: true }] : []),
          ...(flt.src.has('mo') && !flt.groups ? [MOM] : [])];
        const chgName = flt.cmp === 'yoy' ? 'So cùng kỳ' : 'So kỳ trước';

        const years = [...new Set(months.map((m) => m.slice(0, 4)))].reverse();
        if (flt.unit === 'year' || !years.includes(flt.year)) flt.year = 'all';
        const shown = () => all.filter((r) => flt.year === 'all' || r.key.slice(0, 4) === flt.year);

        const small = (text) => h('small', { class: 'mute', style: { display: 'block' } }, text);
        /* số cột SUNDAY và moments tô màu riêng */
        const tint = (k, kids) => (k === 'sd' || k === 'mo' ? h('div', { class: 'c-' + k }, kids) : kids);
        const tcols = [
          { k: 'key', label: unit.name, get: (r) => r.key, fmt: (k, r) => [unit.label(k), r.notes.length ? small(r.notes.join(' · ')) : null] },
          ...cols.map((c) => ({ k: c.k, label: c.name, num: true, get: (r) => (r[c.k] ? r[c.k].x : null), fmt: (x, r) => tint(c.k, cell(r[c.k], c.strong)) })),
        ];
        const more = SD.total.moreCols({ S, flt, unit, rows: all, periodRow, monthsOf });
        tcols.splice(2, 0, ...more.cols);
        if (step) tcols.splice(2, 0, { k: 'chg', label: chgName, num: true, title: `Tổng ${SD.vat.word()} ` + chgName.toLowerCase(), get: (r) => r.chg,
          fmt: (d, r) => (d === null || d === undefined ? '–' : [U.delta(d), r.chgNote ? small(r.chgNote) : null]) });

        const parts = cols.filter((c) => !c.strong);
        const mixOf = (get) => parts.map((c) => ({ name: c.name, value: (get(c.k) || { x: 0 }).x, color: c.color }));
        tcols.push(SD.compare.mixCol('Cơ cấu', (r) => mixOf((k) => r[k])));

        const foot = (rs) => {
          const sum = {};
          cols.forEach((c) => { sum[c.k] = rs.reduce((t, r) => add(t, r[c.k]), null); });
          return tcols.map((c, i) => {
            if (i === 0) return ['Tổng cộng', small('tỷ trọng')];
            const v = sum[c.k];
            if (c.k === 'chg' || c.k === 'yoy' || c.k === 'goal') return '';
            if (c.k === 'mix') return SD.compare.mixBar(mixOf((k) => sum[k]));
            return v ? tint(c.k, [cell(v, true), small(sum.all && sum.all.x ? U.pct0(v.x / sum.all.x) : '–')]) : '–';
          });
        };
        const dt = U.dataTable({
          rows: shown(), cols: tcols, sort: { k: 'key', dir: 'desc' }, pageSize: 200, maxH: '560px', footer: foot,
          rowClass: (r) => (selKeys.includes(r.key) ? 'sel' : ''),
          toolbar: flt.unit === 'year' ? null : V.select([['all', 'Tất cả các năm'], ...years.map((y) => [y, 'Năm ' + y])], flt.year,
            (v) => { flt.year = v; dt.setRows(shown()); updateCharts(); }, { title: 'Lọc bảng theo năm' }),
        });

        const csv = () => {
          const head = [unit.name, ...cols.flatMap((c) => [`${c.name} (${SD.vat.word()})`, `${c.name} (${SD.vat.alt()})`]), ...(step ? [chgName] : []), ...more.head, 'Ghi chú'];
          const body = shown().map((r) => [unit.label(r.key), ...cols.flatMap((c) => (r[c.k] ? [Math.round(r[c.k].x), Math.round(r[c.k].r)] : ['', ''])),
            ...(step ? [r.chg === null || r.chg === undefined ? '' : U.pctF(r.chg)] : []), ...more.csv(r), r.notes.join('; ')]);
          U.download('tong-hop-doanh-thu.csv', U.toCsv(head, body), 'text/csv;charset=utf-8');
        };

        /* --- biểu đồ tiến độ: SUNDAY + moments theo kỳ, số Tổng trên đỉnh cột; theo năm chọn ở bảng, nếu không thì đến kỳ đang chọn; tối đa 12 kỳ --- */
        /* màu theo theme: SUNDAY tím thương hiệu, moments xanh ngọc như ở biểu đồ Cơ cấu và nút Nguồn */
        const series = cols.filter((c) => c.k === 'sd' || c.k === 'mo').map((c) => ({ k: c.k, name: c.name,
          color: c.k === 'sd' ? '#7a6cff' : MOM.color }));
        const progRows = () => shown().filter((r) => r.all && (flt.year !== 'all' || r.key <= flt.to)).slice(0, 12).reverse();
        let prog = progRows();
        const progData = () => ({ labels: prog.map((r) => unit.short(r.key)), datasets: series.map((c) => ({ label: c.name,
          data: prog.map((r) => (r[c.k] ? Math.round(r[c.k].x) : 0)), backgroundColor: prog.map((r) => c.color + (r.partial ? '80' : '')) })) });
        const progBox = !main && series.length ? U.chart({ // trang chính đang ẩn (12/2026), chỉ popup chi tiết còn vẽ
          type: 'bar',
          data: progData(),
          options: {
            interaction: { mode: 'index', intersect: false },
            plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: U.moneyTip.callbacks.label,
              footer: (items) => { const r = prog[items[0].dataIndex]; return r ? 'Tổng ' + U.vnd(r.all.x) + ` đ · ${SD.vat.alt()} ` + U.vnd(r.all.r) + ' đ' : ''; } } } },
            scales: { x: { stacked: true }, y: { stacked: true, grace: '10%', ticks: { callback: U.shortAxis } } },
          },
        }) : null;
        let histCard = null, histBox = null, histData = null, histHint = null;
        const setData = (box, data) => {
          const c = box && window.Chart && Chart.getChart(box.querySelector('canvas'));
          if (c) { c.data = data; c.update(); }
        };
        /* đổi năm ở bảng thì các biểu đồ đổi theo */
        function updateCharts() {
          prog = progRows();
          setData(progBox, progData());
          if (histCard) { setData(histBox, histData()); histCard.querySelector('.hint').textContent = histHint(); }
        }
        if (progBox) lay.chart(h('div', { style: { marginTop: '14px' } }, V.card('Tiến độ doanh thu theo ' + unit.low,
          SD.vat.Word() + ' · số trên cột là Tổng · cột nhạt là kỳ chưa đủ ngày · tối đa 12 ' + unit.low + ', theo năm chọn ở bảng hoặc đến kỳ đang chọn', progBox)));
        /* tỷ trọng từng chi nhánh của kỳ đang chọn; popup chi tiết không có */
        if (main && tot.all) lay.chart(h('div', { style: { marginTop: '14px' } }, SD.total.shareCard('Tỷ trọng doanh thu ' + selName,
          parts.map((c) => ({ name: c.name, value: (tot[c.k] || { x: 0 }).x, color: c.color })))));

        /* khoảng ngày: bảng và cơ cấu theo tháng không khớp kỳ đang chọn nên ẩn, giữ bản đồ nhiệt mọi tháng */
        if (R) return monthMap();
        lay.table(h('div', { style: { marginTop: '14px' } }, V.card('Doanh thu theo ' + unit.low, 'Tất cả các ' + unit.low + ' · dòng tô nền là kỳ đang chọn · bấm tiêu đề cột để sắp xếp', dt.el,
          h('button', { class: 'btn', onclick: csv }, U.ico('down'), ' CSV'))));
        dt.el.classList.add('tong');

        /* --- biểu đồ cột chồng: năm chọn ở bảng; nếu không thì đến kỳ đang chọn (tháng: từ đầu năm; quý: từ đầu năm trước; năm: tất cả) --- */
        const endYear = Number(monthsOf(flt.to)[0].slice(0, 4));
        const chartFrom = flt.unit === 'year' ? periods[0] : unit.key((endYear - (flt.unit === 'quarter' ? 1 : 0)) + '-01');
        const lo = flt.from < chartFrom ? flt.from : chartFrom;
        const histRows = () => all.filter((r) => (flt.year !== 'all' ? r.key.slice(0, 4) === flt.year : r.key >= lo && r.key <= flt.to)).reverse();
        /* bản đồ nhiệt tháng × năm: nằm dưới Cơ cấu theo nguồn; mọi năm, theo nguồn đang chọn (không theo ô Kỳ) */
        function monthMap() {
          const ms = main ? SD.total.monthSeries(S, flt) : null;
          if (ms && ms.months.length) lay.chart(h('div', { style: { marginTop: '14px' } }, V.monthHeat(ms.months, { H: V.trendHover(ms.months, { metric: 'r', noteOf: ms.noteOf, gross: true }), guide: ms.guide })));
        }
        if (!parts.length || !histRows().length) return monthMap();
        histData = () => {
          const rows = histRows();
          return { labels: rows.map((r) => unit.short(r.key)), datasets: parts.map((c) => ({ label: c.name, data: rows.map((r) => (r[c.k] ? Math.round(r[c.k].x) : 0)), backgroundColor: c.color })) };
        };
        histHint = () => { const rows = histRows(); return SD.vat.Word() + ' · ' + span(rows[0].key, rows[rows.length - 1].key); };
        histBox = U.chart({
          type: 'bar',
          data: histData(),
          options: { plugins: { legend: { position: 'bottom' }, tooltip: U.moneyTip }, scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: U.shortAxis } } } },
        });
        histCard = V.card('Cơ cấu theo nguồn', histHint(), histBox);
        lay.chart(h('div', { style: { marginTop: '14px' } }, histCard));
        monthMap();
      }
    };

    draw();
    SD.total.loadGoals(S, () => { if (root.isConnected) draw(); }).catch((e) => U.toast('Chưa lấy được mục tiêu tháng: ' + e.message, 5000));
    if (!S.mom) {
      SD.loadMoments(S).then(() => { if (root.isConnected) draw(); })
        .catch((e) => { failed = D.getSettings().cloudKey ? e.message : 'chưa đăng nhập Drive'; if (root.isConnected) draw(); });
    }
    return root;
  };
})();
