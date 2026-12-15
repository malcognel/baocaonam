/* Trang Tổng quan moments (chuỗi 2, dữ liệu CukCuk): doanh thu theo ngày, so với tháng trước, mặt hàng bán chạy. Dữ liệu lấy từ Apps Script (moments-sales.json). */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;
  const D = SD.data;

  let selM = null, selD = null, mode = 'month';

  /* một ngày: gộp mọi chi nhánh. Doanh thu = Amount − giảm giá của hóa đơn (cách tính của báo cáo ngày). */
  function dayOf(d) {
    let n = 0, amt = 0, disc = 0, tot = 0, q = 0;
    for (const b of Object.values(d.b || {})) {
      n += b.n; amt += b.amt; disc += b.disc; tot += b.tot || 0;
      for (const it of Object.values(b.it || {})) q += it[1];
    }
    return { n, r: tot, x: amt - disc, q }; // r = doanh thu gồm VAT (khớp CukCuk), x = chưa VAT (tiền hàng trừ giảm giá)
  }
  const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const shift = (d, n) => new Date(new Date(d + 'T12:00:00Z').getTime() + n * 86400000).toISOString().slice(0, 10);
  const wdOf = (d) => WD[new Date(d + 'T12:00:00Z').getUTCDay()];
  const localToday = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };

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
        for (const [code, it] of Object.entries(b.it || {})) {
          const o = (items[code] = items[code] || { code, name: it[0], q: 0, amt: 0, promo: 0 });
          o.q += it[1]; o.amt += it[2]; o.promo += it[3];
        }
      }
    });
    const r = sum((x) => x.r), n = sum((x) => x.n);
    return { rows, days: rows.length, r, x: sum((x) => x.x), n, q: sum((x) => x.q), perDay: rows.length ? r / rows.length : 0, bill: n ? r / n : 0, items: Object.values(items) };
  }

  /* mã đăng nhập không còn hiệu lực: xóa mã cũ và hiện ô nhập mã 6 số ngay trong trang (dùng lại màn đăng nhập chung) */
  function askLogin(S, root) {
    const n = Object.assign(D.getSettings(), { cloudKey: '', cloudRole: null });
    D.setSettings(n); S.settings = n; S.role = null;
    S.gateMsg = 'Phiên đăng nhập không còn hiệu lực. Hãy nhập lại mã 6 số trong Google Authenticator.';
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
      console.info('moments: tải xong sau', Date.now() - t0, 'ms,', Object.keys(S.mom.days).length, 'ngày');
    }).finally(() => { inflight = null; });
    return inflight;
  }

  SD.views.moments = (S) => {
    const root = h('div');
    const draw = () => {
      U.destroyCharts();
      root.replaceChildren();
      const j = S.mom;
      const months = [...new Set(Object.keys(j.days).map((k) => k.slice(0, 7)))].sort();
      if (!months.length) {
        root.append(V.banner('info', 'Chưa có dữ liệu moments. Chạy hàm syncCukcuk trong Apps Script để kéo dữ liệu CukCuk về Drive.'));
        return;
      }
      if (!selM || !months.includes(selM)) selM = months[months.length - 1];
      const dayKeys = Object.keys(j.days).sort();
      if (!selD || !j.days[selD]) selD = dayKeys[dayKeys.length - 1];
      const A = monthOf(j, selM);
      const pm = C.addMonths(selM, -1);
      const P = months.includes(pm) ? monthOf(j, pm) : null;
      const partial = A.days < A.dim;
      const cmp = P ? 'vs ' + U.monthVN(pm) : '';
      const last = A.rows.length ? A.rows[A.rows.length - 1].d : null;

      root.append(h('div', { class: 'card sfbar' },
        h('div', { class: 'sfgrid' },
          h('label', { class: 'sf' }, h('span', { class: 'lbl' }, 'Xem theo'),
            h('select', { class: 'sel', onchange: (e) => { mode = e.target.value; draw(); } }, [['month', 'Tháng'], ['day', 'Ngày']].map(([v, l]) => h('option', { value: v, selected: mode === v }, l)))),
          mode === 'day'
            ? [
              h('label', { class: 'sf' }, h('span', { class: 'lbl' }, 'Ngày'),
                h('input', { class: 'sel', type: 'date', min: dayKeys[0], max: dayKeys[dayKeys.length - 1], value: selD, onchange: (e) => { if (e.target.value) { selD = e.target.value; draw(); } } })),
              h('div', { class: 'sf' }, h('span', { class: 'lbl' }, 'Chuyển ngày'),
                h('div', { class: 'dnav' },
                  h('button', { class: 'btn', title: 'Ngày trước', onclick: () => { const p = dayKeys.filter((k) => k < selD).pop(); if (p) { selD = p; draw(); } } }, '‹ Trước'),
                  h('button', { class: 'btn', title: 'Ngày sau', onclick: () => { const n = dayKeys.find((k) => k > selD); if (n) { selD = n; draw(); } } }, 'Sau ›')))]
            : h('label', { class: 'sf' }, h('span', { class: 'lbl' }, 'Tháng'),
              h('select', { class: 'sel', onchange: (e) => { selM = e.target.value; draw(); } }, months.slice().reverse().map((m) => h('option', { value: m, selected: m === selM }, U.monthVN(m))))),
          h('button', { class: 'btn', onclick: async (e) => { e.target.disabled = true; try { await load(S); } catch (err) { if (/Sai mã/.test(err.message)) { askLogin(S, root); return; } U.toast('Không tải được: ' + err.message, 4000); } draw(); } }, U.ico('refresh'), ' Tải lại'),
          h('button', { class: 'btn', title: 'Kéo hóa đơn hôm qua và hôm nay từ CukCuk về (khoảng 20 giây)', onclick: async (e) => {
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
        h('div', { class: 'sfsum' }, h('span', { class: 'mute' }, 'Nguồn CukCuk (moments). Doanh thu chính là số gồm VAT (khớp CukCuk); kèm số chưa VAT = tiền hàng trừ giảm giá.' + (j.updatedAt ? ' Cập nhật ' + new Date(j.updatedAt).toLocaleString('vi-VN') + '.' : '')))));

      if (mode === 'day') { drawDay(j, dayKeys); return; }

      if (partial) root.append(V.banner('warn', h('b', null, `${U.monthVN(selM)} chưa đủ tháng: `), `có ${A.days}/${A.dim} ngày, mới đến ${last ? U.dateVN(last) : '–'}. Tổng tháng thấp hơn thực tế; so sánh bằng chỉ số bình quân/ngày.`));

      const dTot = !partial && P ? C.pct(A.r, P.r) : undefined;
      root.append(h('div', { class: 'grid kpis', style: { marginBottom: '14px' } },
        V.kpi({ hero: true, title: 'Doanh thu (gồm VAT)', value: U.short(A.r), sub: U.vnd(A.r) + ' đ', delta: dTot, cmpText: dTot !== undefined ? cmp : '', spark: U.spark(A.rows.map((x) => x.r), { color: '#fff' }) }),
        V.kpi({ title: 'Doanh thu chưa VAT', value: U.short(A.x), sub: U.vnd(A.x) + ' đ', delta: !partial && P ? C.pct(A.x, P.x) : undefined, cmpText: !partial && P ? cmp : '' }),
        V.kpi({ title: 'Doanh thu bình quân / ngày', value: U.short(A.perDay), sub: `${A.days} ngày có dữ liệu`, delta: P ? C.pct(A.perDay, P.perDay) : undefined, cmpText: cmp }),
        V.kpi({ title: 'Số hóa đơn', value: U.int(A.n), sub: `${U.int(A.days ? A.n / A.days : 0)} hóa đơn/ngày`, delta: P && !partial ? C.pct(A.n, P.n) : undefined, cmpText: P && !partial ? cmp : '' }),
        V.kpi({ title: 'Giá trị bình quân / hóa đơn', value: U.vnd(A.bill), unit: 'đ', delta: P ? C.pct(A.bill, P.bill) : undefined, cmpText: cmp }),
        V.kpi({ title: 'Số lượng bán', value: U.int(A.q), unit: 'món', delta: P && !partial ? C.pct(A.q, P.q) : undefined, cmpText: P && !partial ? cmp : '' }),
        V.kpi({ title: 'Mặt hàng có bán', value: U.int(A.items.length) })));

      const labels = A.rows.map((x) => Number(x.d.slice(8)));
      const ds = [{ type: 'bar', label: U.monthVN(selM), data: A.rows.map((x) => x.r), backgroundColor: '#3fc1c9', borderRadius: 4, order: 2 }];
      if (P) {
        const byDay = {}; P.rows.forEach((x) => { byDay[Number(x.d.slice(8))] = x.r; });
        ds.push({ type: 'line', label: U.monthVN(pm), data: labels.map((d) => (byDay[d] === undefined ? null : byDay[d])), borderColor: '#a3a8c7', backgroundColor: '#a3a8c7', pointRadius: 2, tension: 0.2, order: 1 });
      }
      root.append(V.card('Doanh thu theo ngày', P ? 'Cột = tháng đang chọn, đường = cùng ngày của tháng trước' : 'Doanh thu từng ngày trong tháng', U.chart({
        type: 'bar', data: { labels, datasets: ds },
        options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.short(c.parsed.y)}` } } }, scales: { x: { title: { display: false } }, y: { ticks: { callback: U.shortAxis } } } },
      }, 'sm')));

      const itemRows = A.items.map((o) => Object.assign({}, o, { r: o.amt - o.promo }));
      const tot = itemRows.reduce((a, o) => a + o.r, 0) || 1;
      root.append(h('div', { class: 'grid g2', style: { marginTop: '14px' } },
        V.card('Mặt hàng bán chạy', `Doanh thu món = thành tiền trừ khuyến mại. Bấm tiêu đề cột để sắp xếp, gõ để tìm.`, U.dataTable({
          rows: itemRows, sort: { k: 'r', dir: 'desc' }, pageSize: 15, csv: 'moments-mat-hang-' + selM, search: (o) => o.code + ' ' + o.name,
          cols: [
            { k: 'code', label: 'Mã', get: (o) => o.code },
            { k: 'name', label: 'Tên món', get: (o) => o.name, cls: 'wrap' },
            { k: 'q', label: 'SL', num: true, get: (o) => o.q, fmt: U.int },
            { k: 'r', label: 'Doanh thu (chưa VAT)', num: true, get: (o) => o.r, fmt: U.short },
            { k: 'sh', label: '% tổng', num: true, get: (o) => o.r / tot, fmt: (v) => U.pct0(v, 1) },
          ],
          footer: (rs) => ['Tổng', '', U.int(rs.reduce((a, o) => a + o.q, 0)), U.short(rs.reduce((a, o) => a + o.r, 0)), ''],
        }).el),
        V.card('Doanh thu từng ngày', 'Mới nhất trên cùng', U.dataTable({
          rows: A.rows, sort: { k: 'd', dir: 'desc' }, pageSize: 15, csv: 'moments-theo-ngay-' + selM,
          cols: [
            { k: 'd', label: 'Ngày', get: (x) => x.d, fmt: (v) => U.dateVN(v) },
            { k: 'n', label: 'Hóa đơn', num: true, get: (x) => x.n, fmt: U.int },
            { k: 'r', label: 'Gồm VAT', num: true, get: (x) => x.r, fmt: U.short },
            { k: 'x', label: 'Chưa VAT', num: true, get: (x) => x.x, fmt: U.short },
            { k: 'b', label: 'TB/hóa đơn', num: true, get: (x) => (x.n ? x.r / x.n : 0), fmt: (v) => U.vnd(v) },
            { k: 'q', label: 'SL món', num: true, get: (x) => x.q, fmt: U.int },
          ],
          footer: (rs) => ['Tổng', U.int(rs.reduce((a, x) => a + x.n, 0)), U.short(rs.reduce((a, x) => a + x.r, 0)), U.short(rs.reduce((a, x) => a + x.x, 0)), '', U.int(rs.reduce((a, x) => a + x.q, 0))],
        }).el)));
    };
    /* chế độ xem một ngày: so với hôm trước và cùng thứ tuần trước */
    function drawDay(j, dayKeys) {
      const A = agg(j, [selD]);
      const pd = shift(selD, -1), wk = shift(selD, -7);
      const P = j.days[pd] ? agg(j, [pd]) : null, W = j.days[wk] ? agg(j, [wk]) : null;
      const d1 = (a, b, k) => (b && b.n ? C.pct(a, b[k]) : undefined);
      if (selD === localToday()) root.append(V.banner('info', 'Hôm nay chưa kết thúc: số liệu mới đến lúc đồng bộ gần nhất, sẽ tăng thêm.'));
      if (!A.n) root.append(V.banner('warn', 'Ngày này chưa có hóa đơn (nghỉ bán hoặc chưa kéo dữ liệu).'));
      root.append(h('div', { class: 'grid kpis', style: { marginBottom: '14px' } },
        V.kpi({ hero: true, title: `Doanh thu gồm VAT ${wdOf(selD)} ${U.dateVN(selD)}`, value: U.short(A.r), sub: U.vnd(A.r) + ' đ', delta: d1(A.r, P, 'r'), cmpText: 'vs hôm trước' }),
        V.kpi({ title: 'Doanh thu chưa VAT', value: U.short(A.x), sub: U.vnd(A.x) + ' đ', delta: d1(A.x, P, 'x'), cmpText: 'vs hôm trước' }),
        V.kpi({ title: 'So với cùng thứ tuần trước', value: W ? U.short(W.r) : '–', sub: W ? `${wdOf(wk)} ${U.dateVN(wk)}` : 'Chưa có dữ liệu', delta: d1(A.r, W, 'r'), cmpText: 'hôm nay so với đó' }),
        V.kpi({ title: 'Số hóa đơn', value: U.int(A.n), delta: d1(A.n, P, 'n'), cmpText: 'vs hôm trước' }),
        V.kpi({ title: 'Giá trị bình quân / hóa đơn', value: U.vnd(A.bill), unit: 'đ', delta: P && P.n ? C.pct(A.bill, P.bill) : undefined, cmpText: 'vs hôm trước' }),
        V.kpi({ title: 'Số lượng bán', value: U.int(A.q), unit: 'món', delta: d1(A.q, P, 'q'), cmpText: 'vs hôm trước' }),
        V.kpi({ title: 'Mặt hàng có bán', value: U.int(A.items.length) })));

      const win = []; for (let i = 13; i >= 0; i--) win.push(shift(selD, -i));
      root.append(V.card('14 ngày gần nhất', 'Cột đậm = ngày đang xem', U.chart({
        type: 'bar',
        data: { labels: win.map((d) => wdOf(d) + ' ' + Number(d.slice(8))), datasets: [{ type: 'bar', label: 'Doanh thu', data: win.map((d) => (j.days[d] ? dayOf(j.days[d]).r : null)), backgroundColor: win.map((d) => (d === selD ? '#1f8f98' : '#a9e0e4')), borderRadius: 4 }] },
        options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${U.short(c.parsed.y)}` } } }, scales: { y: { ticks: { callback: U.shortAxis } } } },
      }, 'sm')));

      const itemRows = A.items.map((o) => Object.assign({}, o, { r: o.amt - o.promo }));
      const tot = itemRows.reduce((a, o) => a + o.r, 0) || 1;
      root.append(h('div', { style: { marginTop: '14px' } }, V.card('Mặt hàng bán trong ngày', 'Doanh thu món = thành tiền trừ khuyến mại. Bấm tiêu đề cột để sắp xếp, gõ để tìm.', U.dataTable({
        rows: itemRows, sort: { k: 'r', dir: 'desc' }, pageSize: 20, csv: 'moments-mat-hang-' + selD, search: (o) => o.code + ' ' + o.name,
        cols: [
          { k: 'code', label: 'Mã', get: (o) => o.code },
          { k: 'name', label: 'Tên món', get: (o) => o.name, cls: 'wrap' },
          { k: 'q', label: 'SL', num: true, get: (o) => o.q, fmt: U.int },
          { k: 'r', label: 'Doanh thu (chưa VAT)', num: true, get: (o) => o.r, fmt: U.short },
          { k: 'sh', label: '% tổng', num: true, get: (o) => o.r / tot, fmt: (v) => U.pct0(v, 1) },
        ],
        footer: (rs) => ['Tổng', '', U.int(rs.reduce((a, o) => a + o.q, 0)), U.short(rs.reduce((a, o) => a + o.r, 0)), ''],
      }).el)));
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
})();
