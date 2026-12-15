/* Trang Báo cáo tồn kho: dashboard tổng quan tồn kho, có bộ lọc (kênh, nhóm, tình trạng, hạng ABC, đủ bán, giá trị, tìm kiếm). */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;

  const ST_COL = { out: '#f0527a', crit: '#f97316', warn: '#e6b800', part: '#7fb4e8', ok: '#22c55e', over: '#6366f1', slow: '#a3a8c7', low: '#cbd5e1' };
  const ST_ORDER = ['out', 'crit', 'warn', 'part', 'ok', 'over', 'slow', 'low'];
  const NEED = ['out', 'crit', 'warn', 'part'];
  const IDLE = ['over', 'slow'];
  const CH_TABS = [[7, 'Tất cả kênh'], [1, 'Offline'], [2, 'Ký gửi'], [4, 'Online']];
  const BUCKETS = [
    ['out', 'Hết hàng', '#f0527a'], ['d15', '< 15 ngày', '#f97316'], ['d30', '15–30 ngày', '#e6b800'], ['d60', '30–60 ngày', '#84cc16'],
    ['d90', '60–90 ngày', '#22c55e'], ['d180', '90–180 ngày', '#6366f1'], ['dmax', '> 180 ngày', '#8b5cf6'], ['nosale', 'Không bán', '#a3a8c7'],
  ];
  const gName = (p) => p.group || '(không nhóm)';
  const coverTxt = (v) => (v === null || v === undefined ? '' : v === Infinity ? '∞' : U.int(v));
  const stTag = (s) => h('span', { class: 'tg ' + C.STATUS[s].cls }, C.STATUS[s].label);
  const bucketOf = (p) => (p.stock <= 0 ? 'out' : !(p.v > 0) ? 'nosale' : p.cover < 15 ? 'd15' : p.cover < 30 ? 'd30' : p.cover < 60 ? 'd60' : p.cover < 90 ? 'd90' : p.cover < 180 ? 'd180' : 'dmax');
  const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);

  /* trạng thái bộ lọc (giữ khi đổi trang rồi quay lại) */
  const F0 = () => ({ ch: 7, groups: null, st: 'all', abc: 'all', cov: 'all', minVal: '', q: '' });
  let F = F0();

  SD.views.stockrep = (S) => {
    const root = h('div');
    if (!S.inv.rows.length) {
      root.append(V.banner('info', 'Chưa có dữ liệu tồn kho. Vào "Dữ liệu & Import" để tải file "Tổng hợp nhập xuất tồn kho".'));
      return root;
    }
    const st = S.settings;
    const hist = S.inv.history || [];
    let qTimer = null;

    let qSet = null;
    const match = (p) => {
      if (F.groups && !F.groups.has(gName(p))) return false;
      if (F.st === 'need' ? !NEED.includes(p.status) : F.st === 'idle' ? !IDLE.includes(p.status) : F.st !== 'all' && p.status !== F.st) return false;
      if (F.abc !== 'all' && p._class !== F.abc) return false;
      if (F.cov !== 'all' && bucketOf(p) !== F.cov) return false;
      if (F.minVal !== '' && p.value < Number(F.minVal) * 1e6) return false;
      if (qSet && !qSet.has(p.code)) return false;
      return true;
    };
    const isFiltered = () => F.ch !== 7 || F.groups || F.st !== 'all' || F.abc !== 'all' || F.cov !== 'all' || F.minVal !== '' || F.q;
    const setF = (o) => { Object.assign(F, o); draw(); };

    const draw = () => {
      const y = window.scrollY;
      const hadQ = document.activeElement && document.activeElement.id === 'sr-q';
      U.destroyCharts();
      root.replaceChildren();
      qSet = SD.search.codes(S, F.q);
      const R = S.getR(F.ch);
      const K = R.kpi;
      const all = R.list;
      const L = all.filter(match);
      const tot = sum(L, (p) => p.value) || 1;
      const groupsAll = [...new Set(all.map(gName))].sort((a, b) => a.localeCompare(b, 'vi'));

      /* ---- thanh bộ lọc ---- */
      const sel = (label, key, opts) => h('label', { class: 'sf' }, h('span', { class: 'lbl' }, label),
        h('select', { class: 'sel', onchange: (e) => setF({ [key]: e.target.value }) }, opts.map(([v, t]) => h('option', { value: v, selected: String(F[key]) === String(v) }, t))));
      const gbtn = h('button', { class: 'btn', onclick: () => {
        U.multiPicker(gbtn, groupsAll, F.groups || groupsAll, (s) => { F.groups = s.size === groupsAll.length || s.size === 0 ? null : s; clearTimeout(qTimer); qTimer = setTimeout(draw, 250); });
      } }, F.groups ? `${F.groups.size} nhóm` : 'Tất cả nhóm');
      const q = h('input', { class: 'inp', id: 'sr-q', placeholder: 'Từ khóa: áo thun, mã, nhóm…', value: F.q, oninput: (e) => { F.q = e.target.value.trim(); clearTimeout(qTimer); qTimer = setTimeout(draw, 300); } });
      const mv = h('input', { class: 'inp', type: 'number', min: '0', step: '1', placeholder: '0', value: F.minVal, style: { width: '96px' }, onchange: (e) => setF({ minVal: e.target.value.trim() }) });
      root.append(h('div', { class: 'card sfbar' },
        h('div', { class: 'tabs', style: { marginBottom: '10px' } }, CH_TABS.map(([cm, label]) => h('button', { class: 'tab' + (F.ch === cm ? ' on' : ''), onclick: () => setF({ ch: cm }) }, cm === 7 ? null : h('i', { style: { background: V.CH_COL[Math.log2(cm)] } }), label))),
        h('div', { class: 'sfgrid' },
          h('label', { class: 'sf' }, h('span', { class: 'lbl' }, 'Nhóm hàng'), gbtn),
          sel('Tình trạng', 'st', [['all', 'Tất cả'], ['need', 'Cần nhập (4 mức)'], ['out', 'Hết hàng'], ['crit', 'Nhập gấp'], ['warn', 'Sắp cần nhập'], ['part', 'Thiếu vài màu/size'], ['ok', 'Đủ hàng'], ['idle', 'Tồn dư + không bán'], ['over', 'Tồn dư'], ['slow', 'Không bán'], ['low', 'Bán ít']]),
          sel('Hạng ABC', 'abc', [['all', 'Tất cả'], ['A', 'A · bán chạy'], ['B', 'B · trung bình'], ['C', 'C · đuôi dài']]),
          sel('Đủ bán', 'cov', [['all', 'Tất cả']].concat(BUCKETS.map(([k, t]) => [k, t]))),
          h('label', { class: 'sf' }, h('span', { class: 'lbl' }, 'Giá trị tồn ≥ (triệu đ)'), mv),
          h('label', { class: 'sf sfq' }, h('span', { class: 'lbl' }, 'Tìm kiếm'), q)),
        h('div', { class: 'sfsum' },
          h('span', null, h('b', null, U.int(L.length)), ` / ${U.int(all.length)} mã cha`, isFiltered() ? ` · ${U.short(sum(L, (p) => p.value))} / ${U.short(K.value)} giá trị tồn` : ''),
          F.ch !== 7 ? h('span', { class: 'mute' }, `Tốc độ bán tính riêng kênh ${V.CH_NAME[Math.log2(F.ch)]}; tồn kho là tồn chung.`) : null,
          F.q && L.length > 1 ? h('button', { class: 'btn', onclick: () => SD.search.pickKeyword(S, F.q, L) }, U.ico('chart'), ' Xem chung ' + U.int(L.length) + ' mã') : null,
          isFiltered() ? h('button', { class: 'btn', onclick: () => { F = F0(); draw(); } }, U.ico('close'), ' Bỏ lọc') : null)));

      if (!L.length) {
        root.append(V.banner('warn', 'Không có mã cha nào khớp bộ lọc. Hãy nới bớt điều kiện hoặc bấm "Bỏ lọc".'));
        finish(y, hadQ);
        return;
      }

      /* ---- số liệu theo bộ lọc ---- */
      const valBy = {}, nBy = {};
      ST_ORDER.forEach((s) => { valBy[s] = 0; nBy[s] = 0; });
      L.forEach((p) => { valBy[p.status] += p.value; nBy[p.status]++; });
      const idleVal = valBy.slow + valBy.over;
      const nSku = sum(L, (p) => p.kids.filter((k) => k.stock > 0).length);
      const transit = sum(L, (p) => p.transit || 0);
      const stockQ = sum(L, (p) => p.stock);
      const vSum = sum(L, (p) => p.v);
      const cover = vSum > 0 ? stockQ / vSum : null;
      const nNeed = nBy.out + nBy.crit + nBy.warn + nBy.part;

      root.append(V.banner('info', h('b', null, `Tồn kho đến ${U.dateVN(K.asOf)}. `),
        `Giá trị tính theo giá vốn. "Đủ bán" = tồn chia tốc độ bán ${K.window.days} ngày gần nhất (${U.monthVN(K.window.from)} → ${U.monthVN(K.window.to)}). Tồn dư = đủ bán trên ${st.overDays} ngày; không bán = có tồn nhưng không bán trong cửa sổ tính. Bấm vào biểu đồ để lọc nhanh.`));

      root.append(h('div', { class: 'grid kpis', style: { marginBottom: '14px' } },
        V.kpi({ title: 'Giá trị tồn kho', value: U.short(sum(L, (p) => p.value)), sub: `${U.int(stockQ)} cái`, hero: true }),
        V.kpi({ title: 'Mã cha có tồn', value: U.int(L.filter((p) => p.stock > 0).length), unit: 'mã cha', sub: `${U.int(nSku)} mã hàng có tồn` }),
        V.kpi({ title: 'Đủ bán', value: cover ? U.int(cover) : '–', unit: 'ngày', sub: `bán ${U.int(vSum * 7)} cái/tuần` }),
        V.kpi({ title: 'Tồn dư + không bán', value: U.pct0(idleVal / tot, 0), sub: `${U.short(idleVal)} nằm kho, khó quay vòng` }),
        V.kpi({ title: 'Đang cần nhập', value: U.int(nNeed), unit: 'mã cha', sub: `nên nhập ${U.int(sum(L, (p) => p.sug))} cái ≈ ${U.short(sum(L, (p) => p.sugValue))}` }),
        transit ? V.kpi({ title: 'Đang chuyển / sắp nhận', value: U.int(transit), unit: 'cái', sub: 'hàng điều chuyển giữa các kho' }) : null));

      /* theo nhóm */
      const G = {};
      L.forEach((p) => {
        const o = (G[gName(p)] = G[gName(p)] || { g: gName(p), n: 0, stock: 0, value: 0, v: 0, need: 0, idle: 0, out: 0 });
        o.n++; o.stock += p.stock; o.value += p.value; o.v += p.v;
        if (NEED.includes(p.status)) o.need++;
        if (p.status === 'out') o.out++;
        if (IDLE.includes(p.status)) o.idle += p.value;
      });
      const GL = Object.values(G).sort((a, b) => b.value - a.value);
      GL.forEach((o) => { o.cover = o.v > 0 ? o.stock / o.v : o.stock > 0 ? Infinity : 0; });
      const gTop = GL.slice(0, 12);

      /* phân bố đủ bán */
      const bV = {}, bN = {};
      BUCKETS.forEach(([k]) => { bV[k] = 0; bN[k] = 0; });
      L.forEach((p) => { const b = bucketOf(p); bV[b] += p.value; bN[b]++; });

      const pick = (fn) => (e, els) => { if (els && els.length) fn(els[0].index); };
      root.append(h('div', { class: 'grid g3', style: { marginBottom: '14px' } },
        V.card('Giá trị tồn theo tình trạng', 'Bấm một miếng để lọc theo tình trạng đó', U.chart({ type: 'doughnut', data: { labels: ST_ORDER.map((s) => C.STATUS[s].label), datasets: [{ data: ST_ORDER.map((s) => valBy[s]), backgroundColor: ST_ORDER.map((s) => ST_COL[s]) }] }, options: { onClick: pick((i) => setF({ st: F.st === ST_ORDER[i] ? 'all' : ST_ORDER[i] })), plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${U.short(c.parsed)} (${U.pct0(c.parsed / tot, 0)}) · ${U.int(nBy[ST_ORDER[c.dataIndex]])} mã cha` } } } } }, 'sm')),
        V.card('Giá trị tồn theo nhóm hàng', 'Giá vốn, top 12 nhóm. Bấm một nhóm để lọc', U.chart({ type: 'bar', data: { labels: gTop.map((x) => x.g), datasets: [{ label: 'Tồn đang bán', data: gTop.map((x) => x.value - x.idle), backgroundColor: '#3fc1c9', borderRadius: 4 }, { label: 'Tồn dư / không bán', data: gTop.map((x) => x.idle), backgroundColor: '#6366f1', borderRadius: 4 }] }, options: { indexAxis: 'y', onClick: pick((i) => setF({ groups: new Set([gTop[i].g]) })), plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.short(c.parsed.x)}` } } }, scales: { x: { stacked: true, ticks: { callback: U.shortAxis } }, y: { stacked: true } } } }, 'sm')),
        V.card('Phân bố theo số ngày đủ bán', 'Giá trị tồn theo mức đủ bán. Bấm một cột để lọc', U.chart({ type: 'bar', data: { labels: BUCKETS.map((b) => b[1]), datasets: [{ label: 'Giá trị tồn', data: BUCKETS.map(([k]) => bV[k]), backgroundColor: BUCKETS.map((b) => b[2]), borderRadius: 4 }] }, options: { onClick: pick((i) => setF({ cov: F.cov === BUCKETS[i][0] ? 'all' : BUCKETS[i][0] })), plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${U.short(c.parsed.y)} · ${U.int(bN[BUCKETS[c.dataIndex][0]])} mã cha` } } }, scales: { y: { ticks: { callback: U.shortAxis } } } } }, 'sm'))));

      if (hist.length > 1) root.append(V.card('Diễn biến giá trị tồn kho (toàn kho)', 'Theo từng lần cập nhật file tồn, không bị ảnh hưởng bởi bộ lọc', U.chart({ type: 'line', data: { labels: hist.map((x) => U.dateS(x.d)), datasets: [{ label: 'Giá trị tồn', data: hist.map((x) => x.v), borderColor: '#7a6cff', backgroundColor: '#7a6cff', tension: .2, pointRadius: 2 }] }, options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + U.short(c.parsed.y) } } }, scales: { y: { ticks: { callback: U.shortAxis } } } } }, 'sm')));
      const histGap = hist.length > 1 ? '14px' : '0';

      /* theo hạng ABC (bấm để lọc) */
      const abcRows = ['A', 'B', 'C'].map((c) => {
        const ps = L.filter((p) => p._class === c);
        const stock = sum(ps, (p) => p.stock), v = sum(ps, (p) => p.v);
        return { c, n: ps.length, stock, value: sum(ps, (p) => p.value), cover: v > 0 ? stock / v : stock > 0 ? Infinity : 0, need: ps.filter((p) => NEED.includes(p.status)).length, idle: sum(ps.filter((p) => IDLE.includes(p.status)), (p) => p.value) };
      });
      root.append(h('div', { class: 'grid g3', style: { margin: histGap + ' 0 14px' } }, abcRows.map((a) =>
        h('div', { class: 'card kpi click' + (F.abc === a.c ? ' sel' : ''), title: 'Bấm để lọc hạng ' + a.c, onclick: () => setF({ abc: F.abc === a.c ? 'all' : a.c }) },
          h('div', { class: 't' }, 'Hạng ' + a.c + { A: ' · bán chạy (80% doanh thu)', B: ' · trung bình', C: ' · đuôi dài' }[a.c]),
          h('div', { class: 'v' }, U.short(a.value), h('small', null, ` · ${U.int(a.n)} mã cha`)),
          h('div', { class: 'd' }, h('span', { class: 'mute' }, `${U.pct0(a.value / tot, 0)} giá trị tồn · đủ bán ${coverTxt(a.cover)} ngày · ${U.int(a.need)} mã cần nhập · tồn dư ${U.short(a.idle)}`))))));

      /* bảng theo nhóm */
      root.append(V.card('Tồn kho theo nhóm hàng', 'Bấm tiêu đề cột để sắp xếp, bấm dòng để lọc theo nhóm. Đủ bán thấp = sắp hết, cao = tồn nhiều.', U.dataTable({
        rows: GL, sort: { k: 'value', dir: 'desc' }, pageSize: 30, csv: 'ton-kho-theo-nhom-' + K.asOf, onRow: (r) => setF({ groups: new Set([r.g]) }),
        cols: [
          { k: 'g', label: 'Nhóm hàng', get: (r) => r.g },
          { k: 'n', label: 'Mã cha', num: true, get: (r) => r.n, fmt: U.int },
          { k: 'stock', label: 'Tồn (cái)', num: true, cls: 'stk', get: (r) => r.stock, fmt: U.int },
          { k: 'value', label: 'Giá trị tồn', num: true, get: (r) => r.value, fmt: U.short },
          { k: 'sh', label: '% giá trị', num: true, get: (r) => r.value / tot, fmt: (v) => U.pct0(v, 1) },
          { k: 'v', label: 'Bán/tuần', num: true, get: (r) => r.v * 7, fmt: (v) => (v ? U.int(v) : '–') },
          { k: 'cover', label: 'Đủ bán (ngày)', num: true, get: (r) => r.cover, fmt: coverTxt },
          { k: 'need', label: 'Mã cần nhập', num: true, get: (r) => r.need, fmt: (v) => (v ? h('b', null, U.int(v)) : '') },
          { k: 'idle', label: 'Tồn dư / không bán', num: true, get: (r) => r.idle, fmt: (v) => (v ? U.short(v) : '') },
          { k: 'idlep', label: '% tồn dư', num: true, get: (r) => (r.value ? r.idle / r.value : 0), fmt: (v) => U.pct0(v, 0) },
        ],
        footer: (rs) => ['Tổng', U.int(sum(rs, (r) => r.n)), U.int(sum(rs, (r) => r.stock)), U.short(sum(rs, (r) => r.value)), '', '', '', U.int(sum(rs, (r) => r.need)), U.short(sum(rs, (r) => r.idle)), ''],
      }).el));

      /* danh sách mã cha đầy đủ theo bộ lọc */
      const sc = [V.m1(), '3T', '6T'].map((label, i) => ({ k: 's' + i, label, num: true, title: i === 0 ? 'Số cái bán trong tháng mới nhất (tháng này, có thể chưa đủ ngày)' : 'Số cái bán trong ' + [1, 3, 6][i] + ' tháng gần nhất', get: (p) => p.s[i], fmt: U.int }));
      root.append(h('div', { style: { marginTop: '14px' } }, V.card(`Danh sách mã cha (${U.int(L.length)})`, 'Theo bộ lọc phía trên. Bấm dòng để xem lịch sử bán, bấm "CSV" để xuất.', U.dataTable({
        rows: L, sort: { k: 'value', dir: 'desc' }, pageSize: 25, csv: 'ton-kho-ma-cha-' + K.asOf, onRow: (p) => V.openProduct(S, p.code),
        cols: [
          { k: 'code', label: 'Mã cha', get: (p) => p.code },
          { k: 'name', label: 'Tên', get: (p) => p.name, cls: 'wrap' },
          { k: 'group', label: 'Nhóm', get: (p) => gName(p) },
          { k: 'cl', label: 'Hạng', get: (p) => p._class },
          { k: 'stock', label: 'Tồn', num: true, cls: 'stk', get: (p) => p.stock, fmt: U.int },
          { k: 'value', label: 'Giá trị tồn', num: true, get: (p) => p.value, fmt: U.short },
          ...sc,
          { k: 'cover', label: 'Đủ bán (ngày)', num: true, get: (p) => (p.v > 0 ? p.cover : null), fmt: coverTxt },
          { k: 'st', label: 'Tình trạng', get: (p) => C.SEV[p.status], fmt: (_, p) => stTag(p.status) },
          { k: 'sug', label: 'Nên nhập', num: true, get: (p) => p.sug, fmt: (v) => (v ? U.int(v) : '') },
        ],
      }).el)));

      /* top giá trị tồn + top tồn dư */
      const topCols = () => [
        { k: 'code', label: 'Mã cha', get: (p) => p.code },
        { k: 'name', label: 'Tên', get: (p) => p.name, cls: 'wrap' },
        { k: 'group', label: 'Nhóm', get: (p) => gName(p) },
        { k: 'stock', label: 'Tồn', num: true, cls: 'stk', get: (p) => p.stock, fmt: U.int },
        { k: 'value', label: 'Giá trị tồn', num: true, get: (p) => p.value, fmt: U.short },
        { k: 'cover', label: 'Đủ bán (ngày)', num: true, get: (p) => (p.v > 0 ? p.cover : null), fmt: coverTxt },
        { k: 'st', label: 'Tình trạng', get: (p) => C.SEV[p.status], fmt: (_, p) => stTag(p.status) },
      ];
      const topBy = (arr, n) => arr.slice().sort((a, b) => b.value - a.value).slice(0, n);
      const mkTable = (rows, csv) => U.dataTable({ rows, sort: { k: 'value', dir: 'desc' }, pageSize: 10, csv, onRow: (p) => V.openProduct(S, p.code), cols: topCols() }).el;
      root.append(h('div', { class: 'grid g2', style: { marginTop: '14px' } },
        V.card('Top 10 mã cha tồn nhiều nhất (giá trị)', 'Vốn đang nằm ở đâu nhiều nhất. Bấm dòng để xem lịch sử bán.', mkTable(topBy(L, 10), 'top-gia-tri-ton')),
        V.card('Top 10 tồn dư / không bán', `Đủ bán trên ${st.overDays} ngày hoặc không bán trong ${K.window.days} ngày gần nhất`, mkTable(topBy(L.filter((p) => IDLE.includes(p.status)), 10), 'top-ton-du'))));

      finish(y, hadQ);
    };

    function finish(y, hadQ) {
      if (hadQ) { const el = document.getElementById('sr-q'); if (el) { el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n); } catch (e) { /* bỏ qua */ } } }
      window.scrollTo(0, y);
    }

    draw();
    return root;
  };
})();
