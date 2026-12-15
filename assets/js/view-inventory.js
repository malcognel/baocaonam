/* Trang Tồn kho & cảnh báo nhập hàng.
 * Luồng xem: chọn kênh bán → chọn nhóm hàng (danh sách bên trái) → xem các mã cha cần nhập của nhóm (bên phải) → bấm dòng để xem biến thể và lý do. */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;

  let fCh = 7, fGroup = 'top', fSt = 'need';
  const openRows = new Set();
  const showAllKids = new Set();
  const ST_ORDER = ['out', 'crit', 'warn', 'part', 'ok', 'over', 'slow', 'low'];
  const ST_COL = { out: '#f0527a', crit: '#f97316', warn: '#e6b800', part: '#7fb4e8', ok: '#22c55e', over: '#6366f1', slow: '#a3a8c7', low: '#cbd5e1' };
  const NEED = ['out', 'crit', 'warn', 'part'];
  const NEED_KID = ['out', 'crit', 'warn'];
  const CH_TABS = [[7, 'Tất cả kênh'], [1, 'Offline Hội An'], [2, 'Ký gửi'], [4, 'Online']];
  const stTag = (s) => h('span', { class: 'tg ' + C.STATUS[s].cls }, C.STATUS[s].label);
  // nhãn mã cha: 'out' = phần lớn nhu cầu đã hết hàng
  const pTag = (p) => h('span', { class: 'tg ' + C.STATUS[p.status].cls }, p.status === 'out' ? (p.stock <= 0 ? 'Hết hàng' : 'Hết phần lớn') : C.STATUS[p.status].label);
  const coverTxt = (v) => (v === null || v === undefined ? '' : v === Infinity ? '∞' : U.int(v));
  const needOf = (R) => R.list.filter((p) => NEED.includes(p.status));
  /* bộ lọc: từ khóa chung (vd "áo thun") + hạng ABC + đủ bán + giá trị đề xuất */
  let fq = '', fAbc = 'all', fCov = 'all', fMinVal = '';
  const BUCKETS = [['out', 'Hết hàng'], ['d15', '< 15 ngày'], ['d30', '15–30 ngày'], ['d60', '30–60 ngày'], ['d90', '60–90 ngày'], ['d180', '90–180 ngày'], ['dmax', '> 180 ngày'], ['nosale', 'Không bán']];
  const bucketOf = (p) => (p.stock <= 0 ? 'out' : !(p.v > 0) ? 'nosale' : p.cover < 15 ? 'd15' : p.cover < 30 ? 'd30' : p.cover < 60 ? 'd60' : p.cover < 90 ? 'd90' : p.cover < 180 ? 'd180' : 'dmax');
  const isFilt = () => fq || fAbc !== 'all' || fCov !== 'all' || fMinVal !== '';
  /** Danh sách mã cha theo bộ lọc. Có từ khóa thì tìm trong mọi mã cha (kể cả đủ hàng), không thì chỉ lấy mã cần nhập. */
  const baseOf = (R, qSet) => (qSet ? R.list.filter((p) => qSet.has(p.code)) : needOf(R))
    .filter((p) => (fAbc === 'all' || p._class === fAbc) && (fCov === 'all' || bucketOf(p) === fCov) && (fMinVal === '' || p.sugValue >= Number(fMinVal) * 1e6));
  const gName = (p) => p.group || '(không nhóm)';

  /** Tên biến thể: phần màu / size trong tên */
  function variantLabel(k, p) {
    const strip = (s) => s.trim().replace(/^\((.*)\)$/, '$1').trim();
    const n = k.name || k.sku;
    if (p.name && n.startsWith(p.name)) {
      const rest = n.slice(p.name.length).replace(/^[\s\-–,/]+/, '');
      if (rest) return strip(rest);
    }
    const i = n.indexOf('(');
    if (i > 0) return strip(n.slice(i));
    return n;
  }

  /** Lý do cần nhập: câu ngắn cho dòng, câu đầy đủ cho phần mở rộng */
  function whyOf(p, st) {
    const cnt = { out: 0, crit: 0, warn: 0 };
    p.kids.forEach((k) => { if (cnt[k.status] !== undefined) cnt[k.status]++; });
    const nk = Math.max(p.nSell, cnt.out + cnt.crit + cnt.warn), na = cnt.out + cnt.crit + cnt.warn;
    const pct = (x) => Math.round(x * 100) + '%';
    const bits = [];
    if (cnt.out) bits.push(cnt.out + ' hết hàng');
    if (cnt.crit) bits.push(cnt.crit + ' sẽ hết trước khi hàng về');
    if (cnt.warn) bits.push(cnt.warn + ' sắp xuống mức an toàn');
    const short = `${na}/${nk} biến thể đang bán bị thiếu (${bits.join(', ')}) · chiếm ${pct(p.share.alert)} lượng bán`;
    const full = [];
    full.push(`Trong ${nk} biến thể đang bán, ${na} cái thiếu hàng, chiếm ${pct(p.share.alert)} lượng bán của cả mã (${pct(p.share.unc)} nằm ở biến thể đã/sắp hết trước khi hàng về).`);
    const why = { out: 'Phần lớn lượng bán của mã đang không có hàng: khẩn cấp.', crit: 'Hơn nửa lượng bán của mã sẽ hết trước khi hàng mới về: nhập gấp.', warn: 'Một phần đáng kể lượng bán của mã sắp hết: nên đặt hàng sớm.', part: 'Chỉ một số ít màu/size thiếu, phần còn lại vẫn đủ bán: không khẩn cấp, nhập bổ sung đúng các biến thể ở bảng dưới.' };
    full.push(why[p.status] || { ok: 'Đủ hàng so với tốc độ bán, chưa cần nhập.', over: 'Tồn nhiều so với tốc độ bán: không nên nhập thêm.', slow: 'Có tồn nhưng không bán trong cửa sổ tính.', low: 'Bán rất ít nên không đưa vào cảnh báo.' }[p.status] || '');
    full.push(`Cả mã bán ${U.dec1(p.v * 7)} cái/tuần, tồn ${U.int(p.stock)} cái${p.v > 0 && p.stock > 0 ? ', đủ ' + U.int(p.cover) + ' ngày' : ''}. Hàng đặt về mất ${st.leadDays} ngày, muốn đủ bán thêm ${st.coverDays} ngày, nên mỗi biến thể cần có ${st.leadDays + st.coverDays} ngày bán: số nên nhập = bán/ngày × ${st.leadDays + st.coverDays} − tồn.`);
    return { short, full };
  }

  /** Ô "mức thiếu": bao nhiêu % lượng bán của mã nằm ở biến thể thiếu hàng */
  function coverCell(p, st) {
    const pc = Math.round(p.share.alert * 100);
    const col = ST_COL[p.status];
    const na = p.kids.filter((k) => NEED_KID.includes(k.status)).length;
    return h('div', { class: 'cc', title: 'Tỷ trọng lượng bán của cả mã cha nằm ở các biến thể đã/sắp hết hàng. Càng cao càng khẩn cấp.' },
      h('div', { class: 'cb' }, h('i', { style: { width: Math.max(3, pc) + '%', background: col } })),
      h('span', null, pc + '% lượng bán thiếu'), h('small', null, na + '/' + Math.max(p.nSell, na) + ' biến thể'));
  }

  /** Xu hướng: so tốc độ bán/ngày của 1 tháng gần nhất với 6 tháng */
  function trendOf(s, wins) {
    const r1 = s[0] / wins[0].days, r6 = s[2] / wins[2].days;
    if (!(r6 > 0)) return s[0] > 0 ? { c: 'up', t: '▲', tip: 'Mới bán gần đây' } : null;
    const x = r1 / r6;
    if (x >= 1.25) return { c: 'up', t: '▲', tip: 'Tháng gần nhất bán nhanh hơn trung bình 6 tháng ' + Math.round((x - 1) * 100) + '%' };
    if (x <= 0.75) return { c: 'down', t: '▼', tip: 'Tháng gần nhất bán chậm hơn trung bình 6 tháng ' + Math.round((1 - x) * 100) + '%' };
    return { c: 'flat', t: '●', tip: 'Tốc độ bán ổn định so với 6 tháng' };
  }
  const salesCell = (s, wins) => { const tr = trendOf(s, wins); return h('div', { class: 'psl', title: 'Số lượng bán tháng mới nhất / 3 / 6 tháng gần nhất' }, s.map((x) => h('b', null, U.int(x))), tr ? h('i', { class: 'tr ' + tr.c, title: tr.tip }, tr.t) : h('i', { class: 'tr' })); };

const sCols = (g) => [['s1', V.m1(), 0, 'Số cái bán trong tháng mới nhất (tháng này, có thể chưa đủ ngày)'], ['s3', '3T', 1, 'Số cái bán trong 3 tháng gần nhất'], ['s6', '6T', 2, 'Số cái bán trong 6 tháng gần nhất']].map(([k, label, i, title]) => ({ k, label, title, num: true, get: (r) => g(r)[i], fmt: U.int }));
  const legend = () => h('div', { class: 'legend' }, V.m1() + ' = số cái bán trong tháng mới nhất (tháng này); 3T / 6T = 3 / 6 tháng gần nhất, tính cả tháng này. Tháng mới nhất chưa đủ ngày nên cột đầu thấp hơn thực tế. ', h('span', { class: 'tr up' }, '▲'), ' tháng gần nhất bán nhanh hơn trung bình 6 tháng (theo ngày), ', h('span', { class: 'tr down' }, '▼'), ' chậm hơn, ', h('span', { class: 'tr flat' }, '●'), ' ổn định.');

  function detailOf(S, p) {
    const st = S.settings;
    const w = whyOf(p, st);
    const alertKids = p.kids.filter((k) => NEED_KID.includes(k.status)).sort((a, b) => b.need - a.need || b.sold - a.sold);
    const all = showAllKids.has(p.code) || !alertKids.length;
    const kids = all ? [...p.kids].sort((a, b) => (NEED_KID.includes(b.status) - NEED_KID.includes(a.status)) || b.need - a.need || b.sold - a.sold) : alertKids;
    const box = h('div', { class: 'pd' },
      h('div', { class: 'pd-why' }, w.full.map((t) => h('div', null, t))),
      h('div', { class: 'vt' },
        h('div', { class: 'vr vh' }, h('span', null, 'Biến thể (màu / size)'), h('span', null, 'Tình trạng'), h('span', null, 'Tồn'), h('span', { title: 'Bán trong tháng mới nhất (tháng này)' }, V.m1()), h('span', { title: 'Bán trong 3 tháng gần nhất' }, '3T'), h('span', { title: 'Bán trong 6 tháng gần nhất' }, '6T'), h('span', null, 'Bán/tuần'), h('span', null, 'Đủ bán'), h('span', null, 'Nên nhập')),
        kids.map((k) => h('div', { class: 'vr', title: k.sku + ' · ' + k.name },
          h('span', { class: 'vn' }, variantLabel(k, p)), h('span', null, stTag(k.status)), h('span', { class: 'stk' }, U.int(k.stock)), h('span', null, U.int(k.s[0])), h('span', null, U.int(k.s[1])), h('span', null, U.int(k.s[2])),
          h('span', null, k.v ? U.dec1(k.v * 7) : '–'), h('span', null, k.v > 0 ? (k.stock > 0 ? U.int(k.cover) + ' ngày' : 'hết') : ''), h('b', null, k.need ? U.int(k.need) : ''))), (() => { const sm = (f) => kids.reduce((a, k) => a + f(k), 0); return h('div', { class: 'vr vf' }, h('span', { class: 'vn' }, 'Tổng cộng'), h('span'), h('span', { class: 'stk' }, U.int(sm((k) => k.stock))), h('span', null, U.int(sm((k) => k.s[0]))), h('span', null, U.int(sm((k) => k.s[1]))), h('span', null, U.int(sm((k) => k.s[2]))), h('span', null, U.dec1(sm((k) => k.v) * 7)), h('span'), h('b', null, U.int(sm((k) => k.need)))); })()),
      h('div', { class: 'pd-act' },
        p.kids.length > alertKids.length ? h('button', { class: 'btn', onclick: (e) => { e.stopPropagation(); if (all) showAllKids.delete(p.code); else showAllKids.add(p.code); S.renderInv(); } }, all ? 'Chỉ xem biến thể cần nhập' : `Xem cả ${p.kids.length} biến thể`) : null,
        h('button', { class: 'btn', onclick: (e) => { e.stopPropagation(); V.openProduct(S, p.code); } }, 'Lịch sử bán')));
    return box;
  }

  function productRow(S, p, showGroup, rank) {
    const st = S.settings;
    const open = openRows.has(p.code);
    const w = whyOf(p, st);
    return h('div', { class: 'prw' + (open ? ' open' : '') },
      h('div', { class: 'prow', style: { borderLeftColor: ST_COL[p.status] }, onclick: () => { if (open) openRows.delete(p.code); else openRows.add(p.code); S.renderInv(); } },
        h('div', { class: 'pn' }, rank ? h('span', { class: 'rk' }, rank) : null, h('span', { class: 'chev' }, open ? '▾' : '▸'),
          h('div', null, h('div', { class: 'pt' }, p.name), h('div', { class: 'ps' }, h('b', null, p.code), showGroup ? ' · ' + gName(p) : '', ' · ', w.short))),
        h('div', { class: 'pst' }, pTag(p)),
        coverCell(p, st),
        salesCell(p.s, S.getR(fCh).wins),
        h('div', { class: 'pneed' }, h('b', null, U.int(p.sug)), h('small', null, 'cái' + (p.sugValue ? ' ≈ ' + U.short(p.sugValue) : '')))),
      open ? detailOf(S, p) : null);
  }

  SD.views.inventory = (S) => {
    const root = h('div');
    if (!S.inv.rows.length) {
      root.append(V.banner('info', 'Chưa có dữ liệu tồn kho. Vào "Dữ liệu & Import" để tải file "Tổng hợp nhập xuất tồn kho".'));
      return root;
    }
    const st = S.settings;
    const M = S.M;
    S.renderInv = () => draw();
    const draw = () => {
      const y = window.scrollY;
      root.replaceChildren();
      const R = S.getR(fCh);
      const K = R.kpi;
      const qSet = SD.search.codes(S, fq);
      const need = baseOf(R, qSet);
      const agg = { out: 0, crit: 0, warn: 0, part: 0, sug: 0, val: 0 };
      need.forEach((p) => { if (agg[p.status] !== undefined) agg[p.status]++; agg.sug += p.sug; agg.val += p.sugValue; });

      root.append(V.banner('info', h('b', null, `Tồn kho đến ${U.dateVN(K.asOf)}. `),
        `Tốc độ bán lấy từ ${K.window.days} ngày gần nhất (${U.monthVN(K.window.from)} → ${U.monthVN(K.window.to)}, doanh thu đến ${U.dateVN(M.asOfSales)}). `,
        `Hàng về mất ${st.leadDays} ngày: mã nào còn bán được dưới ${st.leadDays} ngày là sẽ hết trước khi kịp về (nhập gấp), dưới ${st.leadDays + st.coverDays} ngày là sắp cần nhập.`));

      /* 1. kênh bán */
      const chCount = (cm) => baseOf(S.getR(cm), qSet).length;
      root.append(h('div', { class: 'tabs' }, CH_TABS.map(([cm, label]) =>
        h('button', { class: 'tab' + (fCh === cm ? ' on' : ''), onclick: () => { fCh = cm; fGroup = 'all'; fSt = 'need'; draw(); } },
          cm === 7 ? null : h('i', { style: { background: V.CH_COL[Math.log2(cm)] } }), label, h('span', { class: 'cnt' }, U.int(chCount(cm)))))));
      if (fCh !== 7) root.append(h('div', { class: 'hint', style: { margin: '-4px 0 12px 4px' } }, `Tốc độ bán chỉ tính từ kênh ${V.CH_NAME[Math.log2(fCh)]}. Tồn kho là tồn chung của các kênh, nên đây là hàng ${V.CH_NAME[Math.log2(fCh)]} bán nhanh mà tồn đang thấp. Nếu kênh khác cũng bán mã đó, xem thêm tab "Tất cả kênh".`));

      /* 1b. bộ lọc và tìm kiếm */
      const selF = (label, get, set, opts) => h('label', { class: 'sf' }, h('span', { class: 'lbl' }, label),
        h('select', { class: 'sel', onchange: (e) => { set(e.target.value); draw(); } }, opts.map(([v, t]) => h('option', { value: v, selected: String(get()) === String(v) }, t))));
      let qTimer = null;
      const hadQ = document.activeElement && document.activeElement.id === 'inv-q';
      root.append(h('div', { class: 'card sfbar' },
        h('div', { class: 'sfgrid' },
          h('label', { class: 'sf sfq' }, h('span', { class: 'lbl' }, 'Tìm kiếm (từ khóa chung)'),
            h('input', { class: 'inp', id: 'inv-q', type: 'search', placeholder: 'Từ khóa: áo thun, mã, nhóm…', value: fq, oninput: (e) => { const was = !!fq; fq = e.target.value.trim(); if (fq && !was) fGroup = 'all'; if (!fq && was) fGroup = 'top'; clearTimeout(qTimer); qTimer = setTimeout(draw, 300); } })),
          selF('Hạng ABC', () => fAbc, (v) => { fAbc = v; }, [['all', 'Tất cả'], ['A', 'A · bán chạy'], ['B', 'B · trung bình'], ['C', 'C · đuôi dài']]),
          selF('Đủ bán', () => fCov, (v) => { fCov = v; }, [['all', 'Tất cả']].concat(BUCKETS)),
          h('label', { class: 'sf' }, h('span', { class: 'lbl' }, 'Đề xuất nhập ≥ (triệu đ)'), h('input', { class: 'inp', type: 'number', min: '0', step: '1', placeholder: '0', value: fMinVal, onchange: (e) => { fMinVal = e.target.value.trim(); draw(); } }))),
        h('div', { class: 'sfsum' },
          h('span', null, h('b', null, U.int(need.length)), fq ? ' mã cha khớp "' + fq + '" (tìm trong cả mã đủ hàng và tồn dư)' : ' mã cha cần nhập' + (isFilt() ? ' sau khi lọc' : '')),
          fq && need.length > 1 ? h('button', { class: 'btn', onclick: () => SD.search.pickKeyword(S, fq, need) }, U.ico('chart'), ' Xem chung ' + U.int(need.length) + ' mã') : null,
          isFilt() ? h('button', { class: 'btn', onclick: () => { fq = ''; fAbc = 'all'; fCov = 'all'; fMinVal = ''; fGroup = 'top'; draw(); } }, U.ico('close'), ' Bỏ lọc') : null)));
      if (hadQ) requestAnimationFrame(() => { const el = document.getElementById('inv-q'); if (el) { el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n); } catch (e) { /* bỏ qua */ } } });

      /* 2. tổng quan một dòng */
      root.append(h('div', { class: 'card sumcard' },
        h('div', { class: 'big' }, h('b', null, U.int(need.length)), fq ? ' mã cha khớp từ khóa' : ' mã cha cần nhập', h('span', { class: 'sub' }, ` · ${U.int(agg.sug)} cái · ≈ ${U.short(agg.val)} (giá vốn)`)),
        h('div', { class: 'pills' },
          [['out', 'hết hàng / hết phần lớn'], ['crit', 'nhập gấp'], ['warn', 'sắp cần nhập'], ['part', 'thiếu vài màu/size']].map(([s, l]) => h('span', { class: 'tg ' + C.STATUS[s].cls }, `${U.int(agg[s] || 0)} ${l}`)),
          h('span', { class: 'mute', style: { marginLeft: '8px' } }, `Giá trị tồn ${U.short(K.value)} · ${U.int(K.stock)} cái`))));

      /* 3. nhóm hàng (trái) + mã cha của nhóm (phải) */
      const byGroup = {};
      need.forEach((p) => {
        const o = (byGroup[gName(p)] = byGroup[gName(p)] || { g: gName(p), n: 0, out: 0, crit: 0, warn: 0, part: 0, sug: 0, val: 0 });
        o.n++; o[p.status]++; o.sug += p.sug; o.val += p.sugValue;
      });
      // doanh thu cả năm (năm của tháng dữ liệu mới nhất) theo nhóm, đúng kênh đang chọn: nhóm bán chạy xếp trên
      const yr = (M.lastMonth || '').slice(0, 4);
      const chRev = (F) => (fCh === 7 ? F.r : (fCh & 1 ? F.c[1] : 0) + (fCh & 2 ? F.c[3] : 0) + (fCh & 4 ? F.c[5] : 0));
      const parentRev = {};
      M.months.filter((m) => m.slice(0, 4) === yr).forEach((m) => M.byMonth[m].forEach((F) => { parentRev[F.parent] = (parentRev[F.parent] || 0) + chRev(F); }));
      const groupRev = {};
      R.list.forEach((p) => { groupRev[gName(p)] = (groupRev[gName(p)] || 0) + (parentRev[p.code] || 0); });
      Object.values(byGroup).forEach((o) => { o.rev = groupRev[o.g] || 0; });
      const gList = Object.values(byGroup).sort((a, b) => b.rev - a.rev || b.n - a.n);
      if (fGroup !== 'all' && fGroup !== 'top' && !byGroup[fGroup]) fGroup = 'top';

      // Top 10 mã cha cần nhập gấp (hết hàng / nhập gấp): gấp nhất trước, cùng mức thì bán chạy năm nay trước
      const urgentL = need.filter((p) => p.status === 'out' || p.status === 'crit').sort((a, b) => C.SEV[a.status] - C.SEV[b.status] || (parentRev[b.code] || 0) - (parentRev[a.code] || 0));
      const top10 = urgentL.slice(0, 10);
      const topO = { n: top10.length, out: 0, crit: 0, warn: 0, part: 0, sug: 0, val: 0 };
      top10.forEach((p) => { topO[p.status]++; topO.sug += p.sug; topO.val += p.sugValue; });
      const gItem = (key, label, o) => {
        const tot = Math.max(1, o.n);
        return h('div', { class: 'gi' + (fGroup === key ? ' on' : ''), onclick: () => { fGroup = key; fSt = 'need'; draw(); } },
          h('div', { class: 'gt' }, h('b', null, label), h('span', { class: 'cnt' }, U.int(o.n))),
          h('div', { class: 'gbar' }, ['out', 'crit', 'warn', 'part'].map((s) => o[s] ? h('i', { style: { width: (o[s] / tot) * 100 + '%', background: ST_COL[s] } }) : null)),
          h('div', { class: 'gs' }, `${U.int(o.sug)} cái · ≈ ${U.short(o.val)}`), o.rev !== undefined ? h('div', { class: 'gs' }, `Bán năm ${yr}: ${U.short(o.rev)}`) : null);
      };
      const left = h('div', { class: 'glist card' },
        h('div', { class: 'gh' }, 'Nhóm hàng cần nhập', h('div', { class: 'hint', style: { margin: '2px 0 0', fontWeight: 400 } }, `Các nhóm bên dưới xếp theo doanh thu năm ${yr}, bán chạy nhất trên cùng`)),
        gItem('top', [U.ico('fire'), ' Top 10 nhập gấp'], topO),
        gItem('all', 'Tất cả nhóm', { n: need.length, out: agg.out, crit: agg.crit, warn: agg.warn, part: agg.part, sug: agg.sug, val: agg.val }),
        gList.map((o) => gItem(o.g, o.g, o)));

      const isAllG = fGroup === 'all' || fGroup === 'top';
      const inG = need.filter((p) => fGroup === 'all' || gName(p) === fGroup);
      const cntSt = (s) => inG.filter((p) => s === 'need' || p.status === s).length;
      const rowsP = inG.filter((p) => fSt === 'need' || p.status === fSt).sort((a, b) => C.SEV[a.status] - C.SEV[b.status] || b.sugValue - a.sugValue);
      const sg = fGroup === 'all' ? { n: need.length, sug: agg.sug, val: agg.val } : byGroup[fGroup];
      let right;
      if (fGroup === 'top') {
        const gOrder = [];
        top10.forEach((p) => { if (!gOrder.includes(gName(p))) gOrder.push(gName(p)); });
        const tsum = top10.reduce((a, p) => ({ sug: a.sug + p.sug, val: a.val + p.sugValue }), { sug: 0, val: 0 });
        right = h('div', { class: 'card gright' },
          h('div', { class: 'gh2' }, h('div', null, h('h3', null, 'Top 10 mã cha cần nhập gấp'),
            h('div', { class: 'hint', style: { margin: 0 } }, top10.length
              ? `Chỉ tính mã hết hàng hoặc nhập gấp (${U.int(urgentL.length)} mã trong tất cả). Xếp theo mức khẩn cấp, cùng mức thì mã bán chạy năm ${yr} trước, rồi gom theo nhóm. Tổng nên nhập ${U.int(tsum.sug)} cái · ≈ ${U.short(tsum.val)}. Bấm vào dòng để xem lý do.`
              : 'Không có mã cha nào hết hàng hoặc cần nhập gấp.'))),
          top10.length ? h('div', { class: 'ptab' }, legend(),
            h('div', { class: 'prow ph' }, h('div', { class: 'pn' }, 'Mã cha · lý do'), h('div', { class: 'pst' }, 'Tình trạng'), h('div', { class: 'cc' }, 'Mức thiếu'), h('div', { class: 'psl', title: 'Số lượng bán: tháng mới nhất / 3 / 6 tháng gần nhất' }, h('b', null, V.m1()), h('b', null, '3T'), h('b', null, '6T'), h('i', { class: 'tr' })), h('div', { class: 'pneed' }, 'Nên nhập')),
            gOrder.map((g) => [
              h('div', { class: 'grp-h' }, h('b', null, g), h('span', null, `${top10.filter((p) => gName(p) === g).length} mã · bán năm ${yr}: ${U.short(groupRev[g] || 0)}`)),
              top10.filter((p) => gName(p) === g).map((p) => productRow(S, p, false, top10.indexOf(p) + 1)),
            ])) : h('div', { class: 'empty' }, 'Không có mã nào cần nhập gấp.'));
      } else right = h('div', { class: 'card gright' },
        h('div', { class: 'gh2' },
          h('div', null, h('h3', null, fGroup === 'all' ? 'Tất cả nhóm' : fGroup), h('div', { class: 'hint', style: { margin: 0 } }, sg ? `${U.int(sg.n)} mã cha · nên nhập ${U.int(sg.sug)} cái · ≈ ${U.short(sg.val)}. Bấm vào một dòng để xem lý do và các biến thể cần nhập.` : '')),
          h('span', { class: 'sp' }),
          [['need', 'Tất cả'], ['out', 'Hết hàng'], ['crit', 'Nhập gấp'], ['warn', 'Sắp cần'], ['part', 'Thiếu vài màu']].map(([s, l]) =>
            h('span', { class: 'chip ' + (fSt === s ? 'on' : ''), onclick: () => { fSt = s; draw(); } }, s !== 'need' ? h('i', { style: { background: ST_COL[s] } }) : null, `${l} (${cntSt(s)})`))),
        need.length ? h('div', { class: 'ptab' }, legend(),
          h('div', { class: 'prow ph' }, h('div', { class: 'pn' }, 'Mã cha · lý do'), h('div', { class: 'pst' }, 'Tình trạng'), h('div', { class: 'cc' }, 'Mức thiếu'), h('div', { class: 'psl', title: 'Số lượng bán: tháng mới nhất / 3 / 6 tháng gần nhất' }, h('b', null, V.m1()), h('b', null, '3T'), h('b', null, '6T'), h('i', { class: 'tr' })), h('div', { class: 'pneed' }, 'Nên nhập')),
          rowsP.length ? rowsP.map((p) => productRow(S, p, fGroup === 'all')) : h('div', { class: 'empty' }, 'Không có mã nào ở mức này.'))
          : h('div', { class: 'empty' }, 'Không có mã cha nào cần nhập theo cài đặt hiện tại.'));
      root.append(h('div', { class: 'mdl' }, left, right));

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
      const dead = R.list.filter((p) => (p.status === 'over' || p.status === 'slow') && (isAllG || (p.group || '(không nhóm)') === fGroup));
      root.append(h('details', { class: 'card', style: { marginBottom: '14px' } },
        h('summary', null, `Tồn dư và không bán (${U.int(dead.length)} mã cha${isAllG ? '' : ' trong nhóm ' + fGroup})`),
        h('div', { class: 'hint', style: { margin: '8px 0 10px' } }, 'Hàng nằm kho nhiều so với tốc độ bán, hoặc có tồn mà không bán trong cửa sổ tính. Không nên nhập thêm.'),
        U.dataTable({
          rows: dead, sort: { k: 'value', dir: 'desc' }, pageSize: 10, csv: 'ton-du-' + K.asOf,
          search: (p) => p.code + ' ' + p.name + ' ' + p.group, searchPh: 'Tìm mã cha, tên, nhóm…', onRow: (p) => V.openProduct(S, p.code),
          cols: [
            { k: 'st', label: 'Tình trạng', get: (p) => C.SEV[p.status], fmt: (_, p) => pTag(p) },
            { k: 'code', label: 'Mã cha', get: (p) => p.code }, { k: 'name', label: 'Tên', get: (p) => p.name, cls: 'wrap' }, { k: 'group', label: 'Nhóm', get: (p) => p.group },
            ...sCols((p) => p.s),
            { k: 'stock', label: 'Tồn', num: true, cls: 'stk', get: (p) => p.stock, fmt: U.int },
            { k: 'cover', label: 'Đủ bán (ngày)', num: true, get: (p) => (p.v > 0 ? p.cover : null), fmt: coverTxt },
            { k: 'value', label: 'Giá trị tồn', num: true, get: (p) => p.value, fmt: U.short },
          ],
        }).el));

      /* bảng đầy đủ kiểu Excel (giữ cho ai cần) */
      const rows = R.list.filter((p) => isAllG || (p.group || '(không nhóm)') === fGroup);
      const kidTable = (p) => h('div', { class: 'kidwrap' }, h('table', { class: 't kid' },
        h('thead', null, h('tr', null, ['Mã hàng', 'Tên', 'Tồn', V.m1(), '3T', '6T', 'Bán ' + K.window.days + 'n', 'Bán/tuần', 'Ngày tồn', 'Hết hàng dự kiến', 'Trạng thái', 'Nên nhập'].map((x, i) => h('th', { class: i > 1 ? 'num' : '' }, x)))),
        h('tbody', null, p.kids.map((k) => h('tr', null,
          h('td', null, k.sku, k.missingInInv ? h('span', { class: 'tg st-low', style: { marginLeft: '6px' }, title: 'Có bán nhưng không có trong file tồn' }, 'không có trong tồn') : null),
          h('td', { class: 'wrap' }, k.name), h('td', { class: 'num stk' }, U.int(k.stock)), h('td', { class: 'num' }, U.int(k.s[0])), h('td', { class: 'num' }, U.int(k.s[1])), h('td', { class: 'num' }, U.int(k.s[2])), h('td', { class: 'num' }, U.int(k.sold)),
          h('td', { class: 'num' }, k.v ? U.dec1(k.v * 7) : '–'), h('td', { class: 'num' }, coverTxt(k.v > 0 ? k.cover : null)),
          h('td', { class: 'num' }, k.stockoutDate ? U.dateVN(k.stockoutDate) : ''), h('td', { class: 'num' }, stTag(k.status)), h('td', { class: 'num' }, k.need ? h('b', null, U.int(k.need)) : '')))),
        (() => { const sm = (f) => p.kids.reduce((a, k) => a + f(k), 0); return h('tfoot', null, h('tr', null, h('td', null, 'Tổng cộng'), h('td', null), h('td', { class: 'num stk' }, U.int(sm((k) => k.stock))), h('td', { class: 'num' }, U.int(sm((k) => k.s[0]))), h('td', { class: 'num' }, U.int(sm((k) => k.s[1]))), h('td', { class: 'num' }, U.int(sm((k) => k.s[2]))), h('td', { class: 'num' }, U.int(sm((k) => k.sold))), h('td', { class: 'num' }, U.dec1(sm((k) => k.v) * 7)), h('td'), h('td'), h('td'), h('td', { class: 'num' }, U.int(sm((k) => k.need))))); })()));
      root.append(h('details', { class: 'card', style: { marginBottom: '14px' } },
        h('summary', null, `Bảng đầy đủ tất cả mã cha (${U.int(rows.length)} mã) — dạng bảng Excel`),
        h('div', { style: { marginTop: '10px' } }, U.dataTable({
          rows, sort: { k: 'urg', dir: 'desc' }, pageSize: 25, csv: 'bang-ton-kho-' + K.asOf,
          search: (p) => p.code + ' ' + p.name + ' ' + p.group + ' ' + p.supplier, searchPh: 'Tìm mã cha, tên, nhóm, nhà cung cấp…',
          expand: kidTable, rowId: (p) => p.code, canExpand: () => true, onRow: (p) => V.openProduct(S, p.code),
          cols: [
            { k: 'urg', label: 'Mức', get: (p) => 10 - C.SEV[p.status], val: (p) => (10 - C.SEV[p.status]) * 1e9 + p.rev, fmt: (_, p) => pTag(p) },
            { k: 'code', label: 'Mã cha', get: (p) => p.code },
            { k: 'name', label: 'Tên', get: (p) => p.name, cls: 'wrap' },
            { k: 'group', label: 'Nhóm', get: (p) => p.group },
            { k: 'abc', label: 'ABC', get: (p) => p._class, fmt: (v) => h('span', { class: 'tg abc-' + v }, v) },
            ...sCols((p) => p.s),
            { k: 'sold', label: 'Đã bán ' + K.window.days + 'n', num: true, get: (p) => p.sold, fmt: U.int },
            { k: 'v', label: 'Bán/tuần', num: true, get: (p) => p.v * 7, fmt: (v) => (v ? U.dec1(v) : '–') },
            { k: 'stock', label: 'Tồn', num: true, cls: 'stk', get: (p) => p.stock, fmt: U.int },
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
              ...sCols((r) => r.s), { k: 'rev', label: 'Doanh thu', num: true, get: (r) => r.rev, fmt: U.vnd }, { k: 'sold', label: 'SL', num: true, get: (r) => r.sold, fmt: U.int }, { k: 'skus', label: 'Số mã hàng', num: true, get: (r) => r.skus }],
          }).el));
      }
      if (y > 0) requestAnimationFrame(() => window.scrollTo(0, y));
    };
    draw();
    return root;
  };
})();
