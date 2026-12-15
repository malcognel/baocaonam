/* Trang Tồn kho & cảnh báo nhập hàng */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;

  let fStatus = 'alert', fGroup = 'all', fAbc = 'all';
  const ST_ORDER = ['out', 'crit', 'warn', 'ok', 'over', 'slow', 'low'];
  const stTag = (s) => h('span', { class: 'tg ' + C.STATUS[s].cls }, C.STATUS[s].label);
  const coverTxt = (v) => (v === null || v === undefined ? '' : v === Infinity ? '∞' : U.int(v));

  SD.views.inventory = (S) => {
    const root = h('div');
    if (!S.inv.rows.length) {
      root.append(V.banner('info', 'Chưa có dữ liệu tồn kho. Vào "Dữ liệu & Import" để tải file "Tổng hợp nhập xuất tồn kho".'));
      return root;
    }
    const st = S.settings;
    const R = S.getR();
    const K = R.kpi;
    const M = S.M;
    const draw = () => {
      root.replaceChildren();
      root.append(V.banner('info', h('b', null, `Tồn kho đến ${U.dateVN(K.asOf)}. `),
        `Tốc độ bán lấy từ ${K.window.days} ngày gần nhất (${U.monthVN(K.window.from)} → ${U.monthVN(K.window.to)}, doanh thu đến ${U.dateVN(M.asOfSales)}). `,
        `Hàng được coi là cần nhập khi số ngày tồn còn lại < ${st.leadDays} ngày chờ hàng (gấp) hoặc < ${st.leadDays + st.coverDays} ngày (sắp cần). Số lượng đề xuất = bán/ngày × (${st.leadDays} + ${st.coverDays}) − tồn hiện có, tính riêng từng biến thể.`));

      const urgent = (K.byStatus.out || 0) + (K.byStatus.crit || 0);
      const soon = K.byStatus.warn || 0;
      root.append(h('div', { class: 'grid kpis', style: { marginBottom: '14px' } },
        V.kpi({ title: 'Tồn kho (cái)', value: U.int(K.stock), sub: `${U.int(K.nParents)} mã cha còn hàng` }),
        V.kpi({ title: 'Giá trị tồn (giá vốn)', value: U.short(K.value), sub: U.vnd(K.value) + ' đ' }),
        V.kpi({ title: 'Đủ bán (toàn kho)', value: K.coverAll ? U.int(K.coverAll) : '–', unit: 'ngày', sub: `theo tốc độ ${U.dec1(K.v)} cái/ngày` }),
        h('div', { class: 'card kpi', style: { borderColor: urgent ? '#f5c2c2' : null } }, h('div', { class: 't' }, 'Hết hàng / Nhập gấp'), h('div', { class: 'v down-t' }, U.int(urgent), h('small', null, 'mã cha')), h('div', { class: 'd' }, h('span', { class: 'mute' }, `${K.byStatus.out || 0} hết hàng · ${K.byStatus.crit || 0} nhập gấp`))),
        V.kpi({ title: 'Sắp cần nhập', value: U.int(soon), unit: 'mã cha' }),
        V.kpi({ title: 'Đề xuất nhập', value: U.int(K.sugQty), unit: 'cái', sub: '≈ ' + U.short(K.sugValue) + ' (giá vốn tồn)' }),
        V.kpi({ title: 'Tồn dư / không bán', value: U.int((K.byStatus.over || 0) + (K.byStatus.slow || 0)), unit: 'mã cha', sub: `${K.byStatus.over || 0} dư · ${K.byStatus.slow || 0} không bán` })));

      /* tham số */
      const fields = [['leadDays', 'Thời gian chờ hàng về (ngày)'], ['coverDays', 'Muốn đủ bán thêm (ngày)'], ['velMonths', 'Tính tốc độ bán trên (tháng)'], ['minSold', 'Mã cha bán tối thiểu (cái)'], ['minSoldKid', 'Biến thể bán tối thiểu (cái)'], ['overDays', 'Coi là tồn dư khi > (ngày)']];
      const inputs = {};
      root.append(h('details', { class: 'card', style: { marginBottom: '14px' } }, h('summary', null, 'Tham số cảnh báo (bấm để chỉnh)'),
        h('div', { class: 'params', style: { marginTop: '12px' } }, fields.map(([k, l]) => h('label', null, l, inputs[k] = h('input', { class: 'inp', type: 'number', min: 0, value: st[k] })))),
        h('div', { style: { marginTop: '12px', display: 'flex', gap: '8px' } },
          h('button', { class: 'btn pri', onclick: () => {
            const ns = Object.assign({}, SD.data.getSettings());
            fields.forEach(([k]) => { const v = Number(inputs[k].value); if (isFinite(v) && v >= 0) ns[k] = v; });
            ns.velMonths = Math.max(1, Math.round(ns.velMonths));
            SD.data.setSettings(ns); S.settings = ns; S.R = null; S.render();
          } }, 'Áp dụng'),
          h('button', { class: 'btn', onclick: () => { const ns = Object.assign({}, SD.data.DEFAULT_SETTINGS, { cloudUrl: S.settings.cloudUrl, cloudKey: S.settings.cloudKey }); SD.data.setSettings(ns); S.settings = ns; S.R = null; S.render(); } }, 'Về mặc định')),
        h('div', { class: 'hint', style: { marginTop: '10px' } }, 'Gợi ý: hàng Hội An bán theo mùa du lịch — nếu sắp vào mùa cao điểm, tăng "Muốn đủ bán thêm" hoặc chọn cửa sổ bán 1 tháng để bám sát tốc độ hiện tại. Hàng "đang chuyển / sắp nhận" là hàng điều chuyển nội bộ giữa các kho, không cộng vào tồn.')));

      /* biểu đồ */
      const byG = {};
      R.list.forEach((p) => { byG[p.group || '(không nhóm)'] = (byG[p.group || '(không nhóm)'] || 0) + p.value; });
      const gTop = Object.entries(byG).sort((a, b) => b[1] - a[1]).slice(0, 12);
      const stCol = { out: '#f0527a', crit: '#f97316', warn: '#facc15', ok: '#22c55e', over: '#6366f1', slow: '#a3a8c7', low: '#cbd5e1' };
      const hist = S.inv.history || [];
      root.append(h('div', { class: 'grid g3', style: { marginBottom: '14px' } },
        V.card('Tình trạng mã cha', 'Số mã cha theo mức cảnh báo', U.chart({ type: 'doughnut', data: { labels: ST_ORDER.map((s) => C.STATUS[s].label), datasets: [{ data: ST_ORDER.map((s) => K.byStatus[s] || 0), backgroundColor: ST_ORDER.map((s) => stCol[s]) }] }, options: { plugins: { legend: { position: 'right' } } } }, 'sm')),
        V.card('Giá trị tồn theo nhóm hàng', 'Giá vốn, top 12', U.chart({ type: 'bar', data: { labels: gTop.map((x) => x[0]), datasets: [{ data: gTop.map((x) => x[1]), backgroundColor: '#3fc1c9', borderRadius: 4 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + U.vnd(c.parsed.x) + ' đ' } } }, scales: { x: { ticks: { callback: U.shortAxis } } } } }, 'sm')),
        V.card('Diễn biến tồn kho', hist.length > 1 ? 'Giá trị tồn theo từng lần cập nhật' : 'Mỗi lần import tồn kho mới sẽ thêm một điểm vào biểu đồ', hist.length > 1
          ? U.chart({ type: 'line', data: { labels: hist.map((x) => U.dateS(x.d)), datasets: [{ label: 'Giá trị tồn', data: hist.map((x) => x.v), borderColor: '#7a6cff', backgroundColor: '#7a6cff', tension: .2 }] }, options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + U.vnd(c.parsed.y) + ' đ' } } }, scales: { y: { ticks: { callback: U.shortAxis } } } } }, 'sm')
          : h('div', { class: 'empty' }, `Mới có 1 điểm: ${U.dateVN(hist[0] ? hist[0].d : K.asOf)} — ${U.short(K.value)}`))));

      /* bộ lọc trạng thái */
      const cnt = (s) => (s === 'all' ? R.list.length : s === 'alert' ? (K.byStatus.out || 0) + (K.byStatus.crit || 0) + (K.byStatus.warn || 0) : K.byStatus[s] || 0);
      const chips = [['alert', 'Cần nhập'], ...ST_ORDER.map((s) => [s, C.STATUS[s].label]), ['all', 'Tất cả']];
      const groups = [...new Set(R.list.map((p) => p.group))].sort();
      let rows = R.list.filter((p) => (fStatus === 'all' ? true : fStatus === 'alert' ? ['out', 'crit', 'warn'].includes(p.status) : p.status === fStatus)
        && (fGroup === 'all' || p.group === fGroup) && (fAbc === 'all' || (fAbc === 'AB' ? p._class !== 'C' : p._class === fAbc)));

      const kidTable = (p) => h('div', { class: 'kidwrap' }, h('table', { class: 't kid' },
        h('thead', null, h('tr', null, ['Mã hàng', 'Tên', 'Tồn', 'Bán ' + K.window.days + 'n', 'Bán/ngày', 'Ngày tồn', 'Hết hàng dự kiến', 'Trạng thái', 'Đề xuất nhập'].map((x, i) => h('th', { class: i > 1 ? 'num' : '' }, x)))),
        h('tbody', null, p.kids.map((k) => h('tr', null,
          h('td', null, k.sku, k.missingInInv ? h('span', { class: 'tg st-low', style: { marginLeft: '6px' }, title: 'Có bán nhưng không có trong file tồn' }, 'không có trong tồn') : null),
          h('td', { class: 'wrap' }, k.name), h('td', { class: 'num' }, U.int(k.stock)), h('td', { class: 'num' }, U.int(k.sold)),
          h('td', { class: 'num' }, k.v ? U.dec1(k.v * 7) + '/tuần' : '–'), h('td', { class: 'num' }, coverTxt(k.v > 0 ? k.cover : null)),
          h('td', { class: 'num' }, k.stockoutDate ? U.dateVN(k.stockoutDate) : ''), h('td', { class: 'num' }, stTag(k.status)), h('td', { class: 'num' }, k.need ? h('b', null, U.int(k.need)) : ''))))));

      const tbl = U.dataTable({
        rows, sort: { k: fStatus === 'over' || fStatus === 'slow' ? 'value' : 'urg', dir: 'desc' }, pageSize: 25, csv: 'de-xuat-nhap-hang-' + K.asOf,
        search: (p) => p.code + ' ' + p.name + ' ' + p.group + ' ' + p.supplier, searchPh: 'Tìm mã cha, tên, nhóm, nhà cung cấp…',
        expand: kidTable, rowId: (p) => p.code, canExpand: (p) => p.kids.length > 1 || true,
        onRow: (p) => V.openProduct(S, p.code), rowClass: (p) => '',
        cols: [
          { k: 'urg', label: 'Mức', get: (p) => 10 - C.SEV[p.status], val: (p) => (10 - C.SEV[p.status]) * 1e9 + p.rev, fmt: (_, p) => stTag(p.status) },
          { k: 'code', label: 'Mã cha', get: (p) => p.code },
          { k: 'name', label: 'Tên', get: (p) => p.name, cls: 'wrap' },
          { k: 'group', label: 'Nhóm', get: (p) => p.group },
          { k: 'abc', label: 'ABC', get: (p) => p._class, fmt: (v) => h('span', { class: 'tg abc-' + v, title: 'Hạng theo doanh thu trong cửa sổ bán' }, v) },
          { k: 'rev', label: `DT ${st.velMonths}th`, num: true, title: 'Doanh thu trong cửa sổ tính tốc độ bán', get: (p) => p.rev, fmt: U.short },
          { k: 'sold', label: 'Đã bán', num: true, title: 'Số lượng bán trong cửa sổ', get: (p) => p.sold, fmt: U.int },
          { k: 'v', label: 'Bán/tuần', num: true, get: (p) => p.v * 7, fmt: (v) => (v ? U.dec1(v) : '–') },
          { k: 'stock', label: 'Tồn', num: true, get: (p) => p.stock, fmt: U.int },
          { k: 'cover', label: 'Ngày tồn', num: true, title: 'Tồn ÷ bán/ngày (toàn mã cha)', get: (p) => (p.v > 0 ? p.cover : null), fmt: coverTxt },
          { k: 'so', label: 'Hết hàng dự kiến', num: true, get: (p) => p.stockoutDate, fmt: (v) => (v ? U.dateVN(v) : '') },
          { k: 'na', label: 'Biến thể cần nhập', num: true, get: (p) => p.nAlert, fmt: (v, p) => (v ? `${v}/${p.kids.length}` : '') },
          { k: 'sug', label: 'Đề xuất nhập', num: true, get: (p) => p.sug, fmt: (v) => (v ? h('b', null, U.int(v)) : '') },
          { k: 'sv', label: 'Giá trị ước tính', num: true, get: (p) => p.sugValue, fmt: (v) => (v ? U.short(v) : '') },
          { k: 'value', label: 'Giá trị tồn', num: true, get: (p) => p.value, fmt: U.short },
          { k: 'ls', label: 'Bán gần nhất', get: (p) => p.lastSale, fmt: (v) => (v ? U.monthVN(v) : '') },
          { k: 'ncc', label: 'Nhà cung cấp', get: (p) => p.supplier, cls: 'wrap' },
        ],
        footer: (rs) => ['', 'Tổng ' + U.int(rs.length), '', '', '', U.short(rs.reduce((a, p) => a + p.rev, 0)), U.int(rs.reduce((a, p) => a + p.sold, 0)), '', U.int(rs.reduce((a, p) => a + p.stock, 0)), '', '', '', U.int(rs.reduce((a, p) => a + p.sug, 0)), U.short(rs.reduce((a, p) => a + p.sugValue, 0)), U.short(rs.reduce((a, p) => a + p.value, 0)), '', ''],
        toolbar: [
          h('select', { class: 'sel', onchange: (e) => { fGroup = e.target.value; draw(); } }, [h('option', { value: 'all' }, 'Mọi nhóm hàng'), ...groups.map((g) => h('option', { value: g, selected: fGroup === g }, g))]),
          h('select', { class: 'sel', onchange: (e) => { fAbc = e.target.value; draw(); } }, [['all', 'Mọi hạng ABC'], ['AB', 'Chỉ hàng bán chạy (A+B)'], ['A', 'Chỉ hạng A'], ['C', 'Chỉ hạng C']].map(([v, l]) => h('option', { value: v, selected: fAbc === v }, l))),
        ],
      });
      root.append(V.card('Cảnh báo nhập hàng theo mã cha', 'Bấm + để xem từng biến thể (màu / size) và số lượng nên nhập; bấm dòng để xem lịch sử bán', h('div', null,
        h('div', { class: 'tb' }, chips.map(([s, l]) => h('span', { class: 'chip ' + (fStatus === s ? 'on' : ''), onclick: () => { fStatus = s; draw(); } }, s !== 'all' && s !== 'alert' ? h('i', { style: { background: stCol[s] } }) : null, `${l} (${cnt(s)})`))),
        tbl.el)));

      if (R.missingList.length) {
        root.append(h('div', { style: { marginTop: '14px' } }, V.card('Có bán nhưng không có trong báo cáo tồn', `${R.missingList.length} mã cha có doanh thu ${U.monthVN(K.window.from)} → ${U.monthVN(K.window.to)} nhưng không xuất hiện trong file tồn: có thể là hàng may theo đơn, dịch vụ, hoặc mã đã xóa khỏi kho. Không tính cảnh báo cho các mã này.`, U.dataTable({
          rows: R.missingList, sort: { k: 'rev', dir: 'desc' }, pageSize: 10, csv: 'ban-khong-co-ton',
          cols: [{ k: 'code', label: 'Mã cha', get: (r) => r.code }, { k: 'name', label: 'Tên', get: (r) => r.name, cls: 'wrap' }, { k: 'group', label: 'Nhóm', get: (r) => r.group },
            { k: 'rev', label: 'Doanh thu', num: true, get: (r) => r.rev, fmt: U.vnd }, { k: 'sold', label: 'SL', num: true, get: (r) => r.sold, fmt: U.int }, { k: 'skus', label: 'Số mã hàng', num: true, get: (r) => r.skus }],
        }).el)));
      }
    };
    draw();
    return root;
  };
})();
