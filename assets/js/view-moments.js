/* Dashboard moments (chuỗi 2, dữ liệu CukCuk): doanh thu theo tháng/ngày, so sánh cùng kỳ, lũy kế, thứ trong tuần, xu hướng 12 tháng, chi nhánh, mặt hàng. Dữ liệu từ Apps Script (moments-sales.json). */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;
  const D = SD.data;

  let selM = null, selD = null;
  /* tab Theo kỳ: xem theo tháng (selM) hoặc theo khoảng ngày (moments/range.js) */
  const span = { on: false, from: null, to: null, cmp: 'prev' };

  /* một ngày: gộp mọi chi nhánh. r = số đang chọn xem, x = số còn lại (common/vat.js). Gồm VAT = tổng thanh toán CukCuk, chưa VAT = tiền hàng trừ giảm giá */
  const VAT = SD.vat;
  function dayOf(d) {
    let n = 0, amt = 0, disc = 0, tot = 0, q = 0;
    for (const b of Object.values(d.b || {})) {
      n += b.n; amt += b.amt; disc += b.disc; tot += b.tot || 0;
      for (const it of Object.values(b.it || {})) q += it[1];
    }
    const [r, x] = VAT.pick(amt - disc, tot), up = VAT.ratio(amt - disc, tot);
    return { n, r, x, q, disc: disc * up, a: amt * up };
  }
  const { hasItems } = V;
  const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const wdOf = (d) => WD[new Date(d + 'T12:00:00Z').getUTCDay()];
  const localToday = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
  const dom = (d) => Number(d.slice(8));

  function monthOf(j, m) {
    const days = Object.keys(j.days).filter((k) => k.slice(0, 7) === m).sort();
    const a = agg(j, days);
    const [y, mo] = m.split('-').map(Number);
    a.m = m; a.dim = new Date(y, mo, 0).getDate();
    return a;
  }
  /* gộp một danh sách ngày (một tháng, hoặc một ngày) */
  function agg(j, days) {
    const rows = days.map((k) => Object.assign({ d: k }, dayOf(j.days[k])));
    const sum = (f) => rows.reduce((a, r) => a + f(r), 0);
    const items = {};
    days.forEach((k) => {
      for (const b of Object.values(j.days[k].b || {})) {
        const up = VAT.ratio(b.amt - b.disc, b.tot || 0); // tiền món CukCuk gửi chưa VAT
        for (const [code, it] of Object.entries(b.it || {})) {
          const o = (items[code] = items[code] || { code, name: it[0], q: 0, amt: 0, promo: 0 });
          o.q += it[1]; o.amt += it[2] * up; o.promo += it[3] * up;
        }
      }
    });
    const r = sum((x) => x.r), n = sum((x) => x.n), a = sum((x) => x.a), disc = sum((x) => x.disc);
    const done = rows.filter((x) => x.d < localToday()), ended = done.length ? done : rows; // hôm nay chưa hết ngày: không tính bình quân, ngày cao, thấp
    const live = ended.filter((x) => x.n > 0);
    const hi = live.length ? live.reduce((p, c) => (c.r > p.r ? c : p)) : null;
    const lo = live.length ? live.reduce((p, c) => (c.r < p.r ? c : p)) : null;
    const itemRows = Object.values(items).map((o) => Object.assign({}, o, { r: o.amt - o.promo }));
    return { rows, days: rows.length, r, x: sum((x) => x.x), n, q: sum((x) => x.q), a, disc, perDay: ended.length ? ended.reduce((s, x) => s + x.r, 0) / ended.length : 0, bill: n ? r / n : 0, items: itemRows, hi, lo, cov: days.filter((k) => hasItems(j.days[k])).length };
  }

  /* theo chi nhánh: tên chi nhánh chưa có trong dữ liệu nên gọi theo thứ tự mã */
  function branchIds(j) { const s = new Set(); Object.values(j.days).forEach((d) => Object.keys(d.b || {}).forEach((id) => s.add(id))); return [...s].sort(); }
  function branchesOf(j, days, ids) {
    const m = {};
    days.forEach((k) => {
      for (const [id, b] of Object.entries(j.days[k].b || {})) {
        const o = (m[id] = m[id] || { id, name: 'Chi nhánh ' + (ids.indexOf(id) + 1), n: 0, r: 0, x: 0, disc: 0 });
        o.n += b.n; o.r += b.tot || 0; o.x += b.amt - b.disc; o.disc += b.disc;
      }
    });
    const rows = Object.values(m).filter((o) => o.n).map((o) => { const [r, x] = VAT.pick(o.x, o.r); return Object.assign(o, { r, x, disc: o.disc * VAT.ratio(o.x, o.r) }); });
    return rows.sort((a, b) => b.r - a.r);
  }

  /* lũy kế doanh thu theo ngày trong tháng (null sau ngày cuối có dữ liệu) */
  /* vị trí ngày d trong kỳ bắt đầu từ start, tính từ 1: theo tháng thì đúng là ngày trong tháng */
  const pos = (d, start) => SD.totalRange.count(start, d);
  function cumSeries(rows, dim, start) {
    const by = {}; rows.forEach((x) => { by[pos(x.d, start)] = x.r; });
    const upto = rows.length ? pos(rows[rows.length - 1].d, start) : 0;
    const out = []; let s = 0;
    for (let d = 1; d <= dim; d++) { s += by[d] || 0; out.push(d <= upto ? s : null); }
    return out;
  }
  /* doanh thu bình quân theo thứ trong tuần, T2 → CN */
  function weekdayAvg(rows) {
    const acc = [0, 1, 2, 3, 4, 5, 6].map(() => ({ s: 0, c: 0 }));
    rows.filter((x) => x.n > 0).forEach((x) => { const w = new Date(x.d + 'T12:00:00Z').getUTCDay(); acc[w].s += x.r; acc[w].c++; });
    return [1, 2, 3, 4, 5, 6, 0].map((w) => ({ label: WD[w], avg: acc[w].c ? acc[w].s / acc[w].c : 0, c: acc[w].c }));
  }

  /* mã đăng nhập không còn hiệu lực: xóa mã cũ và hiện ô nhập mã 6 số ngay trong trang (dùng lại màn đăng nhập chung) */
  function askLogin(S, root) {
    const n = Object.assign(D.getSettings(), { cloudKey: '', cloudRole: null });
    D.setSettings(n); S.settings = n; S.role = null;
    S.gateMsg = 'Phiên đăng nhập không còn hiệu lực. Hãy đăng nhập lại.';
    S.mom = null;
    root.replaceChildren(SD.views.gate(S));
  }

  /* một lần tải duy nhất cho mọi lần vẽ lại trang; quá 40 giây thì báo lỗi thay vì chờ mãi */
  let inflight = null;
  function load(S) {
    if (inflight) return inflight;
    const s = D.getSettings();
    const t0 = Date.now();
    const call = D.cloudCall(s.cloudUrl, s.cloudKey, 'get', { what: 'moments' });
    const limit = new Promise((_, rej) => setTimeout(() => rej(new Error('quá 40 giây không có phản hồi từ Apps Script')), 40000));
    inflight = Promise.race([call, limit]).then((r) => {
      S.mom = r.data && r.data.days ? r.data : { days: {}, updatedAt: null };
      S.mom.readAt = Date.now(); // moments/auto.js đọc lại sau 5 phút
      console.info('moments: tải xong sau', Date.now() - t0, 'ms,', Object.keys(S.mom.days).length, 'ngày');
    }).finally(() => { inflight = null; });
    return inflight;
  }

  SD.loadMoments = load; // trang Tổng quan chung và các mục con moments dùng chung
  SD.momentsLogin = askLogin;

  /* các khối dùng chung cho tháng và ngày */
  const pointer = (e, els) => { const t = e.native && e.native.target; if (t) t.style.cursor = els.length ? 'pointer' : 'default'; };
  /* doanh thu theo giờ: mỗi ngày có thể kèm h = { '08': [số hóa đơn, tổng gồm VAT] }. Ngày kéo từ trước khi có tính năng này không có giờ. */
  function hourCard(j, days, avg, sub) {
    const acc = {}; let have = 0;
    days.forEach((k) => {
      const hh = j.days[k] && j.days[k].h;
      if (!hh) return;
      have++;
      const t = dayOf(j.days[k]), gross = VAT.on() ? t.r : t.x, f = gross ? t.r / gross : 1; // giờ gửi theo số gồm VAT
      for (const [x, v] of Object.entries(hh)) { const o = (acc[x] = acc[x] || { n: 0, r: 0 }); o.n += v[0]; o.r += v[1] * f; }
    });
    const keys = Object.keys(acc).sort();
    if (!keys.length) return null;
    const div = avg ? have : 1;
    const lo = Math.min(Number(keys[0]), 7), hi = Math.max(Number(keys[keys.length - 1]), 22);
    const hrs = []; for (let x = lo; x <= hi; x++) hrs.push(String(x).padStart(2, '0'));
    const peak = hrs.reduce((p, c) => ((acc[c] ? acc[c].r : 0) > (acc[p] ? acc[p].r : 0) ? c : p), hrs[0]);
    return V.card('Doanh thu theo giờ', (sub || '') + (avg ? ` Bình quân mỗi ngày (${have} ngày có giờ).` : '') + ` Giờ cao nhất: ${peak}h.`, U.chart({
      type: 'bar',
      data: { labels: hrs.map((x) => x + 'h'), datasets: [
        { type: 'bar', label: `Doanh thu (${VAT.word()})`, data: hrs.map((x) => (acc[x] ? acc[x].r / div : 0)), backgroundColor: hrs.map((x) => (x === peak ? '#1f8f98' : '#a9e0e4')), borderRadius: 4, order: 2, yAxisID: 'y' },
        { type: 'line', label: 'Hóa đơn', data: hrs.map((x) => (acc[x] ? acc[x].n / div : 0)), borderColor: '#e08a3c', backgroundColor: '#e08a3c', pointRadius: 2, tension: 0.2, order: 1, yAxisID: 'y2' },
      ] },
      options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => c.dataset.yAxisID === 'y2' ? ` Hóa đơn: ${(Math.round(c.parsed.y * 10) / 10).toLocaleString('vi-VN')}` : ` Doanh thu: ${U.vnd(c.parsed.y)} đ` } } }, scales: { y: { ticks: { callback: U.shortAxis } }, y2: { position: 'right', grid: { drawOnChartArea: false }, beginAtZero: true } } },
    }, 'sm'));
  }
  const grid2 = (...c) => h('div', { class: 'grid g2', style: { marginTop: '14px' } }, c.filter(Boolean));
  const gap = { marginTop: '14px' };

  function topItemsChart(items, title) {
    const top = items.slice().sort((a, b) => b.r - a.r).slice(0, 10);
    if (!top.length) return null;
    const all = items.reduce((a, o) => a + o.r, 0) || 1;
    const share = top.reduce((a, o) => a + o.r, 0) / all;
    return V.card('Top 10 mặt hàng', `${title}. 10 món đầu chiếm ${U.pct0(share, 0)} doanh thu món (${VAT.word()}).`, U.chart({
      type: 'bar',
      data: { labels: top.map((o) => (o.name.length > 30 ? o.name.slice(0, 29) + '…' : o.name)), datasets: [{ data: top.map((o) => o.r), backgroundColor: '#3fc1c9', borderRadius: 4 }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + U.vnd(c.parsed.x) + ' đ' } } }, scales: { x: { ticks: { callback: U.shortAxis } } } },
    }, 'sm'));
  }
  function itemTable(items, csv, pageSize, sub, more) {
    const tot = items.reduce((a, o) => a + o.r, 0) || 1;
    return V.card('Chi tiết mặt hàng', sub, U.dataTable({
      rows: items, sort: { k: 'r', dir: 'desc' }, pageSize, csv, search: (o) => o.code + ' ' + o.name,
      cols: [
        { k: 'code', label: 'Mã', get: (o) => (o.code === 'undefined' ? '' : o.code) }, // món CukCuk không có mã
        { k: 'name', label: 'Tên món', get: (o) => o.name, cls: 'wrap' },
        { k: 'q', label: 'SL', num: true, get: (o) => o.q, fmt: U.int },
        { k: 'r', label: `Doanh thu (${VAT.word()})`, num: true, get: (o) => o.r, fmt: (v) => U.vnd(v) },
        { k: 'sh', label: '% Tổng', num: true, get: (o) => o.r / tot, fmt: (v) => U.pct0(v, 1) },
        ...(more || []),
      ],
      footer: (rs) => ['Tổng', '', U.int(rs.reduce((a, o) => a + o.q, 0)), U.vnd(rs.reduce((a, o) => a + o.r, 0)), ''],
    }).el);
  }
  function branchCards(br) {
    if (br.length < 2) return [];
    const tot = br.reduce((a, o) => a + o.r, 0) || 1;
    return [
      V.card('Doanh thu theo chi nhánh', 'Tỷ trọng doanh thu ' + VAT.word(), U.chart({ type: 'doughnut', data: { labels: br.map((o) => o.name), datasets: [{ data: br.map((o) => o.r), backgroundColor: U.PAL }] }, options: { plugins: { legend: { position: 'right' } } } }, 'sm')),
      V.card('So sánh chi nhánh', 'Tên chi nhánh gọi theo thứ tự mã vì dữ liệu chưa có tên', U.dataTable({
        rows: br, sort: { k: 'r', dir: 'desc' }, pageSize: 10,
        cols: [
          { k: 'name', label: 'Chi nhánh', get: (o) => o.name },
          { k: 'r', label: VAT.Word(), num: true, get: (o) => o.r, fmt: (v) => U.vnd(v) },
          { k: 'sh', label: '% Tổng', num: true, get: (o) => o.r / tot, fmt: (v) => U.pct0(v, 1) },
          { k: 'n', label: 'Hóa đơn', num: true, get: (o) => o.n, fmt: U.int },
          { k: 'b', label: 'TB/hóa đơn', num: true, get: (o) => (o.n ? o.r / o.n : 0), fmt: (v) => U.vnd(v) },
        ],
        footer: (rs) => ['Tổng', U.vnd(rs.reduce((a, o) => a + o.r, 0)), '', U.int(rs.reduce((a, o) => a + o.n, 0)), ''],
      }).el),
    ];
  }

  /* mode: 'month' (tab Theo kỳ) hoặc 'day' (tab Theo ngày) */
  const page = (mode) => (S) => {
    const root = h('div');
    const openDayTab = (d) => { SD.drill.closeAll(); S.showTab('moments', 'day', d); window.scrollTo(0, 0); };
    /* thẻ số bấm được: key là số đo trong moments/drill.js */
    const card = (ctx, o, key, reports) => SD.drill.kpi(o, () => Object.assign(SD.momDrill.build(ctx, key), { reports }));
    const pick = (d) => { selD = d; S.dayPick.moments = d; };
    let lay = null; // khung trang, dựng lại mỗi lần vẽ
    const draw = () => {
      U.destroyCharts();
      root.replaceChildren();
      lay = V.page(root);
      const j = S.mom;
      const months = [...new Set(Object.keys(j.days).map((k) => k.slice(0, 7)))].sort();
      if (!months.length) {
        lay.alert(V.banner('info', 'Chưa có dữ liệu moments. Chạy hàm syncCukcuk trong Apps Script để kéo dữ liệu CukCuk về Drive.'));
        return;
      }
      if (!selM || !months.includes(selM)) selM = months[months.length - 1];
      const dayKeys = Object.keys(j.days).sort();
      const picked = !!j.days[S.dayPick.moments];
      selD = picked ? S.dayPick.moments : SD.dayStats.current(dayKeys.map((d) => ({ d })), localToday(), (x) => dayOf(j.days[x.d]).n > 0);

      const R = mode === 'month' && span.on ? SD.momRange.of(j, span) : null;
      const pickKind = (v) => { span.on = v === 'range'; if (span.on) Object.assign(span, SD.momRange.start(selM)); draw(); };
      const dayBox = (key) => V.dateInput(span[key], (v) => { span[key] = v; if (span.from > span.to) span[key === 'from' ? 'to' : 'from'] = v; draw(); }, R.limits);
      const tools = [
        V.fields(
          mode === 'month' ? V.field('Kỳ', V.select([['month', 'Theo tháng'], ['range', 'Khoảng ngày']], R ? 'range' : 'month', pickKind)) : null,
          mode === 'month' && !R ? V.field('Tháng', V.select(months.slice().reverse().map((m) => [m, U.monthVN(m)]), selM, (v) => { selM = v; draw(); })) : null,
          R ? V.field('Từ ngày', dayBox('from'), { tag: 'div' }) : null,
          R ? V.field('Đến ngày', dayBox('to'), { tag: 'div' }) : null,
          R ? V.field('So với', V.select(V.CMP, span.cmp, (v) => { span.cmp = v; draw(); })) : null,
          h('button', { class: 'btn', onclick: async (e) => { e.target.disabled = true; try { await load(S); } catch (err) { if (/Sai mã/.test(err.message)) { askLogin(S, root); return; } U.toast('Không tải được: ' + err.message, 4000); } draw(); } }, U.ico('refresh'), ' Tải lại'),
          D.getSettings().cloudRole === 'view' ? null : h('button', { class: 'btn', title: 'Kéo hóa đơn hôm qua và hôm nay từ CukCuk về (khoảng 20 giây)', onclick: async (e) => {
            const b = e.currentTarget; b.disabled = true; b.lastChild.textContent = ' Đang cập nhật…';
            try {
              const s = D.getSettings();
              const r = await D.cloudCall(s.cloudUrl, s.cloudKey, 'sync', {});
              await load(S);
              U.toast((r.done || []).join(' · ') || 'Đã cập nhật', 5000);
            } catch (err) {
              if (/Sai mã/.test(err.message)) { askLogin(S, root); return; }
              U.toast('Không cập nhật được: ' + err.message, 6000);
            }
            draw();
          } }, U.ico('refresh'), ' Cập nhật ngay')),
        V.filterSum(h('span', { class: 'mute' }, `Nguồn CukCuk (moments). Doanh thu chính là số ${VAT.word()}, kèm số ${VAT.alt()}. Gồm VAT = tổng thanh toán (khớp CukCuk), chưa VAT = tiền hàng trừ giảm giá.` + (j.updatedAt ? ' Cập nhật ' + U.dtVN(j.updatedAt) + '.' : '')))];
      lay.filter(mode === 'day' ? V.dayCard({ dates: dayKeys, day: selD, onDay: (d) => { pick(d); draw(); } }, ...tools) : V.filterCard(...tools));

      if (mode === 'day') { drawDay(j, dayKeys); return; }
      drawMonth(j, months, R);
    };

    /* popup chi tiết một ngày (bấm dòng trong bảng "Doanh thu từng ngày") */
    function openDay(j, d) {
      const A = agg(j, [d]);
      const pd = C.addDays(d, -1), wk = C.addDays(d, -7);
      const P = j.days[pd] ? agg(j, [pd]) : null, W = j.days[wk] ? agg(j, [wk]) : null;
      const d1 = (a, b, k) => (b && b.n ? C.pct(a, b[k]) : undefined);
      const T = SD.momentsTrend(j, dayOf);
      const two = T.days(d, 14);
      const parts = [
        V.kpiGrid({ marginBottom: '14px' },
          V.kpi({ hero: true, title: 'Doanh thu ' + VAT.word(), value: U.short(A.r), sub: U.vnd(A.r) + ' đ', delta: d1(A.r, P, 'r'), cmpText: 'vs hôm trước', spark: T.spark(two, (x) => x.r, '#fff') }),
          V.kpi({ title: 'Doanh thu ' + VAT.alt(), value: U.short(A.x), delta: d1(A.x, P, 'x'), cmpText: 'vs hôm trước' }),
          V.kpi({ title: 'Cùng thứ tuần trước', value: W ? U.short(W.r) : '–', sub: W ? U.dateVN(wk) : 'Chưa có dữ liệu', delta: d1(A.r, W, 'r'), cmpText: 'ngày này so với đó' }),
          V.kpi({ title: 'Số hóa đơn', value: U.int(A.n), delta: d1(A.n, P, 'n'), cmpText: 'vs hôm trước', spark: T.spark(two, (x) => x.n) }),
          V.kpi({ title: 'Giá trị TB / hóa đơn', value: U.vnd(A.bill), unit: 'đ', delta: P && P.n ? C.pct(A.bill, P.bill) : undefined, cmpText: 'vs hôm trước', spark: T.spark(two, T.bill) }),
          V.kpi({ title: 'Số lượng bán', value: U.int(A.q), unit: 'món', delta: A.cov && P && P.cov ? C.pct(A.q, P.q) : undefined, cmpText: 'vs hôm trước', spark: T.spark(two, (x) => x.q) }),
          V.kpi({ title: 'Giảm giá / khuyến mại', value: U.short(A.disc), sub: A.a ? U.pct0(A.disc / A.a, 1) + ' tiền hàng' : '', delta: P && P.n ? C.pct(A.disc, P.disc) : undefined, cmpText: 'vs hôm trước', invert: true })),
      ];
      const hcP = hourCard(j, [d], false, '');
      if (hcP) parts.push(h('div', { style: gap }, hcP));
      const bc = branchCards(branchesOf(j, [d], branchIds(j)));
      if (bc.length) parts.push(h('div', { style: gap }, bc[1]));
      if (A.items.length) parts.push(h('div', { style: gap }, itemTable(A.items, 'moments-mat-hang-' + d, 10, 'Doanh thu món = thành tiền trừ khuyến mại. Δ so hôm trước.', T.itemCols(d, P && P.cov ? P.items : null))));
      else parts.push(V.banner('info', 'Ngày này mới có tổng doanh thu, chưa có chi tiết từng món.'));
      const body = h('div', null, ...parts);
      const m = U.modal(U.dateVN(d) + ' · bán như thế nào', body, { width: '1100px' });
      parts.push(h('div', { style: { marginTop: '14px', textAlign: 'right' } }, h('button', { class: 'btn pri', onclick: () => { m.close(); openDayTab(d); } }, 'Mở ở tab Theo ngày (có biểu đồ so sánh)')));
      body.append(parts[parts.length - 1]);
    }

    /* ---------- chế độ Theo kỳ: một tháng, hoặc khoảng ngày R ---------- */
    function drawMonth(j, months, R) {
      const A = R ? agg(j, R.days) : monthOf(j, selM);
      const pm = C.addMonths(selM, -1);
      /* khoảng ngày: kỳ so là danh sách ngày đã hết, cùng số ngày với phần đã hết của khoảng */
      const P = R ? (R.cmp ? agg(j, R.cmp.base) : null) : months.includes(pm) ? monthOf(j, pm) : null;
      const curName = R ? R.label : U.monthVN(selM);
      const prevName = !P ? '' : R ? R.cmp.baseLabel : U.monthVN(pm);
      const from = R ? R.from : selM + '-01', prevFrom = !P ? '' : R ? R.cmp.baseFrom : pm + '-01';
      const dim = R ? SD.totalRange.count(R.from, R.to) : A.dim;
      const fileKey = R ? R.from + '-den-' + R.to : selM; // tên file CSV
      const partial = !R && A.days < A.dim;
      const last = A.rows.length ? A.rows[A.rows.length - 1].d : null;
      const cmp = P ? 'vs ' + prevName : '';
      const ids = branchIds(j);

      if (R) R.notes.forEach((n) => lay.alert(V.banner(n[0], n[1])));
      if (!A.rows.length) { lay.alert(V.banner('warn', 'Khoảng này chưa có dữ liệu moments.')); return; }

      if (partial) lay.alert(V.banner('warn', h('b', null, `${U.monthVN(selM)} chưa đủ tháng: `), `có ${A.days}/${A.dim} ngày, mới đến ${last ? U.dateVN(last) : '–'}. Ô doanh thu so với cùng kỳ tháng trước (cùng số ngày); các chỉ số bình quân cũng so cùng số ngày.`));
      if (A.cov < A.days) lay.alert(V.banner('info', h('b', null, 'Chi tiết món: '), `chỉ có ${A.cov}/${A.days} ngày của ${R ? 'khoảng' : 'tháng'} này (ngày còn lại mới kéo tổng doanh thu). Top mặt hàng và bảng món chỉ tính trên các ngày có chi tiết.`));

      /* tháng chưa đủ: hai tháng cắt cùng số ngày, bỏ ngày chưa hết (common/same-days.js). Số trên thẻ vẫn là cả tháng, chỉ % và bảng so dùng phần đã cắt */
      const full = !partial;
      const cut = P && partial ? SD.sameDays.build({ sales: S.sales, mom: j, today: SD.tday.today() }, [selM], [pm], { mo: true }) : null;
      const stop = cut ? dom(cut.to) : last ? dom(last) : 0;
      const Ac = R && R.cmp ? agg(j, R.cmp.cur) : cut ? agg(j, A.rows.filter((x) => dom(x.d) <= stop).map((x) => x.d)) : A;
      /* tên hai phía của phép so */
      const cmpCur = cut ? cut.label : R && R.cmp ? R.cmp.label : curName, cmpBase = cut ? cut.baseLabel : prevName;
      const day1 = partial && !cut && SD.tday.today() === selM + '-01'; // mới có ngày đầu chưa hết: không so
      const Pc = !P || day1 ? null : full ? P : agg(j, P.rows.filter((x) => dom(x.d) <= stop).map((x) => x.d));
      const vs = (now, old) => (Pc ? C.pct(now, old) : undefined);
      const dR = vs(Ac.r, Pc && Pc.r), dX = vs(Ac.x, Pc && Pc.x), dN = vs(Ac.n, Pc && Pc.n);
      const cmpR = !P ? '' : R || cut ? `${cmpCur} so ${cmpBase}` : full ? cmp : `cùng kỳ ${prevName}`;
      /* dự báo chỉ tính trên các ngày đã hết */
      const over = A.rows.filter((x) => x.d < SD.tday.today());
      const pace = over.length ? over.reduce((a, x) => a + x.r, 0) / over.length : 0;
      const forecast = partial && over.length ? pace * A.dim : null;
      const T = SD.momentsTrend(j, dayOf);
      const own = A.rows.map((x) => x.d);
      const sp = (f, color) => T.spark(own, f, color);
      const cover = Pc && Ac.cov === Ac.days && Pc.cov === Pc.days;

      const seen = { j, dates: own, cmpDates: cut || (R && P) ? Ac.rows.map((x) => x.d) : null, base: Pc ? Pc.rows.map((x) => x.d) : null,
        baseName: cmpBase, curName: cmpCur, note: cut ? cut.note : R && P ? `So ${cmpCur} với ${cmpBase}.` : '', onDay: (d) => openDay(j, d) };
      const extreme = (title, x) => V.kpi({ title, value: x ? U.short(x.r) : '–', sub: x ? U.dateVN(x.d) : '', onClick: x ? () => openDay(j, x.d) : undefined });

      lay.kpi(V.kpiGrid({ marginBottom: '14px' },
        card(seen, { hero: true, title: `Doanh thu (${VAT.word()})`, value: U.short(A.r), sub: U.vnd(A.r) + ' đ', delta: dR, cmpText: dR !== undefined ? cmpR : '' }, 'r', reports),
        card(seen, { title: 'Doanh thu ' + VAT.alt(), value: U.short(A.x), sub: U.vnd(A.x) + ' đ', delta: dX, cmpText: dX !== undefined ? cmpR : '' }, 'x', reports),
        forecast !== null
          ? SD.drill.kpi({ title: 'Dự báo cả tháng', value: U.short(forecast), sub: `bình quân ${U.short(pace)}/ngày × ${A.dim} ngày`, delta: P ? C.pct(forecast, P.r) : undefined, cmpText: cmp }, () => Object.assign(SD.momDrill.forecast(pace, over.length, A.dim), { reports }))
          : null,
        card(seen, { title: 'Doanh thu bình quân / ngày', value: U.short(A.perDay), sub: `${A.days} ngày có dữ liệu`, delta: vs(Ac.perDay, Pc && Pc.perDay), cmpText: cmpR }, 'perDay', reports),
        card(seen, { title: 'Số hóa đơn', value: U.int(A.n), sub: `${U.int(A.days ? A.n / A.days : 0)} hóa đơn/ngày`, delta: dN, cmpText: dN !== undefined ? cmpR : '', spark: sp((x) => x.n) }, 'n', reports),
        card(seen, { title: 'Giá trị bình quân / hóa đơn', value: U.vnd(A.bill), unit: 'đ', delta: vs(Ac.bill, Pc && Pc.bill), cmpText: cmpR, spark: sp(T.bill) }, 'bill', reports),
        card(cover ? seen : Object.assign({}, seen, { base: null }), { title: 'Số lượng bán', value: U.int(A.q), unit: 'món', sub: A.cov < A.days ? 'chỉ tính ngày có chi tiết' : '', delta: cover ? C.pct(Ac.q, Pc.q) : undefined, cmpText: cmpR, spark: sp((x) => x.q) }, 'q', reports),
        card(seen, { title: 'Giảm giá / khuyến mại', value: U.short(A.disc), sub: A.a ? U.pct0(A.disc / A.a, 1) + ' tiền hàng' : '', delta: vs(Ac.disc, Pc && Pc.disc), cmpText: cmpR, invert: true }, 'disc', reports),
        extreme('Ngày cao nhất', A.hi),
        extreme('Ngày thấp nhất', A.lo),
        card(cover ? seen : Object.assign({}, seen, { base: null }), { title: 'Mặt hàng có bán', value: U.int(A.items.length), delta: cover ? C.pct(Ac.items.length, Pc.items.length) : undefined, cmpText: cmpR }, 'items', reports)));
      if (!R && selM === SD.target.latest(S, 'mo')) lay.kpi(SD.target.card(S, ['mo'])); // mục tiêu chỉ hiện ở tháng mới nhất

      reports(lay);

      /* biểu đồ và bảng của tháng; popup chi tiết gọi lại đúng hàm này */
      function reports(lay) {
        /* hàng 1: theo ngày + lũy kế */
        const labels = A.rows.map((x) => (R ? U.dateS(x.d) : dom(x.d)));
        const ds = [{ type: 'bar', label: curName, data: A.rows.map((x) => x.r), backgroundColor: '#3fc1c9', borderRadius: 4, order: 2 }];
        if (P) {
          const byDay = {}; P.rows.forEach((x) => { byDay[pos(x.d, prevFrom)] = x.r; });
          ds.push({ type: 'line', label: prevName, data: A.rows.map((x) => { const v = byDay[pos(x.d, from)]; return v === undefined ? null : v; }), borderColor: '#a3a8c7', backgroundColor: '#a3a8c7', pointRadius: 2, tension: 0.2, order: 1 });
        }
        const cumLabels = Array.from({ length: dim }, (_, i) => i + 1);
        const cds = [{ label: curName, data: cumSeries(A.rows, dim, from), borderColor: '#1f8f98', backgroundColor: 'rgba(63,193,201,.18)', fill: true, pointRadius: 0, tension: 0.15 }];
        if (P) cds.push({ label: prevName, data: cumSeries(P.rows, dim, prevFrom), borderColor: '#a3a8c7', borderDash: [5, 4], pointRadius: 0, tension: 0.15 });
        lay.chart(grid2(
          V.card('Doanh thu theo ngày', (P ? (R ? 'Cột = khoảng đang chọn, đường = ngày cùng vị trí của kỳ so' : 'Cột = tháng đang chọn, đường = cùng ngày của tháng trước') : `Doanh thu từng ngày trong ${R ? 'khoảng' : 'tháng'}`) + '. Bấm vào cột để xem ngày đó bán thế nào', U.chart({
            type: 'bar', data: { labels, datasets: ds },
            options: { onHover: pointer, onClick: (e, els) => { const el = els.find((x) => x.datasetIndex === 0); if (el && A.rows[el.index]) openDayTab(A.rows[el.index].d); }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.vnd(c.parsed.y) + ' đ'}` } } }, scales: { x: { title: { display: false } }, y: { ticks: { callback: U.shortAxis } } } },
          }, 'sm')),
          V.card(R ? 'Lũy kế trong khoảng' : 'Lũy kế trong tháng', R ? 'Cộng dồn doanh thu từ ngày đầu khoảng; nét đứt = kỳ so' : 'Cộng dồn doanh thu từ đầu tháng; nét đứt = tháng trước', U.chart({
            type: 'line', data: { labels: cumLabels, datasets: cds },
            options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.vnd(c.parsed.y) + ' đ'}` } } }, scales: { y: { ticks: { callback: U.shortAxis } } } },
          }, 'sm'))));

        /* hàng 2: thứ trong tuần + xu hướng 12 tháng */
        const wd = weekdayAvg(A.rows);
        const peak = wd.reduce((p, c) => (c.avg > p.avg ? c : p), wd[0]);
        const shown = (m) => (R ? m >= R.from.slice(0, 7) && m <= R.to.slice(0, 7) : m === selM);
        const m12 = months.slice(-12).map((m) => (!R && m === selM ? A : monthOf(j, m)));
        lay.chart(grid2(
          V.card('Doanh thu theo thứ trong tuần', `Bình quân mỗi ngày bán trong ${curName}. Mạnh nhất: ${peak.avg ? peak.label : '–'}.`, U.chart({
            type: 'bar', data: { labels: wd.map((x) => x.label), datasets: [{ data: wd.map((x) => x.avg), backgroundColor: wd.map((x) => (x === peak && x.avg ? '#1f8f98' : '#a9e0e4')), borderRadius: 4 }] },
            options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${U.vnd(c.parsed.y) + ' đ'} (${wd[c.dataIndex].c} ngày)` } } }, scales: { y: { ticks: { callback: U.shortAxis } } } },
          }, 'sm')),
          V.card('Xu hướng theo tháng', `Cột = tổng doanh thu ${VAT.word()} (tháng chưa đủ sẽ thấp), đường = bình quân/ngày. Cột đậm = ${R ? 'tháng có ngày trong khoảng (cột vẫn là cả tháng)' : 'tháng đang chọn'}`, U.chart({
            type: 'bar',
            data: { labels: m12.map((a) => U.monthS ? U.monthS(a.m) : a.m), datasets: [
              { type: 'bar', label: 'Tổng doanh thu', data: m12.map((a) => a.r), backgroundColor: m12.map((a) => (shown(a.m) ? '#1f8f98' : '#a9e0e4')), borderRadius: 4, order: 2, yAxisID: 'y' },
              { type: 'line', label: 'Bình quân/ngày', data: m12.map((a) => a.perDay), borderColor: '#e08a3c', backgroundColor: '#e08a3c', pointRadius: 3, tension: 0.2, order: 1, yAxisID: 'y2' },
            ] },
            options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.vnd(c.parsed.y) + ' đ'}` } } }, scales: { y: { ticks: { callback: U.shortAxis } }, y2: { position: 'right', grid: { drawOnChartArea: false }, ticks: { callback: U.shortAxis } } } },
          }, 'sm'))));

        const hcM = hourCard(j, A.rows.map((x) => x.d), true, '');
        if (hcM) lay.chart(h('div', { style: gap }, hcM));

        /* hàng 3: chi nhánh (chỉ khi có từ 2 chi nhánh) */
        const bc = branchCards(branchesOf(j, A.rows.map((x) => x.d), ids));
        if (bc.length) lay.chart(grid2(...bc));

        /* hàng 4: top món + món tăng/giảm */
        const okCmp = P && A.days && P.days && A.cov >= A.days * 0.8 && P.cov >= P.days * 0.8;
        let movers = null;
        if (P) {
          if (okCmp) {
            /* tháng chưa đủ: món cũng so cùng số ngày */
            const now = cut || R ? Ac : A, old = cut ? Pc : P;
            const pm2 = {}; old.items.forEach((o) => { pm2[o.code] = o; });
            const all = now.items.map((o) => ({ code: o.code, name: o.name, r: o.r, p: pm2[o.code] ? pm2[o.code].r : 0 }));
            old.items.forEach((o) => { if (!now.items.some((x) => x.code === o.code)) all.push({ code: o.code, name: o.name, r: 0, p: o.r }); });
            all.forEach((o) => { o.dv = o.r - o.p; });
            const sorted = all.slice().sort((a, b) => b.dv - a.dv);
            const rows = sorted.slice(0, 6).filter((o) => o.dv > 0).concat(sorted.slice(-6).reverse().filter((o) => o.dv < 0));
            movers = V.card('Món tăng / giảm mạnh nhất', `${cmpCur} so với ${cmpBase}, theo doanh thu món (${VAT.word()})${partial && !cut ? '. Tháng này chưa đủ nên món giảm có thể chỉ do chưa hết tháng' : ''}`, U.dataTable({
              rows, pageSize: 12,
              cols: [
                { k: 'name', label: 'Tên món', get: (o) => o.name, cls: 'wrap' },
                { k: 'p', label: cmpBase, num: true, get: (o) => o.p, fmt: (v) => U.vnd(v) },
                { k: 'r', label: cmpCur, num: true, get: (o) => o.r, fmt: (v) => U.vnd(v) },
                { k: 'dv', label: 'Chênh lệch', num: true, get: (o) => o.dv, fmt: (v) => (v > 0 ? '+' : '') + U.vnd(v) },
              ],
            }).el);
          } else movers = V.card('Món tăng / giảm mạnh nhất', null, h('div', { class: 'mute', style: { padding: '8px 0' } }, 'Chưa đủ chi tiết món của cả hai kỳ để so sánh (nhiều ngày mới chỉ có tổng doanh thu).'));
        }
        lay.chart(grid2(topItemsChart(A.items, curName), movers));

        /* hàng 5: bảng */
        lay.table(grid2(
          itemTable(A.items, 'moments-mat-hang-' + fileKey, 15, 'Doanh thu món = thành tiền trừ khuyến mại. Bấm tiêu đề cột để sắp xếp, gõ để tìm.' + (cover ? ' Δ so ' + cmpR.replace('vs ', '') + '.' : ''), T.itemCols(last, cover ? Pc.items : null)),
          V.card('Doanh thu từng ngày', 'Mới nhất trên cùng. Bấm vào dòng để xem ngày đó bán thế nào', U.dataTable({
            rows: A.rows, sort: { k: 'd', dir: 'desc' }, pageSize: 15, csv: 'moments-theo-ngay-' + fileKey, onRow: (x) => openDay(j, x.d),
            cols: [
              { k: 'd', label: 'Ngày', get: (x) => x.d, fmt: (v) => U.dateVN(v) },
              { k: 'n', label: 'Hóa đơn', num: true, get: (x) => x.n, fmt: U.int },
              { k: 'r', label: VAT.Word(), num: true, get: (x) => x.r, fmt: (v) => U.vnd(v) },
              { k: 'x', label: VAT.Alt(), num: true, get: (x) => x.x, fmt: (v) => U.vnd(v) },
              { k: 'b', label: 'TB/hóa đơn', num: true, get: (x) => (x.n ? x.r / x.n : 0), fmt: (v) => U.vnd(v) },
              { k: 'q', label: 'SL món', num: true, get: (x) => x.q, fmt: U.int },
              ...T.dayCols(),
            ],
            footer: (rs) => ['Tổng', U.int(rs.reduce((a, x) => a + x.n, 0)), U.vnd(rs.reduce((a, x) => a + x.r, 0)), U.vnd(rs.reduce((a, x) => a + x.x, 0)), '', U.int(rs.reduce((a, x) => a + x.q, 0))],
          }).el)));
      }
    }

    /* ---------- chế độ Ngày: so với hôm trước, cùng thứ tuần trước, trung bình 4 tuần cùng thứ ---------- */
    function drawDay(j, dayKeys) {
      const A = agg(j, [selD]);
      const live = selD === localToday();
      const pd = C.addDays(selD, -1), wk = C.addDays(selD, -7);
      const P = j.days[pd] ? agg(j, [pd]) : null, W = j.days[wk] ? agg(j, [wk]) : null;
      const d1 = (a, b, k) => (b && b.n ? C.pct(a, b[k]) : undefined);
      const four = [7, 14, 21, 28].map((i) => C.addDays(selD, -i)).filter((d) => j.days[d] && dayOf(j.days[d]).n > 0).map((d) => dayOf(j.days[d]).r);
      const avg4 = four.length ? four.reduce((a, b) => a + b, 0) / four.length : null;
      const mkeys = dayKeys.filter((k) => k.slice(0, 7) === selD.slice(0, 7) && k <= selD);
      const mtd = mkeys.reduce((a, k) => a + dayOf(j.days[k]).r, 0);
      const ids = branchIds(j);
      const T = SD.momentsTrend(j, dayOf);
      const two = T.days(selD, 14);
      const sp = (f, color) => T.spark(two, f, color);
      const dayCmp = P && P.n ? 'vs hôm trước' : '';

      lay.alert(V.staleDay(selD, localToday(), !!S.dayPick.moments));
      if (selD === localToday()) lay.alert(V.banner('info', 'Hôm nay chưa kết thúc: số liệu mới đến lúc đồng bộ gần nhất, sẽ tăng thêm.'));
      if (!A.n) lay.alert(V.banner('warn', 'Ngày này chưa có hóa đơn (nghỉ bán hoặc chưa kéo dữ liệu).'));
      else if (!A.cov) lay.alert(V.banner('info', 'Ngày này mới có tổng doanh thu, chưa có chi tiết từng món.'));

      const seen = { j, dates: [selD], base: P && P.n ? [pd] : null, baseName: 'Hôm trước', partial: live };
      const items = (o, key) => card(A.cov && P && P.cov ? seen : Object.assign({}, seen, { base: null }), o, key, reports);
      const toDay = (d) => { SD.drill.closeAll(); pick(d); draw(); window.scrollTo(0, 0); };

      lay.kpi(V.kpiGrid({ marginBottom: '14px' },
        card(seen, { hero: true, title: `Doanh thu ${VAT.word()} ${U.dateVN(selD)}`, value: U.short(A.r), sub: U.vnd(A.r) + ' đ', delta: live ? undefined : d1(A.r, P, 'r'), cmpText: 'vs hôm trước' }, 'r', reports),
        card(seen, { title: 'Doanh thu ' + VAT.alt(), value: U.short(A.x), sub: U.vnd(A.x) + ' đ', delta: live ? undefined : d1(A.x, P, 'x'), cmpText: 'vs hôm trước' }, 'x', reports),
        V.kpi({ title: 'So với cùng thứ tuần trước', value: W ? U.short(W.r) : '–', sub: W ? `${U.dateVN(wk)}` : 'Chưa có dữ liệu', delta: live ? undefined : d1(A.r, W, 'r'), cmpText: 'ngày này so với đó', onClick: W ? () => openDay(j, wk) : undefined }),
        SD.drill.kpi({ title: `Bình quân ${wdOf(selD)} (${four.length} tuần trước)`, value: avg4 === null ? '–' : U.short(avg4), delta: live || !avg4 ? undefined : C.pct(A.r, avg4), cmpText: 'ngày này so với bình quân' },
          () => SD.momDrill.days(j, [28, 21, 14, 7].map((i) => C.addDays(selD, -i)).filter((d) => j.days[d] && dayOf(j.days[d]).n > 0), `Trung bình doanh thu các ${wdOf(selD)} có bán trong 4 tuần trước.`, (d) => openDay(j, d))),
        card(seen, { title: 'Số hóa đơn', value: U.int(A.n), delta: live ? undefined : d1(A.n, P, 'n'), cmpText: 'vs hôm trước', spark: sp((x) => x.n) }, 'n', reports),
        card(seen, { title: 'Giá trị bình quân / hóa đơn', value: U.vnd(A.bill), unit: 'đ', delta: live ? undefined : P && P.n ? C.pct(A.bill, P.bill) : undefined, cmpText: 'vs hôm trước', spark: sp(T.bill) }, 'bill', reports),
        items({ title: 'Số lượng bán', value: U.int(A.q), unit: 'món', delta: live ? undefined : A.cov && P && P.cov ? C.pct(A.q, P.q) : undefined, cmpText: 'vs hôm trước', spark: sp((x) => x.q) }, 'q'),
        card(seen, { title: 'Giảm giá / khuyến mại', value: U.short(A.disc), sub: A.a ? U.pct0(A.disc / A.a, 1) + ' tiền hàng' : '', delta: live ? undefined : P && P.n ? C.pct(A.disc, P.disc) : undefined, cmpText: dayCmp, invert: true }, 'disc', reports),
        SD.drill.kpi({ title: `Lũy kế ${U.monthVN(selD.slice(0, 7))}`, value: U.short(mtd), sub: `đến ${U.dateVN(selD)}, ${mkeys.length} ngày có dữ liệu` },
          () => SD.momDrill.days(j, mkeys, 'Cộng doanh thu từ đầu tháng đến ngày đang xem.', toDay)),
        items({ title: 'Mặt hàng có bán', value: U.int(A.items.length), delta: live ? undefined : A.cov && P && P.cov ? C.pct(A.items.length, P.items.length) : undefined, cmpText: dayCmp }, 'items')));

      reports(lay);

      function reports(lay) {
        const win = []; for (let i = 13; i >= 0; i--) win.push(C.addDays(selD, -i));
        const wk8 = []; for (let i = 7; i >= 0; i--) wk8.push(C.addDays(selD, -7 * i));
        const bar = (days, label) => U.chart({
          type: 'bar',
          data: { labels: days.map(label), datasets: [{ type: 'bar', label: 'Doanh thu', data: days.map((d) => (j.days[d] ? dayOf(j.days[d]).r : null)), backgroundColor: days.map((d) => (d === selD ? '#1f8f98' : '#a9e0e4')), borderRadius: 4 }] },
          options: { onHover: pointer, onClick: (e, els) => { if (els.length && j.days[days[els[0].index]]) { SD.drill.closeAll(); pick(days[els[0].index]); draw(); window.scrollTo(0, 0); } }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${U.vnd(c.parsed.y) + ' đ'}` } } }, scales: { y: { ticks: { callback: U.shortAxis } } } },
        }, 'sm');
        /* bán gì đứng đầu */
        if (A.items.length) lay.chart(grid2(topItemsChart(A.items, `${U.dateVN(selD)}`), itemTable(A.items, 'moments-mat-hang-' + selD, 10, 'Doanh thu món = thành tiền trừ khuyến mại. Δ so hôm trước.', T.itemCols(selD, P && P.cov ? P.items : null))));
        lay.chart(grid2(
          V.card('14 ngày gần nhất', 'Cột đậm = ngày đang xem. Bấm cột để chuyển ngày', bar(win, (d) => wdOf(d) + ' ' + dom(d))),
          V.card(`8 tuần cùng ${wdOf(selD)}`, 'Cùng thứ trong tuần, cột đậm = ngày đang xem', bar(wk8, U.dateS))));

        const hcD = hourCard(j, [selD], false, selD === localToday() ? 'Hôm nay: số mới đến lần cập nhật gần nhất.' : '');
        if (hcD) lay.chart(h('div', { style: gap }, hcD));
        const bc = branchCards(branchesOf(j, [selD], ids));
        if (bc.length) lay.chart(grid2(...bc));

        SD.momDayExtras(lay, S, selD, localToday(), toDay);
      }
    }

    if (S.mom) draw();
    else {
      root.append(V.banner('info', 'Đang tải dữ liệu moments…'));
      load(S).then(draw).catch((e) => {
        if (/Sai mã/.test(e.message)) { askLogin(S, root); return; }
        root.replaceChildren(V.banner('warn', 'Không tải được dữ liệu moments: ' + e.message + '. Hãy chắc chắn Apps Script đã triển khai phiên bản mới.')); });
    }
    return root;
  };
  SD.views.moments = page('month');
  SD.views['m-days'] = page('day');
})();
