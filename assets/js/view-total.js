/* Tổng hợp doanh thu SUNDAY (Online, 184 Trần Phú, Ký gửi) + moments theo tháng, quý hoặc năm.
   Mặc định tháng gần nhất. Chưa VAT là số chính, gồm VAT ghi kèm. Cột Tổng đứng đầu. */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;
  const D = SD.data;

  const VAT = 1.08;
  /* file doanh thu SUNDAY: từ tháng này là số chưa VAT, trước đó là số đã gồm VAT */
  const NET_FROM = '2026-01';
  const pair = (m, v) => (m >= NET_FROM ? { x: v, r: v * VAT } : { x: v / VAT, r: v });

  /* c = vị trí doanh thu trong F.c của model (off, ký gửi, online) */
  const CHAN = [
    { k: 'onl', name: 'Online', c: 5, color: '#ec5fb4' },
    { k: 'off', name: '184 Trần Phú', c: 1, color: '#6f7cff' },
    { k: 'kg', name: 'Ký gửi', c: 3, color: '#ffb26b' },
  ];
  const MOM = { k: 'mo', name: 'moments', color: '#3fc1c9' };
  const OTH = { k: 'oth', name: 'Khác', color: '#a78bfa' };
  const SOURCES = [...CHAN, MOM];
  const KEYS = ['all', 'onl', 'off', 'kg', 'oth', 'sd', 'mo'];

  /* đơn vị xem: len = số tháng trong một kỳ */
  const UNITS = {
    month: { name: 'Tháng', low: 'tháng', len: 1, key: (m) => m, start: (k) => k, label: (k) => U.monthVN(k), short: (k) => U.monthS(k) },
    quarter: { name: 'Quý', low: 'quý', len: 3, key: (m) => m.slice(0, 4) + '-Q' + Math.ceil(Number(m.slice(5)) / 3),
      start: (k) => k.slice(0, 4) + '-' + String(Number(k.slice(6)) * 3 - 2).padStart(2, '0'), label: (k) => k.slice(5) + '/' + k.slice(0, 4), short: (k) => k.slice(5) + '/' + k.slice(2, 4) },
    year: { name: 'Năm', low: 'năm', len: 12, key: (m) => m.slice(0, 4), start: (k) => k + '-01', label: (k) => 'Năm ' + k, short: (k) => k },
  };

  const flt = { unit: 'month', preset: 'last', from: null, to: null, cmp: 'prev', src: new Set(SOURCES.map((s) => s.k)), groups: null, year: 'all' };

  const add = (a, b) => (b ? { x: (a ? a.x : 0) + b.x, r: (a ? a.r : 0) + b.r } : a);
  const dimOf = (m) => new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate();

  /* một tháng theo bộ lọc: mỗi nguồn là {x: chưa VAT, r: gồm VAT} hoặc null nếu không có dữ liệu / bị lọc bỏ */
  function monthRow(S, m) {
    const row = { m, notes: [], partial: false, sdDays: 0, moDays: 0 };
    const info = S.M.info[m];
    const chans = CHAN.filter((c) => flt.src.has(c.k));
    if (info && chans.length) {
      let tot = 0, listed = 0;
      const ch = { 1: 0, 3: 0, 5: 0 };
      for (const F of S.M.byMonth[m]) {
        if (flt.groups && !flt.groups.has(F.group)) continue;
        tot += F.r;
        for (const c of CHAN) { ch[c.c] += F.c[c.c]; listed += F.c[c.c]; }
      }
      let sum = 0;
      chans.forEach((c) => { row[c.k] = pair(m, ch[c.c]); sum += ch[c.c]; });
      /* phần không thuộc 3 kênh chỉ cộng khi đang chọn đủ cả 3 */
      if (chans.length === CHAN.length && Math.abs(tot - listed) > 5) { row.oth = pair(m, tot - listed); sum += tot - listed; }
      row.sd = pair(m, sum);
      row.sdDays = info.days;
      if (info.partial) { row.partial = true; row.notes.push('SUNDAY đến ' + U.dateS(info.cover.to)); }
    }
    /* moments không có nhóm hàng chung với SUNDAY nên bị loại khi lọc nhóm */
    const days = S.mom && flt.src.has('mo') && !flt.groups ? Object.keys(S.mom.days).filter((k) => k.slice(0, 7) === m) : [];
    if (days.length) {
      const a = { x: 0, r: 0 };
      for (const k of days) for (const b of Object.values(S.mom.days[k].b || {})) { a.x += b.amt - b.disc; a.r += b.tot || 0; }
      row.mo = a;
      row.moDays = days.length;
      if (days.length < dimOf(m)) { row.partial = true; row.notes.push(`moments ${days.length}/${dimOf(m)} ngày`); }
    }
    row.all = add(add(null, row.sd), row.mo);
    return row;
  }

  function sumRows(rows) {
    const t = { partial: false, sdDays: 0, moDays: 0, sdMonths: 0, moMonths: 0, n: rows.length, notes: [] };
    rows.forEach((r) => {
      KEYS.forEach((k) => { if (r[k]) t[k] = add(t[k], r[k]); });
      t.partial = t.partial || r.partial;
      t.notes.push(...r.notes);
      t.sdDays += r.sdDays; t.moDays += r.moDays;
      if (r.sd) t.sdMonths++;
      if (r.mo) t.moMonths++;
    });
    return t;
  }
  /* bình quân/ngày của một nguồn: mỗi chuỗi chia cho số ngày dữ liệu của chính nó */
  function daily(t, k, f = 'x') {
    if (k === 'all') return (t.sd && t.sdDays ? t.sd[f] / t.sdDays : 0) + (t.mo && t.moDays ? t.mo[f] / t.moDays : 0);
    const d = k === 'mo' ? t.moDays : t.sdDays;
    return t[k] && d ? t[k][f] / d : 0;
  }
  /* so với kỳ so sánh. Kỳ chưa đủ ngày hoặc khác số tháng thì so bình quân/ngày. Hai kỳ phải đủ cùng nguồn. */
  function change(cur, prev, k, f = 'x') {
    if (!prev || !cur[k] || !prev[k]) return null;
    const need = k === 'all' ? ['sdMonths', 'moMonths'] : k === 'mo' ? ['moMonths'] : ['sdMonths'];
    if (need.some((f) => !!cur[f] !== !!prev[f] || (cur[f] && (cur[f] !== cur.n || prev[f] !== prev.n)))) return null;
    const perDay = cur.partial || prev.partial || cur.n !== prev.n;
    return C.pct(perDay ? daily(cur, k, f) : cur[k][f], perDay ? daily(prev, k, f) : prev[k][f]);
  }

  const cell = (v, strong) => (v
    ? [h(strong ? 'b' : 'div', { style: { display: 'block' } }, U.vnd(v.x)), h('small', { class: 'mute', style: { display: 'block' }, title: 'Gồm VAT' }, U.vnd(v.r))]
    : '–');

  SD.views.total = (S) => {
    const root = h('div');
    let failed = null;

    const draw = () => {
      U.destroyCharts();
      root.replaceChildren();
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

      const selKeys = periods.filter((k) => k >= flt.from && k <= flt.to);
      const shift = flt.cmp === 'prev' ? -selKeys.length * unit.len : flt.cmp === 'yoy' ? -12 : 0;
      const cmpKeys = shift ? selKeys.map((k) => unit.key(C.addMonths(unit.start(k), shift))) : [];
      const sel = selKeys.flatMap(monthsOf);
      const tot = sumRows(sel.map((m) => monthRow(S, m)));
      const prev = shift ? sumRows(cmpKeys.flatMap(monthsOf).map((m) => monthRow(S, m))) : null;
      const perDay = tot.partial || (prev ? prev.partial || tot.n !== prev.n : false);
      const cmpName = flt.cmp === 'yoy' ? 'cùng kỳ năm trước' : 'kỳ trước';
      const cmpText = (perDay ? 'BQ/ngày vs ' : 'vs ') + cmpName;
      const span = (a, b) => (a === b ? unit.label(a) : unit.label(a) + ' → ' + unit.label(b));

      /* --- cảnh báo --- */
      if (failed) root.append(V.banner('warn', 'Không tải được dữ liệu moments: ' + failed + '. Tổng bên dưới chỉ có SUNDAY.'));
      else if (!S.mom) root.append(V.banner('info', 'Đang tải dữ liệu moments… Tổng bên dưới tạm thời chỉ có SUNDAY.'));
      if (CHAN.some((c) => flt.src.has(c.k)) && sel.some((m) => !S.M.info[m])) root.append(V.banner('warn', 'SUNDAY chưa có dữ liệu: ' + sel.filter((m) => !S.M.info[m]).map(U.monthVN).join(', ') + '.'));
      if (flt.groups && flt.src.has('mo')) root.append(V.banner('info', 'Đang lọc nhóm hàng SUNDAY nên không tính moments.'));

      /* --- bộ lọc --- */
      const periodSel = (val, onPick) => h('select', { class: 'sel', onchange: (e) => { flt.preset = 'custom'; flt.year = 'all'; onPick(e.target.value); draw(); } },
        periods.slice().reverse().map((k) => h('option', { value: k, selected: k === val }, unit.label(k))));
      /* chọn nguồn: bấm một lần là xem riêng nguồn đó; null là vạch ngăn */
      const PICKS = [{ name: 'Tất cả', keys: SOURCES.map((x) => x.k) }, null,
        { name: 'SUNDAY', keys: CHAN.map((c) => c.k) }, ...CHAN.map((c) => ({ name: c.name, color: c.color, keys: [c.k] })), null,
        { name: MOM.name, color: MOM.color, keys: [MOM.k] }];
      const hasChan = () => CHAN.some((c) => flt.src.has(c.k));
      const chips = PICKS.map((p) => {
        if (!p) return h('span', { style: { width: '1px', alignSelf: 'stretch', background: 'var(--ink3)', opacity: '.35' } });
        const on = p.keys.length === flt.src.size && p.keys.every((k) => flt.src.has(k));
        return h('span', { class: 'chip ' + (on ? 'on' : ''), onclick: () => {
          flt.src = new Set(p.keys);
          if (!hasChan()) flt.groups = null; // moments không có nhóm hàng SUNDAY
          draw();
        } }, p.color ? h('i', { style: { background: p.color } }) : null, p.name);
      });
      const groups = S.M.groups;
      const gbtn = h('button', { class: 'btn', onclick: () => {
        U.multiPicker(gbtn, groups, flt.groups || groups, (s) => { flt.groups = s.size === groups.length || s.size === 0 ? null : s; draw(); });
      } }, 'Nhóm hàng: ' + (flt.groups ? flt.groups.size + ' chọn' : 'tất cả'));
      const dirty = flt.unit !== 'month' || flt.preset !== 'last' || flt.cmp !== 'prev' || flt.groups || flt.src.size !== SOURCES.length;

      root.append(h('div', { class: 'card sfbar' },
        h('div', { class: 'sfgrid' },
          h('label', { class: 'sf' }, h('span', { class: 'lbl' }, 'Xem theo'),
            h('select', { class: 'sel', onchange: (e) => { flt.unit = e.target.value; if (flt.preset === 'custom') flt.preset = 'last'; draw(); } },
              Object.entries(UNITS).map(([v, u]) => h('option', { value: v, selected: flt.unit === v }, u.name)))),
          h('label', { class: 'sf' }, h('span', { class: 'lbl' }, 'Kỳ'),
            h('select', { class: 'sel', onchange: (e) => { flt.preset = e.target.value; flt.year = 'all'; draw(); } },
              [['last', unit.name + ' mới nhất'], ['lastfull', unit.name + ' đủ gần nhất'], ['custom', 'Tùy chọn…']].map(([v, l]) => h('option', { value: v, selected: flt.preset === v }, l)))),
          h('label', { class: 'sf' }, h('span', { class: 'lbl' }, 'Từ ' + unit.low), periodSel(flt.from, (v) => { flt.from = v; if (flt.to < v) flt.to = v; })),
          h('label', { class: 'sf' }, h('span', { class: 'lbl' }, 'Đến ' + unit.low), periodSel(flt.to, (v) => { flt.to = v; if (flt.from > v) flt.from = v; })),
          h('label', { class: 'sf' }, h('span', { class: 'lbl' }, 'So với'),
            h('select', { class: 'sel', onchange: (e) => { flt.cmp = e.target.value; draw(); } },
              [['prev', 'Kỳ trước'], ['yoy', 'Cùng kỳ năm trước'], ['none', 'Không so sánh']].map(([v, l]) => h('option', { value: v, selected: flt.cmp === v }, l))))),
        h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginTop: '10px' } },
          h('span', { class: 'lbl' }, 'Nguồn'), chips, hasChan() ? gbtn : null,
          dirty ? h('button', { class: 'btn', onclick: () => { flt.unit = 'month'; flt.preset = 'last'; flt.cmp = 'prev'; flt.groups = null; SOURCES.forEach((s) => flt.src.add(s.k)); draw(); } }, U.ico('close'), ' Bỏ lọc') : null),
        h('div', { class: 'sfsum' }, h('span', { class: 'mute' }, 'Số chính chưa VAT, số nhỏ gồm VAT 8%. SUNDAY trước 01/2026: chưa VAT = số trong file chia 1,08 (ước tính).'))));

      /* --- chỉ số --- */
      /* hai hàng thẻ giống nhau: chưa VAT (f = 'x') ở trên, gồm VAT (f = 'r') ở dưới */
      const kpiRow = (f, vat) => {
        const kpi = (title, k, hero) => {
          const v = tot[k], d = change(tot, prev, k, f);
          return V.kpi({ hero, title: title + ' ' + vat, value: v ? U.short(v[f]) : '–', delta: d === null ? undefined : d, cmpText, sub: v ? undefined : 'không có dữ liệu' });
        };
        const dayNow = daily(tot, 'all', f);
        const dayCmp = prev && change(tot, prev, 'all', f) !== null ? C.pct(dayNow, daily(prev, 'all', f)) : null;
        return h('div', { class: 'grid kpis', style: { marginTop: '14px' } },
          kpi('Tổng', 'all', true), kpi('SUNDAY', 'sd'), kpi('moments', 'mo'),
          V.kpi({ title: 'Bình quân/ngày ' + vat, value: dayNow ? U.short(dayNow) : '–', delta: dayCmp === null ? undefined : dayCmp, cmpText: 'vs ' + cmpName }));
      };
      root.append(kpiRow('x', 'chưa VAT'), kpiRow('r', 'gồm VAT'));

      /* --- bảng: tất cả các kỳ, Tổng đứng đầu, sắp xếp theo cột, lọc theo năm --- */
      /* mỗi dòng so với kỳ liền trước hoặc cùng kỳ năm trước của chính nó */
      const step = flt.cmp === 'prev' ? -unit.len : flt.cmp === 'yoy' ? -12 : 0;
      const all = periods.slice().reverse().map((k) => {
        const r = periodRow(k);
        if (step) {
          const p = periodRow(unit.key(C.addMonths(unit.start(k), step)));
          r.chg = change(r, p, 'all');
          r.chgDaily = r.partial || p.partial || r.n !== p.n;
        }
        return r;
      });
      const cols = [{ k: 'all', name: 'Tổng', strong: true },
        ...CHAN.filter((c) => flt.src.has(c.k)),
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
      if (step) tcols.splice(2, 0, { k: 'chg', label: chgName, num: true, title: 'Tổng chưa VAT ' + chgName.toLowerCase(), get: (r) => r.chg,
        fmt: (d, r) => (d === null || d === undefined ? '–' : [U.delta(d), r.chgDaily ? small('BQ/ngày') : null]) });

      const foot = (rs) => {
        const sum = {};
        cols.forEach((c) => { sum[c.k] = rs.reduce((t, r) => add(t, r[c.k]), null); });
        return tcols.map((c, i) => {
          if (i === 0) return ['Tổng cộng', small('tỷ trọng')];
          const v = sum[c.k];
          if (c.k === 'chg') return '';
          return v ? tint(c.k, [cell(v, true), small(sum.all && sum.all.x ? U.pct0(v.x / sum.all.x) : '–')]) : '–';
        });
      };
      const dt = U.dataTable({
        rows: shown(), cols: tcols, sort: { k: 'key', dir: 'desc' }, pageSize: 200, maxH: '560px', footer: foot,
        rowClass: (r) => (selKeys.includes(r.key) ? 'sel' : ''),
        toolbar: flt.unit === 'year' ? null : h('select', { class: 'sel', title: 'Lọc bảng theo năm', onchange: (e) => { flt.year = e.target.value; dt.setRows(shown()); updateCharts(); } },
          [['all', 'Tất cả các năm'], ...years.map((y) => [y, 'Năm ' + y])].map(([v, l]) => h('option', { value: v, selected: flt.year === v }, l))),
      });

      const csv = () => {
        const head = [unit.name, ...cols.flatMap((c) => [c.name + ' (chưa VAT)', c.name + ' (gồm VAT)']), ...(step ? [chgName] : []), 'Ghi chú'];
        const body = shown().map((r) => [unit.label(r.key), ...cols.flatMap((c) => (r[c.k] ? [Math.round(r[c.k].x), Math.round(r[c.k].r)] : ['', ''])),
          ...(step ? [r.chg === null || r.chg === undefined ? '' : U.pctF(r.chg)] : []), r.notes.join('; ')]);
        U.download('tong-hop-doanh-thu.csv', U.toCsv(head, body), 'text/csv;charset=utf-8');
      };

      /* --- biểu đồ tiến độ: SUNDAY + moments theo kỳ, số Tổng trên đỉnh cột; theo năm chọn ở bảng, nếu không thì đến kỳ đang chọn; tối đa 12 kỳ --- */
      const dark = document.documentElement.dataset.theme === 'dark';
      const series = cols.filter((c) => c.k === 'sd' || c.k === 'mo').map((c) => ({ k: c.k, name: c.name,
        color: c.k === 'sd' ? (dark ? '#93b4ff' : '#1e3a8a') : (dark ? '#fdba74' : '#c2410c') }));
      const progRows = () => shown().filter((r) => r.all && (flt.year !== 'all' || r.key <= flt.to)).slice(0, 12).reverse();
      let prog = progRows();
      const progData = () => ({ labels: prog.map((r) => unit.short(r.key)), datasets: series.map((c) => ({ label: c.name,
        data: prog.map((r) => (r[c.k] ? Math.round(r[c.k].x) : 0)), backgroundColor: prog.map((r) => c.color + (r.partial ? '80' : '')) })) });
      const totalOnTop = { id: 'totalOnTop', afterDatasetsDraw(chart) {
        const bars = chart.getDatasetMeta(0).data;
        if (!bars.length || chart.chartArea.width / bars.length < 46) return; // cột quá hẹp thì xem số bằng cách chạm vào cột
        const ctx = chart.ctx;
        ctx.save();
        ctx.font = '700 11px ' + Chart.defaults.font.family;
        ctx.fillStyle = Chart.defaults.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        bars.forEach((bar, i) => {
          const sum = chart.data.datasets.reduce((t, d, j) => t + (chart.isDatasetVisible(j) ? d.data[i] : 0), 0);
          if (sum) ctx.fillText(U.short(sum), bar.x, chart.scales.y.getPixelForValue(sum) - 4);
        });
        ctx.restore();
      } };
      const progBox = series.length ? U.chart({
        type: 'bar',
        data: progData(),
        plugins: [totalOnTop],
        options: {
          interaction: { mode: 'index', intersect: false },
          plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: U.moneyTip.callbacks.label,
            footer: (items) => { const r = prog[items[0].dataIndex]; return r ? 'Tổng ' + U.vnd(r.all.x) + ' đ · gồm VAT ' + U.vnd(r.all.r) + ' đ' : ''; } } } },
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
      if (progBox) root.append(h('div', { style: { marginTop: '14px' } }, V.card('Tiến độ doanh thu theo ' + unit.low,
        'Chưa VAT · số trên cột là Tổng · cột nhạt là kỳ chưa đủ ngày · tối đa 12 ' + unit.low + ', theo năm chọn ở bảng hoặc đến kỳ đang chọn', progBox)));

      root.append(h('div', { style: { marginTop: '14px' } }, V.card('Doanh thu theo ' + unit.low, 'Tất cả các ' + unit.low + ' · dòng tô nền là kỳ đang chọn · bấm tiêu đề cột để sắp xếp', dt.el,
        h('button', { class: 'btn', onclick: csv }, U.ico('down'), ' CSV'))));
      dt.el.classList.add('tong');

      /* --- biểu đồ cột chồng: năm chọn ở bảng; nếu không thì đến kỳ đang chọn (tháng: từ đầu năm; quý: từ đầu năm trước; năm: tất cả) --- */
      const endYear = Number(monthsOf(flt.to)[0].slice(0, 4));
      const chartFrom = flt.unit === 'year' ? periods[0] : unit.key((endYear - (flt.unit === 'quarter' ? 1 : 0)) + '-01');
      const lo = flt.from < chartFrom ? flt.from : chartFrom;
      const histRows = () => all.filter((r) => (flt.year !== 'all' ? r.key.slice(0, 4) === flt.year : r.key >= lo && r.key <= flt.to)).reverse();
      const parts = cols.filter((c) => !c.strong);
      if (!parts.length || !histRows().length) return;
      histData = () => {
        const rows = histRows();
        return { labels: rows.map((r) => unit.short(r.key)), datasets: parts.map((c) => ({ label: c.name, data: rows.map((r) => (r[c.k] ? Math.round(r[c.k].x) : 0)), backgroundColor: c.color })) };
      };
      histHint = () => { const rows = histRows(); return 'Chưa VAT · ' + span(rows[0].key, rows[rows.length - 1].key); };
      histBox = U.chart({
        type: 'bar',
        data: histData(),
        options: { plugins: { legend: { position: 'bottom' }, tooltip: U.moneyTip }, scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: U.shortAxis } } } },
      });
      histCard = V.card('Cơ cấu theo nguồn', histHint(), histBox);
      root.append(h('div', { style: { marginTop: '14px' } }, histCard));
    };

    draw();
    if (!S.mom) {
      SD.loadMoments(S).then(() => { if (root.isConnected) draw(); })
        .catch((e) => { failed = D.getSettings().cloudKey ? e.message : 'chưa đăng nhập Drive'; if (root.isConnected) draw(); });
    }
    return root;
  };
})();
