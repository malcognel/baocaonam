/* Trang Tồn kho & cảnh báo nhập hàng: tab theo kênh, tab theo nhóm hàng, thẻ cho từng mã cha. */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;

  let fCh = 7, fGroup = 'all', fSt = 'need', fSort = 'urg', fShow = 12;
  const ST_ORDER = ['out', 'crit', 'warn', 'ok', 'over', 'slow', 'low'];
  const ST_COL = { out: '#f0527a', crit: '#f97316', warn: '#e6b800', ok: '#22c55e', over: '#6366f1', slow: '#a3a8c7', low: '#cbd5e1' };
  const NEED = ['out', 'crit', 'warn'];
  const CH_TABS = [[7, 'Tất cả kênh'], [1, 'Offline Hội An'], [2, 'Ký gửi'], [4, 'Online']];
  const stTag = (s) => h('span', { class: 'tg ' + C.STATUS[s].cls }, C.STATUS[s].label);
  const coverTxt = (v) => (v === null || v === undefined ? '' : v === Infinity ? '∞' : U.int(v));
  const needOf = (R) => R.list.filter((p) => NEED.includes(p.status));

  /** Tên biến thể: phần trong ngoặc cuối tên (màu, size) hoặc phần tên khác mã cha */
  function variantLabel(k, p) {
    const strip = (s) => s.trim().replace(/^\((.*)\)$/, '$1').trim();
    let n = k.name || k.sku;
    if (p.name && n.startsWith(p.name)) {
      const rest = n.slice(p.name.length).replace(/^[\s\-–,/]+/, '');
      if (rest) return strip(rest);
    }
    const i = n.indexOf('(');
    if (i > 0) return strip(n.slice(i));
    return n;
  }

  /** Lý do cần nhập, viết bằng lời */
  function whyOf(p, st) {
    const cnt = { out: 0, crit: 0, warn: 0 };
    p.kids.forEach((k) => { if (cnt[k.status] !== undefined) cnt[k.status]++; });
    const parts = [];
    if (cnt.out) parts.push(`${cnt.out} biến thể đã hết hàng`);
    if (cnt.crit) parts.push(`${cnt.crit} biến thể sẽ hết trước khi hàng mới về`);
    if (cnt.warn) parts.push(`${cnt.warn} biến thể sắp xuống dưới mức an toàn`);
    const cover = p.v > 0 ? (p.stock > 0 ? `đủ bán khoảng ${U.int(p.cover)} ngày` : 'đã hết hàng') : '';
    const skew = p.stock > 0 && p.cover >= st.leadDays + st.coverDays ? ' Tổng tồn còn nhiều nhưng một số màu/size đã cạn.' : '';
    const line2 = `Bán ${U.dec1(p.v * 7)} cái/tuần, tồn ${U.int(p.stock)} cái${cover ? ', ' + cover : ''}. Hàng đặt về mất ${st.leadDays} ngày.${skew}`;
    return { head: parts.join(' · '), line2 };
  }

  /** Thanh "còn bán được bao nhiêu ngày" so với mốc gấp và mốc an toàn */
  function coverBar(p, st) {
    const lead = st.leadDays, safe = st.leadDays + st.coverDays;
    const scale = Math.max(safe * 1.5, 1);
    const val = p.cover === Infinity ? scale : Math.min(p.cover || 0, scale);
    const pct = (x) => Math.max(0, Math.min(100, (x / scale) * 100));
    // màu thanh theo số ngày còn bán được của cả mã cha (màu mép thẻ theo biến thể xấu nhất)
    const col = !(p.cover > 0) ? ST_COL.out : p.cover < lead ? ST_COL.crit : p.cover < safe ? ST_COL.warn : ST_COL.ok;
    return h('div', { class: 'cbar', title: `Còn đủ bán ${U.int(p.cover || 0)} ngày. Dưới ${lead} ngày: nhập gấp. Dưới ${safe} ngày: sắp cần nhập.` },
      h('div', { class: 'track' },
        h('div', { class: 'fill', style: { width: pct(val) + '%', background: col } }),
        h('i', { class: 'mk', style: { left: pct(lead) + '%' } }),
        h('i', { class: 'mk', style: { left: pct(safe) + '%' } })),
      h('div', { class: 'lab' },
        h('span', null, `Đủ bán ${p.stock > 0 && p.v > 0 ? U.int(p.cover) : 0} ngày`),
        h('span', { style: { position: 'absolute', left: pct(lead) + '%', transform: 'translateX(-50%)' } }, `${lead}n`),
        h('span', { style: { position: 'absolute', left: pct(safe) + '%', transform: 'translateX(-50%)' } }, `${safe}n`)));
  }

  function productCard(S, p, K) {
    const st = S.settings;
    const w = whyOf(p, st);
    const alertKids = p.kids.filter((k) => NEED.includes(k.status)).sort((a, b) => b.need - a.need || b.sold - a.sold);
    let open = false;
    const kidsBox = h('div', { class: 'rc-v' });
    const drawKids = () => {
      kidsBox.replaceChildren();
      const list = open ? alertKids : alertKids.slice(0, 4);
      kidsBox.append(h('div', { class: 'vr vh' }, h('span', null, 'Biến thể (màu / size)'), h('span', null, 'Tồn'), h('span', null, 'Bán/tuần'), h('span', null, 'Nên nhập')));
      list.forEach((k) => kidsBox.append(h('div', { class: 'vr', title: k.sku + ' · ' + k.name },
        h('span', { class: 'vn' }, h('i', { style: { background: ST_COL[k.status] } }), variantLabel(k, p)),
        h('span', null, U.int(k.stock)), h('span', null, k.v ? U.dec1(k.v * 7) : '–'), h('b', null, U.int(k.need)))));
      if (alertKids.length > 4) kidsBox.append(h('button', { class: 'more', onclick: () => { open = !open; drawKids(); } }, open ? 'Thu gọn' : `+ ${alertKids.length - 4} biến thể khác`));
    };
    drawKids();
    return h('div', { class: 'card rc', style: { borderLeft: '6px solid ' + ST_COL[p.status] } },
      h('div', { class: 'rc-top' },
        h('div', { class: 'rc-t' },
          h('div', { class: 'rc-code' }, stTag(p.status), h('b', null, p.code), p._class === 'A' ? h('span', { class: 'tg abc-A', title: 'Hạng A: nhóm mã tạo 80% doanh thu' }, 'Bán chạy') : null),
          h('div', { class: 'rc-name' }, p.name),
          h('div', { class: 'rc-sub' }, p.group || '(không nhóm)', p.supplier ? ' · ' + p.supplier : '')),
        h('div', { class: 'rc-need' }, h('small', null, 'Nên nhập'), h('div', { class: 'n' }, U.int(p.sug), h('span', null, ' cái')), p.sugValue ? h('small', null, '≈ ' + U.short(p.sugValue)) : null)),
      h('div', { class: 'rc-why' }, h('b', null, w.head), h('div', null, w.line2)),
      coverBar(p, st),
      kidsBox,
      h('div', { class: 'rc-foot' },
        p.stockoutDate ? h('span', { class: 'mute' }, 'Dự kiến hết hàng ' + U.dateVN(p.stockoutDate)) : h('span', { class: 'mute' }, p.stock <= 0 ? 'Đang hết hàng' : ''),
        h('span', { class: 'sp' }),
        h('button', { class: 'btn', onclick: () => V.openProduct(S, p.code) }, 'Lịch sử bán')));
  }

  SD.views.inventory = (S) => {
    const root = h('div');
    if (!S.inv.rows.length) {
      root.append(V.banner('info', 'Chưa có dữ liệu tồn kho. Vào "Dữ liệu & Import" để tải file "Tổng hợp nhập xuất tồn kho".'));
      return root;
    }
    const st = S.settings;
    const M = S.M;
    const draw = () => {
      root.replaceChildren();
      const R = S.getR(fCh);
      const K = R.kpi;
      const need = needOf(R);

      root.append(V.banner('info', h('b', null, `Tồn kho đến ${U.dateVN(K.asOf)}. `),
        `Tốc độ bán lấy từ ${K.window.days} ngày gần nhất (${U.monthVN(K.window.from)} → ${U.monthVN(K.window.to)}, doanh thu đến ${U.dateVN(M.asOfSales)}). `,
        `Cần nhập = số ngày còn bán được < ${st.leadDays} ngày (hàng về mất ${st.leadDays} ngày nên sẽ hết trước khi kịp về) hoặc < ${st.leadDays + st.coverDays} ngày (sắp cần). `,
        `Số nên nhập = bán/ngày × ${st.leadDays + st.coverDays} − tồn hiện có, tính riêng từng biến thể.`));

      /* tab kênh bán */
      const chCount = (cm) => needOf(S.getR(cm)).length;
      root.append(h('div', { class: 'tabs' }, CH_TABS.map(([cm, label]) =>
        h('button', { class: 'tab' + (fCh === cm ? ' on' : ''), onclick: () => { fCh = cm; fGroup = 'all'; fShow = 12; draw(); } },
          cm === 7 ? null : h('i', { style: { background: V.CH_COL[Math.log2(cm)] } }), label, h('span', { class: 'cnt' }, U.int(chCount(cm)))))));
      if (fCh !== 7) root.append(h('div', { class: 'hint', style: { margin: '-4px 0 12px 4px' } }, `Đang tính tốc độ bán chỉ của kênh ${V.CH_NAME[Math.log2(fCh)]}. Tồn kho là tồn chung của các kênh, nên đây là hàng ${V.CH_NAME[Math.log2(fCh)]} bán nhanh mà tồn đang thấp. Nếu kênh khác cũng bán mã đó, hãy xem tab "Tất cả kênh".`));

      /* thẻ số */
      const urgent = (K.byStatus.out || 0) + (K.byStatus.crit || 0);
      root.append(h('div', { class: 'grid kpis', style: { marginBottom: '14px' } },
        h('div', { class: 'card kpi', style: { borderColor: K.byStatus.out ? '#f5c2c2' : null } }, h('div', { class: 't' }, 'Hết hàng'), h('div', { class: 'v down-t' }, U.int(K.byStatus.out || 0), h('small', null, 'mã cha')), h('div', { class: 'd' }, h('span', { class: 'mute' }, 'đang mất doanh thu'))),
        V.kpi({ title: 'Nhập gấp', value: U.int(K.byStatus.crit || 0), unit: 'mã cha', sub: `sẽ hết trước ${st.leadDays} ngày` }),
        V.kpi({ title: 'Sắp cần nhập', value: U.int(K.byStatus.warn || 0), unit: 'mã cha', sub: `còn dưới ${st.leadDays + st.coverDays} ngày bán` }),
        V.kpi({ title: 'Tổng nên nhập', value: U.int(K.sugQty), unit: 'cái', sub: '≈ ' + U.short(K.sugValue) + ' (giá vốn)' }),
        V.kpi({ title: 'Giá trị tồn kho', value: U.short(K.value), sub: `${U.int(K.stock)} cái · ${U.int(K.nParents)} mã cha` })));

      /* tab nhóm hàng */
      const byGroup = {};
      need.forEach((p) => {
        const g = p.group || '(không nhóm)';
        const o = (byGroup[g] = byGroup[g] || { n: 0, urgent: 0, sug: 0, val: 0 });
        o.n++; o.sug += p.sug; o.val += p.sugValue;
        if (p.status === 'out' || p.status === 'crit') o.urgent++;
      });
      const gList = Object.entries(byGroup).sort((a, b) => b[1].urgent - a[1].urgent || b[1].n - a[1].n);
      if (fGroup !== 'all' && !byGroup[fGroup]) fGroup = 'all';
      const gTabs = h('div', { class: 'tabs sub' },
        h('button', { class: 'tab' + (fGroup === 'all' ? ' on' : ''), onclick: () => { fGroup = 'all'; fShow = 12; draw(); } }, 'Tất cả nhóm', h('span', { class: 'cnt' }, U.int(need.length))),
        gList.map(([g, o]) => h('button', { class: 'tab' + (fGroup === g ? ' on' : ''), onclick: () => { fGroup = g; fShow = 12; draw(); } },
          o.urgent ? h('i', { style: { background: ST_COL.out } }) : null, g, h('span', { class: 'cnt' }, U.int(o.n)))));
      root.append(V.card('Hàng cần nhập theo nhóm hàng', need.length ? 'Chấm đỏ = nhóm có mã hết hàng hoặc cần nhập gấp. Số bên phải = số mã cha cần nhập.' : 'Không có mã cha nào cần nhập theo cài đặt hiện tại.', gTabs));

      /* danh sách thẻ */
      if (need.length) {
        const inG = need.filter((p) => fGroup === 'all' || (p.group || '(không nhóm)') === fGroup);
        const cntSt = (s) => inG.filter((p) => s === 'need' || p.status === s).length;
        let cards = inG.filter((p) => fSt === 'need' || p.status === fSt);
        const sorters = {
          urg: (a, b) => C.SEV[a.status] - C.SEV[b.status] || b.rev - a.rev,
          rev: (a, b) => b.rev - a.rev,
          val: (a, b) => b.sugValue - a.sugValue,
        };
        cards = cards.sort(sorters[fSort]);
        const gSum = fGroup === 'all' ? { n: inG.length, sug: inG.reduce((a, p) => a + p.sug, 0), val: inG.reduce((a, p) => a + p.sugValue, 0) } : byGroup[fGroup];
        root.append(h('div', { class: 'tb', style: { margin: '16px 2px 10px' } },
          h('div', { class: 'sumline' }, h('b', null, fGroup === 'all' ? 'Tất cả nhóm' : fGroup), `: ${U.int(gSum.n)} mã cha cần nhập · ${U.int(gSum.sug)} cái · ≈ ${U.short(gSum.val)}`),
          h('span', { class: 'sp' }),
          [['need', 'Tất cả'], ['out', 'Hết hàng'], ['crit', 'Nhập gấp'], ['warn', 'Sắp cần']].map(([s, l]) =>
            h('span', { class: 'chip ' + (fSt === s ? 'on' : ''), onclick: () => { fSt = s; fShow = 12; draw(); } }, s !== 'need' ? h('i', { style: { background: ST_COL[s] } }) : null, `${l} (${cntSt(s)})`)),
          h('select', { class: 'sel', onchange: (e) => { fSort = e.target.value; draw(); } }, [['urg', 'Gấp nhất trước'], ['rev', 'Doanh thu cao trước'], ['val', 'Giá trị nhập cao trước']].map(([v, l]) => h('option', { value: v, selected: fSort === v }, l)))));
        if (!cards.length) root.append(h('div', { class: 'card empty' }, 'Không có mã nào ở mức này.'));
        else {
          root.append(h('div', { class: 'rgrid' }, cards.slice(0, fShow).map((p) => productCard(S, p, K))));
          if (cards.length > fShow) root.append(h('div', { style: { textAlign: 'center', margin: '14px 0' } }, h('button', { class: 'btn pri', onclick: () => { fShow += 12; draw(); } }, `Xem thêm (còn ${cards.length - fShow} mã)`)));
        }
      }

      /* tham số */
      const fields = [['leadDays', 'Thời gian chờ hàng về (ngày)'], ['coverDays', 'Muốn đủ bán thêm (ngày)'], ['velMonths', 'Tính tốc độ bán trên (tháng)'], ['minSold', 'Mã cha bán tối thiểu (cái)'], ['minSoldKid', 'Biến thể bán tối thiểu (cái)'], ['overDays', 'Coi là tồn dư khi > (ngày)']];
      const inputs = {};
      root.append(h('details', { class: 'card', style: { marginTop: '16px' } }, h('summary', null, 'Tham số cảnh báo (bấm để chỉnh)'),
        h('div', { class: 'params', style: { marginTop: '12px' } }, fields.map(([k, l]) => h('label', null, l, inputs[k] = h('input', { class: 'inp', type: 'number', min: 0, value: st[k] })))),
        h('div', { style: { marginTop: '12px', display: 'flex', gap: '8px' } },
          h('button', { class: 'btn pri', onclick: () => {
            const ns = Object.assign({}, SD.data.getSettings());
            fields.forEach(([k]) => { const v = Number(inputs[k].value); if (isFinite(v) && v >= 0) ns[k] = v; });
            ns.velMonths = Math.max(1, Math.round(ns.velMonths));
            SD.data.setSettings(ns); S.settings = ns; S.R = null; S.render();
          } }, 'Áp dụng'),
          h('button', { class: 'btn', onclick: () => { const ns = Object.assign({}, SD.data.DEFAULT_SETTINGS, { cloudUrl: S.settings.cloudUrl, cloudKey: S.settings.cloudKey, cloudRole: S.settings.cloudRole }); SD.data.setSettings(ns); S.settings = ns; S.R = null; S.render(); } }, 'Về mặc định')),
        h('div', { class: 'hint', style: { marginTop: '10px' } }, 'Gợi ý: hàng Hội An bán theo mùa du lịch — nếu sắp vào mùa cao điểm, tăng "Muốn đủ bán thêm" hoặc chọn cửa sổ bán 1 tháng để bám sát tốc độ hiện tại. Hàng "đang chuyển / sắp nhận" là hàng điều chuyển nội bộ giữa các kho, không cộng vào tồn.')));

      /* biểu đồ */
      const byG = {};
      R.list.forEach((p) => { byG[p.group || '(không nhóm)'] = (byG[p.group || '(không nhóm)'] || 0) + p.value; });
      const gTop = Object.entries(byG).sort((a, b) => b[1] - a[1]).slice(0, 12);
      const hist = S.inv.history || [];
      root.append(h('div', { class: 'grid g3', style: { margin: '16px 0 14px' } },
        V.card('Tình trạng mã cha', 'Số mã cha theo mức cảnh báo', U.chart({ type: 'doughnut', data: { labels: ST_ORDER.map((s) => C.STATUS[s].label), datasets: [{ data: ST_ORDER.map((s) => K.byStatus[s] || 0), backgroundColor: ST_ORDER.map((s) => ST_COL[s]) }] }, options: { plugins: { legend: { position: 'right' } } } }, 'sm')),
        V.card('Giá trị tồn theo nhóm hàng', 'Giá vốn, top 12', U.chart({ type: 'bar', data: { labels: gTop.map((x) => x[0]), datasets: [{ data: gTop.map((x) => x[1]), backgroundColor: '#3fc1c9', borderRadius: 4 }] }, options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + U.vnd(c.parsed.x) + ' đ' } } }, scales: { x: { ticks: { callback: U.shortAxis } } } } }, 'sm')),
        V.card('Diễn biến tồn kho', hist.length > 1 ? 'Giá trị tồn theo từng lần cập nhật' : 'Mỗi lần import tồn kho mới sẽ thêm một điểm vào biểu đồ', hist.length > 1
          ? U.chart({ type: 'line', data: { labels: hist.map((x) => U.dateS(x.d)), datasets: [{ label: 'Giá trị tồn', data: hist.map((x) => x.v), borderColor: '#7a6cff', backgroundColor: '#7a6cff', tension: .2 }] }, options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ' ' + U.vnd(c.parsed.y) + ' đ' } } }, scales: { y: { ticks: { callback: U.shortAxis } } } } }, 'sm')
          : h('div', { class: 'empty' }, `Mới có 1 điểm: ${U.dateVN(hist[0] ? hist[0].d : K.asOf)} — ${U.short(K.value)}`))));

      /* hàng tồn dư / không bán */
      const dead = R.list.filter((p) => (p.status === 'over' || p.status === 'slow') && (fGroup === 'all' || (p.group || '(không nhóm)') === fGroup));
      root.append(h('details', { class: 'card', style: { marginBottom: '14px' } },
        h('summary', null, `Tồn dư và không bán (${U.int(dead.length)} mã cha${fGroup === 'all' ? '' : ' trong nhóm ' + fGroup})`),
        h('div', { class: 'hint', style: { margin: '8px 0 10px' } }, 'Hàng nằm kho nhiều so với tốc độ bán, hoặc có tồn mà không bán trong cửa sổ tính. Không nên nhập thêm.'),
        U.dataTable({
          rows: dead, sort: { k: 'value', dir: 'desc' }, pageSize: 10, csv: 'ton-du-' + K.asOf,
          search: (p) => p.code + ' ' + p.name + ' ' + p.group, searchPh: 'Tìm mã cha, tên, nhóm…', onRow: (p) => V.openProduct(S, p.code),
          cols: [
            { k: 'st', label: 'Tình trạng', get: (p) => C.SEV[p.status], fmt: (_, p) => stTag(p.status) },
            { k: 'code', label: 'Mã cha', get: (p) => p.code }, { k: 'name', label: 'Tên', get: (p) => p.name, cls: 'wrap' }, { k: 'group', label: 'Nhóm', get: (p) => p.group },
            { k: 'stock', label: 'Tồn', num: true, get: (p) => p.stock, fmt: U.int },
            { k: 'cover', label: 'Đủ bán (ngày)', num: true, get: (p) => (p.v > 0 ? p.cover : null), fmt: coverTxt },
            { k: 'value', label: 'Giá trị tồn', num: true, get: (p) => p.value, fmt: U.short },
          ],
        }).el));

      /* bảng đầy đủ kiểu Excel (giữ cho ai cần) */
      const rows = R.list.filter((p) => fGroup === 'all' || (p.group || '(không nhóm)') === fGroup);
      const kidTable = (p) => h('div', { class: 'kidwrap' }, h('table', { class: 't kid' },
        h('thead', null, h('tr', null, ['Mã hàng', 'Tên', 'Tồn', 'Bán ' + K.window.days + 'n', 'Bán/tuần', 'Ngày tồn', 'Hết hàng dự kiến', 'Trạng thái', 'Nên nhập'].map((x, i) => h('th', { class: i > 1 ? 'num' : '' }, x)))),
        h('tbody', null, p.kids.map((k) => h('tr', null,
          h('td', null, k.sku, k.missingInInv ? h('span', { class: 'tg st-low', style: { marginLeft: '6px' }, title: 'Có bán nhưng không có trong file tồn' }, 'không có trong tồn') : null),
          h('td', { class: 'wrap' }, k.name), h('td', { class: 'num' }, U.int(k.stock)), h('td', { class: 'num' }, U.int(k.sold)),
          h('td', { class: 'num' }, k.v ? U.dec1(k.v * 7) : '–'), h('td', { class: 'num' }, coverTxt(k.v > 0 ? k.cover : null)),
          h('td', { class: 'num' }, k.stockoutDate ? U.dateVN(k.stockoutDate) : ''), h('td', { class: 'num' }, stTag(k.status)), h('td', { class: 'num' }, k.need ? h('b', null, U.int(k.need)) : ''))))));
      root.append(h('details', { class: 'card', style: { marginBottom: '14px' } },
        h('summary', null, `Bảng đầy đủ tất cả mã cha (${U.int(rows.length)} mã) — dạng bảng Excel`),
        h('div', { style: { marginTop: '10px' } }, U.dataTable({
          rows, sort: { k: 'urg', dir: 'desc' }, pageSize: 25, csv: 'bang-ton-kho-' + K.asOf,
          search: (p) => p.code + ' ' + p.name + ' ' + p.group + ' ' + p.supplier, searchPh: 'Tìm mã cha, tên, nhóm, nhà cung cấp…',
          expand: kidTable, rowId: (p) => p.code, canExpand: () => true, onRow: (p) => V.openProduct(S, p.code),
          cols: [
            { k: 'urg', label: 'Mức', get: (p) => 10 - C.SEV[p.status], val: (p) => (10 - C.SEV[p.status]) * 1e9 + p.rev, fmt: (_, p) => stTag(p.status) },
            { k: 'code', label: 'Mã cha', get: (p) => p.code },
            { k: 'name', label: 'Tên', get: (p) => p.name, cls: 'wrap' },
            { k: 'group', label: 'Nhóm', get: (p) => p.group },
            { k: 'abc', label: 'ABC', get: (p) => p._class, fmt: (v) => h('span', { class: 'tg abc-' + v }, v) },
            { k: 'sold', label: 'Đã bán', num: true, get: (p) => p.sold, fmt: U.int },
            { k: 'v', label: 'Bán/tuần', num: true, get: (p) => p.v * 7, fmt: (v) => (v ? U.dec1(v) : '–') },
            { k: 'stock', label: 'Tồn', num: true, get: (p) => p.stock, fmt: U.int },
            { k: 'cover', label: 'Ngày tồn', num: true, get: (p) => (p.v > 0 ? p.cover : null), fmt: coverTxt },
            { k: 'so', label: 'Hết hàng dự kiến', num: true, get: (p) => p.stockoutDate, fmt: (v) => (v ? U.dateVN(v) : '') },
            { k: 'sug', label: 'Nên nhập', num: true, get: (p) => p.sug, fmt: (v) => (v ? h('b', null, U.int(v)) : '') },
            { k: 'sv', label: 'Giá trị ước tính', num: true, get: (p) => p.sugValue, fmt: (v) => (v ? U.short(v) : '') },
            { k: 'value', label: 'Giá trị tồn', num: true, get: (p) => p.value, fmt: U.short },
            { k: 'ncc', label: 'Nhà cung cấp', get: (p) => p.supplier, cls: 'wrap' },
          ],
        }).el)));

      if (R.missingList.length) {
        root.append(h('details', { class: 'card' }, h('summary', null, `Có bán nhưng không có trong báo cáo tồn (${U.int(R.missingList.length)} mã cha)`),
          h('div', { class: 'hint', style: { margin: '8px 0 10px' } }, `Có doanh thu ${U.monthVN(K.window.from)} → ${U.monthVN(K.window.to)} nhưng không xuất hiện trong file tồn: có thể là hàng may theo đơn, dịch vụ, hoặc mã đã xóa khỏi kho. Không tính cảnh báo cho các mã này.`),
          U.dataTable({
            rows: R.missingList, sort: { k: 'rev', dir: 'desc' }, pageSize: 10, csv: 'ban-khong-co-ton',
            cols: [{ k: 'code', label: 'Mã cha', get: (r) => r.code }, { k: 'name', label: 'Tên', get: (r) => r.name, cls: 'wrap' }, { k: 'group', label: 'Nhóm', get: (r) => r.group },
              { k: 'rev', label: 'Doanh thu', num: true, get: (r) => r.rev, fmt: U.vnd }, { k: 'sold', label: 'SL', num: true, get: (r) => r.sold, fmt: U.int }, { k: 'skus', label: 'Số mã hàng', num: true, get: (r) => r.skus }],
          }).el));
      }
    };
    draw();
    return root;
  };
})();
