/* Bán hàng hằng ngày: gộp file đơn hàng KiotViet (đơn sàn) và mshopkeeper (đơn chat, website) rồi báo cáo.
   Chỉ giữ các cột cần cho báo cáo; tên, điện thoại, địa chỉ khách không được đọc vào dữ liệu lưu. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  /* ================= đọc file ================= */
  const clean = (v) => (v === null || v === undefined ? '' : String(v).trim());
  const num = (v) => {
    if (typeof v === 'number') return v;
    const n = Number(clean(v).replace(/[.\s]/g, '').replace(',', '.'));
    return isFinite(n) ? n : 0;
  };
  const pad = (n) => String(n).padStart(2, '0');
  /* ngày giờ trong Excel là số serial; bản chữ thì dạng dd/mm/yyyy hh:mm. Trả 'YYYY-MM-DDTHH:mm' */
  function stamp(v) {
    if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400) * 1000).toISOString().slice(0, 16);
    const s = clean(v);
    let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(s);
    if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}T${pad(m[4] || 0)}:${m[5] || '00'}`;
    m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?/.exec(s);
    return m ? m[1] + 'T' + (m[2] || '00:00') : '';
  }
  const CHANNEL_NAMES = { shopee: 'Shopee', tiktok: 'TikTok', 'tiktok shop': 'TikTok', lazada: 'Lazada', facebook: 'Facebook', zalo: 'Zalo', instagram: 'Instagram', website: 'Website' };
  const channel = (v) => CHANNEL_NAMES[clean(v).toLowerCase()] || clean(v) || 'Không ghi kênh';

  const FORMATS = [
    { src: 'KiotViet', need: ['Mã đặt hàng', 'Thời gian', 'Đối tác giao hàng', 'Mã hàng', 'Tên hàng', 'Số lượng', 'Đơn giá', 'Giảm giá', 'Giá bán', 'Thành tiền'],
      id: 'Mã đặt hàng',
      order: (r) => ({ t: stamp(r('Thời gian')), ch: channel(r('Đối tác giao hàng')), st: clean(r('Trạng thái')), voucher: num(r('Giảm giá phiếu đặt')) }),
      /* KiotViet ghi giảm giá trên 1 sản phẩm */
      line: (r) => { const q = num(r('Số lượng')), price = num(r('Đơn giá')); return { sku: clean(r('Mã hàng')), name: clean(r('Tên hàng')), q, price, gross: price * q, disc: num(r('Giảm giá')) * q, unit: num(r('Giá bán')), total: num(r('Thành tiền')) }; } },
    { src: 'mshopkeeper', need: ['Ngày', 'Số HĐ', 'Mã SKU', 'Tên hàng hóa', 'Số lượng', 'Đơn giá', 'Tiền hàng', 'Khuyến mại', 'Tổng', 'Kênh bán hàng'],
      id: 'Số HĐ',
      order: (r) => ({ t: stamp(r('Ngày')), ch: channel(r('Kênh bán hàng')), st: clean(r('Trạng thái')), voucher: 0 }),
      /* mshopkeeper ghi khuyến mại cho cả dòng */
      line: (r) => { const q = num(r('Số lượng')), total = num(r('Tổng')); return { sku: clean(r('Mã SKU')), name: clean(r('Tên hàng hóa')), q, price: num(r('Đơn giá')), gross: num(r('Tiền hàng')), disc: num(r('Khuyến mại')), unit: q ? total / q : 0, total }; } },
  ];

  /* rows: mảng các dòng của sheet đầu tiên. Trả { src, orders, nLines } */
  function parse(rows) {
    for (const f of FORMATS) {
      const hi = rows.slice(0, 15).findIndex((r) => { const h = (r || []).map(clean); return f.need.every((c) => h.includes(c)); });
      if (hi < 0) continue;
      const head = rows[hi].map(clean);
      const at = {};
      head.forEach((c, i) => { if (!(c in at)) at[c] = i; });
      const orders = {};
      let nLines = 0;
      for (const row of rows.slice(hi + 1)) {
        const r = (c) => (at[c] === undefined ? null : row[at[c]]);
        const id = clean(r(f.id));
        const sku = clean(r(f.src === 'KiotViet' ? 'Mã hàng' : 'Mã SKU'));
        if (!id || !sku) continue; // dòng tổng cuối file
        const key = f.src + ':' + id;
        const o = orders[key] || (orders[key] = Object.assign({ src: f.src, id, lines: [] }, f.order(r)));
        if (!o.t) continue;
        o.lines.push(f.line(r));
        nLines++;
      }
      return { src: f.src, orders, nLines };
    }
    throw new Error('Không nhận ra mẫu file. Cần file chi tiết đặt hàng của KiotViet hoặc thống kê hàng hóa theo đơn hàng của mshopkeeper.');
  }

  /* mỗi dòng hàng kèm thông tin đơn; giảm giá trên phiếu được chia cho các dòng theo thành tiền */
  function flatten(orders) {
    const out = [];
    for (const [key, o] of Object.entries(orders)) {
      const sum = o.lines.reduce((a, l) => a + l.total, 0);
      o.lines.forEach((l) => {
        const share = sum ? (o.voucher * l.total) / sum : 0;
        out.push(Object.assign({ key, id: o.id, src: o.src, d: o.t.slice(0, 10), time: o.t.slice(11), ch: o.ch, st: o.st, voucher: share, net: l.total - share }, l));
      });
    }
    return out;
  }
  const isCancel = (st) => /hủy|huỷ|hoàn trả|trả hàng/i.test(st);
  const isDraft = (st) => /tạm/i.test(st);

  /* File xuất mỗi lần là của cả tháng: bỏ hết đơn cùng nguồn trong (các) tháng có trong file rồi nhận đơn của file,
     để đơn đã hủy hoặc đã xóa không còn sót lại. done: nguồn + tháng đã thay trong cùng lượt nhập (file bị tách đôi). */
  function replaceMonths(orders, incoming, done) {
    const scope = (o) => o.src + ':' + o.t.slice(0, 7);
    const covered = new Set(Object.values(incoming).filter((o) => o.t).map(scope).filter((s) => !done.has(s)));
    const next = {}, old = [];
    for (const [k, o] of Object.entries(orders)) {
      if (o.t && covered.has(scope(o))) old.push(Object.assign({ key: k }, o));
      else next[k] = o;
    }
    Object.assign(next, incoming);
    const last = (list) => list.reduce((a, o) => (o.t.slice(0, 10) > a ? o.t.slice(0, 10) : a), '');
    return {
      orders: next, scopes: [...covered], old: old.length,
      removed: old.filter((o) => !incoming[o.key]).map((o) => o.id),
      lastOld: last(old), lastNew: last(Object.values(incoming).filter((o) => o.t && covered.has(scope(o)))),
    };
  }

  SD.daily = { parse, flatten, replaceMonths, stamp, isCancel, isDraft };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.daily;
  if (!root.document) return;

  /* ================= trang báo cáo ================= */
  const { h } = SD.u;
  const U = SD.u;
  const V = SD.vc;
  const D = SD.data;

  const COLORS = { Shopee: '#ffb26b', Facebook: '#7a6cff', Website: '#3fc1c9', Zalo: '#ec5fb4', Instagram: '#a78bfa', TikTok: '#34c27a' };
  const color = (c) => COLORS[c] || '#a3a8c7';
  const gap = { marginTop: '14px' };
  const flt = { preset: 'month', from: null, to: null, ch: 'all', st: 'live' };
  const STATUS = { live: ['Trừ đơn hủy', (l) => !isCancel(l.st)], sure: ['Trừ đơn hủy và đơn tạm', (l) => !isCancel(l.st) && !isDraft(l.st)], done: ['Chỉ đơn hoàn thành', (l) => /hoàn thành/i.test(l.st)], draft: ['Chỉ đơn tạm', (l) => isDraft(l.st)], all: ['Tất cả', () => true] };
  let store = null, note = null;

  const sum = (list, k) => list.reduce((a, x) => a + x[k], 0);
  const orderCount = (list) => new Set(list.map((l) => l.key)).size;
  const group = (list, keyFn) => {
    const m = new Map();
    list.forEach((l) => { const k = keyFn(l); if (!m.has(k)) m.set(k, []); m.get(k).push(l); });
    return [...m.entries()].map(([key, ls]) => ({ key, ls, orders: orderCount(ls), q: sum(ls, 'q'), gross: sum(ls, 'gross'), disc: sum(ls, 'disc') + sum(ls, 'voucher'), net: sum(ls, 'net') }));
  };

  const detailCard = (list) => V.card('Chi tiết đơn hàng', 'Mỗi dòng là một sản phẩm trong đơn. "Giảm trên phiếu" chỉ KiotViet có, được chia theo thành tiền.', U.dataTable({
    rows: list, sort: { k: 'when', dir: 'desc' }, pageSize: 30, csv: 'chi-tiet-don-hang', search: (r) => [r.id, r.sku, r.name, r.ch, r.st].join(' '), searchPh: 'Tìm mã đơn, SKU, tên…',
    cols: [
      { k: 'id', label: 'Mã đơn', get: (r) => r.id },
      { k: 'when', label: 'Ngày', get: (r) => r.d + ' ' + r.time, fmt: (v, r) => U.dateVN(r.d) },
      { k: 'time', label: 'Giờ', get: (r) => r.time },
      { k: 'ch', label: 'Kênh bán', get: (r) => r.ch },
      { k: 'src', label: 'Nguồn', get: (r) => r.src },
      { k: 'st', label: 'Trạng thái', get: (r) => r.st },
      { k: 'sku', label: 'Mã SKU', get: (r) => r.sku },
      { k: 'name', label: 'Tên sản phẩm', get: (r) => r.name, cls: 'wrap' },
      { k: 'q', label: 'SL', num: true, get: (r) => r.q, fmt: U.int },
      { k: 'price', label: 'Đơn giá', num: true, sum: false, get: (r) => r.price, fmt: U.vnd },
      { k: 'gross', label: 'Tiền hàng', num: true, get: (r) => r.gross, fmt: U.vnd },
      { k: 'disc', label: 'Giảm giá', num: true, get: (r) => r.disc, fmt: U.vnd },
      { k: 'unit', label: 'Giá bán', num: true, sum: false, get: (r) => r.unit, fmt: U.vnd },
      { k: 'total', label: 'Thành tiền', num: true, get: (r) => r.total, fmt: U.vnd },
      { k: 'voucher', label: 'Giảm trên phiếu', num: true, sum: true, get: (r) => Math.round(r.voucher), fmt: U.vnd },
      { k: 'net', label: 'Doanh thu', num: true, get: (r) => Math.round(r.net), fmt: U.vnd },
    ],
  }).el);

  async function importFiles(files, redraw) {
    const messages = [];
    const next = { orders: Object.assign({}, store.orders), files: store.files.slice(), updatedAt: new Date().toISOString() };
    const done = new Set();
    for (const file of files) {
      try {
        const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
        const res = parse(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: null, blankrows: false }));
        const n = Object.keys(res.orders).length;
        const added = Object.keys(res.orders).filter((k) => !next.orders[k]).length;
        const r = replaceMonths(next.orders, res.orders, done);
        /* chặn nhầm file: mất nhiều đơn hoặc file cũ hơn dữ liệu đang có */
        const why = [];
        if (r.removed.length > r.old * 0.2) why.push(`sẽ bỏ ${r.removed.length}/${r.old} đơn đang có`);
        if (r.lastNew < r.lastOld) why.push(`đơn mới nhất trong file là ${U.dateVN(r.lastNew)}, cũ hơn dữ liệu đang có (${U.dateVN(r.lastOld)})`);
        if (why.length && !confirm(`${file.name}: ${why.join('; ')}. File này có đúng là bản xuất đủ cả tháng mới nhất không? Bấm OK để thay dữ liệu.`)) {
          messages.push(['warn', `${file.name}: đã bỏ qua, dữ liệu giữ nguyên.`]);
          continue;
        }
        next.orders = r.orders;
        r.scopes.forEach((x) => done.add(x));
        next.files.push({ name: file.name, src: res.src, orders: n, lines: res.nLines, at: next.updatedAt });
        const gone = r.removed.length ? ` Bỏ ${r.removed.length} đơn không còn trong file: ${r.removed.slice(0, 10).join(', ')}${r.removed.length > 10 ? '…' : ''}.` : '';
        messages.push(['info', `${res.src}: đọc ${n} đơn, ${res.nLines} dòng hàng (${added} đơn mới, ${n - added} đơn đã có).${gone}`]);
      } catch (e) { console.warn(e); messages.push(['warn', `${file.name}: ${e.message}`]); }
    }
    try { await D.saveOrders(next); store = next; } catch (e) { messages.push(['warn', 'Không lưu được trên máy này: ' + e.message]); }
    note = messages;
    redraw();
  }

  SD.views = SD.views || {};
  /* kind: overview | products | orders | import */
  const page = (kind) => () => {
    const rootEl = h('div');
    const draw = () => {
      U.destroyCharts();
      rootEl.replaceChildren();
      if (kind === 'import') {
        const input = h('input', { type: 'file', accept: '.xlsx,.xls,.csv', multiple: true, style: { display: 'none' }, onchange: (e) => importFiles([...e.target.files], draw) });
        const drop = h('div', { class: 'drop', onclick: () => input.click(),
          ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'),
          ondrop: (e) => { e.preventDefault(); drop.classList.remove('over'); importFiles([...e.dataTransfer.files], draw); } },
          h('b', null, 'Chọn hoặc kéo thả file Excel đơn hàng'), h('div', { class: 'mute' }, 'KiotViet (chi tiết đặt hàng) và mshopkeeper (hàng hóa theo đơn hàng). Chọn được nhiều file một lần.'));
        const clear = Object.keys(store.orders).length ? h('button', { class: 'btn', onclick: async () => {
          if (!confirm('Xóa toàn bộ đơn hàng đã nhập trên máy này? Muốn có lại phải nhập lại file.')) return;
          store = { orders: {}, files: [], updatedAt: null }; note = null; await D.saveOrders(store); draw();
        } }, U.ico('close'), ' Xóa dữ liệu đã nhập') : null;
        rootEl.append(V.card('Nhập đơn hàng', 'Mỗi lần nhập file xuất đủ cả tháng: đơn cùng nguồn trong tháng đó được thay bằng file mới. Dữ liệu lưu trên máy này, chưa đồng bộ cho máy khác. Không lưu tên, số điện thoại, địa chỉ khách.', h('div', null, drop, input), clear));
        (note || []).forEach(([kind, text]) => rootEl.append(h('div', { style: gap }, V.banner(kind, text))));
        return;
      }

      const all = flatten(store.orders);
      if (!all.length) { rootEl.append(V.banner('info', h('span', null, 'Chưa có đơn hàng nào. ', h('a', { href: '#d-import' }, 'Nhập đơn hàng')))); return; }
      const days = [...new Set(all.map((l) => l.d))].sort();
      const last = days[days.length - 1];
      if (flt.preset === 'day') { flt.from = flt.to = last; }
      if (flt.preset === 'week') { flt.to = last; flt.from = new Date(Date.parse(last + 'T12:00:00Z') - 6 * 86400000).toISOString().slice(0, 10); }
      if (flt.preset === 'month') { flt.from = last.slice(0, 8) + '01'; flt.to = last; }
      if (flt.preset === 'all') { flt.from = days[0]; flt.to = last; }
      const channels = group(all, (l) => l.ch).sort((a, b) => b.net - a.net).map((x) => x.key);
      if (flt.ch !== 'all' && !channels.includes(flt.ch)) flt.ch = 'all';
      const inRange = all.filter((l) => l.d >= flt.from && l.d <= flt.to && (flt.ch === 'all' || l.ch === flt.ch));
      const list = inRange.filter(STATUS[flt.st][1]);

      const dateInput = (key) => h('input', { type: 'date', class: 'inp', value: flt[key], onchange: (e) => { if (!e.target.value) return; flt.preset = 'custom'; flt[key] = e.target.value; if (flt.from > flt.to) flt[key === 'from' ? 'to' : 'from'] = e.target.value; draw(); } });
      const chip = (v, name) => h('span', { class: 'chip ' + (flt.ch === v ? 'on' : ''), onclick: () => { flt.ch = v; draw(); } }, v === 'all' ? null : h('i', { style: { background: color(v) } }), name);
      rootEl.append(h('div', { class: 'card sfbar' },
        h('div', { class: 'filters', style: { display: 'flex', marginTop: 0 } },
          h('span', { class: 'lbl' }, 'Kỳ'),
          h('select', { class: 'sel', onchange: (e) => { flt.preset = e.target.value; draw(); } },
            [['day', 'Ngày mới nhất'], ['week', '7 ngày gần nhất'], ['month', 'Tháng mới nhất'], ['all', 'Toàn bộ'], ['custom', 'Tùy chọn…']].map(([v, l]) => h('option', { value: v, selected: flt.preset === v }, l))),
          dateInput('from'), h('span', { class: 'mute' }, '→'), dateInput('to'),
          h('span', { class: 'lbl', style: { marginLeft: '8px' } }, 'Trạng thái'),
          h('select', { class: 'sel', onchange: (e) => { flt.st = e.target.value; draw(); } }, Object.entries(STATUS).map(([v, s]) => h('option', { value: v, selected: flt.st === v }, s[0])))),
        h('div', { class: 'filters', style: { display: 'flex' } }, h('span', { class: 'lbl' }, 'Kênh'), chip('all', 'Tất cả'), channels.map((c) => chip(c, c)))));

      const empty = () => rootEl.append(h('div', { style: gap }, V.banner('info', 'Không có đơn nào trong kỳ và bộ lọc đang chọn.')));
      const money = [
        { k: 'orders', label: 'Số đơn', num: true, get: (r) => r.orders, fmt: U.int },
        { k: 'q', label: 'SL', num: true, get: (r) => r.q, fmt: U.int },
        { k: 'gross', label: 'Tiền hàng', num: true, get: (r) => r.gross, fmt: U.vnd },
        { k: 'disc', label: 'Giảm giá', num: true, get: (r) => r.disc, fmt: U.vnd },
        { k: 'net', label: 'Doanh thu', num: true, get: (r) => r.net, fmt: U.vnd },
      ];

      if (kind === 'products') {
        if (!list.length) { empty(); return; }
        const products = group(list, (l) => l.sku).map((r) => Object.assign(r, { name: r.ls[0].name }));
        rootEl.append(h('div', { style: gap }, V.card('Theo sản phẩm', 'Gộp cả hai nguồn theo mã SKU', U.dataTable({
          rows: products, sort: { k: 'net', dir: 'desc' }, pageSize: 30, csv: 'ban-hang-theo-san-pham', search: (r) => r.key + ' ' + r.name, searchPh: 'Tìm mã, tên…',
          cols: [{ k: 'key', label: 'Mã SKU', get: (r) => r.key }, { k: 'name', label: 'Tên sản phẩm', get: (r) => r.name, cls: 'wrap' }, ...money],
        }).el)));
        return;
      }
      if (kind === 'orders') {
        if (!list.length) { empty(); return; }
        rootEl.append(h('div', { style: gap }, detailCard(list)));
        return;
      }

      const net = sum(list, 'net'), n = orderCount(list), draft = inRange.filter((l) => isDraft(l.st));
      const disc = sum(list, 'disc') + sum(list, 'voucher'), gross = sum(list, 'gross');
      rootEl.append(h('div', { class: 'grid kpis', style: gap },
        V.kpi({ hero: true, title: 'Doanh thu sau giảm giá', value: U.short(net), sub: U.vnd(net) + ' đ' }),
        V.kpi({ title: 'Số đơn', value: U.int(n), sub: `${U.int(sum(list, 'q'))} sản phẩm` }),
        V.kpi({ title: 'Trung bình mỗi đơn', value: n ? U.short(net / n) : '–' }),
        V.kpi({ title: 'Giảm giá', value: U.short(disc), sub: gross ? U.pct0(disc / gross) + ' tiền hàng' : '' }),
        V.kpi({ title: 'Đơn tạm trong kỳ', value: U.int(orderCount(draft)), sub: U.short(sum(draft, 'net')) + (flt.st === 'sure' || flt.st === 'done' ? ' · chưa tính' : ' · có trong tổng') })));
      if (!list.length) { empty(); return; }

      /* biểu đồ */
      /* đủ mọi ngày từ đơn đầu đến đơn cuối trong kỳ, ngày không bán hiện số 0 */
      const sold = [...new Set(list.map((l) => l.d))].sort();
      const shownDays = [];
      for (let t = Date.parse(sold[0] + 'T12:00:00Z'); t <= Date.parse(sold[sold.length - 1] + 'T12:00:00Z'); t += 86400000) shownDays.push(new Date(t).toISOString().slice(0, 10));
      const shownCh = channels.filter((c) => list.some((l) => l.ch === c));
      const byCh = group(list, (l) => l.ch).sort((a, b) => b.net - a.net);
      rootEl.append(h('div', { class: 'grid g21', style: gap },
        V.card('Doanh thu theo ngày', 'Sau giảm giá, chia theo kênh', U.chart({
          type: 'bar',
          data: { labels: shownDays.map(U.dateS), datasets: shownCh.map((c) => ({ label: c, backgroundColor: color(c), data: shownDays.map((d) => Math.round(sum(list.filter((l) => l.d === d && l.ch === c), 'net'))) })) },
          options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: U.moneyTip }, scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: U.shortAxis } } } },
        })),
        V.card('Cơ cấu theo kênh', null, U.chart({
          type: 'doughnut',
          data: { labels: byCh.map((x) => x.key), datasets: [{ data: byCh.map((x) => Math.round(x.net)), backgroundColor: byCh.map((x) => color(x.key)) }] },
          options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${U.vnd(c.parsed)} đ (${U.pct0(net ? c.parsed / net : 0)})` } } } },
        }))));

      rootEl.append(h('div', { class: 'grid g2', style: gap },
        V.card('Theo ngày', null, U.dataTable({ rows: group(list, (l) => l.d), sort: { k: 'key', dir: 'desc' }, pageSize: 10, csv: 'ban-hang-theo-ngay',
          cols: [{ k: 'key', label: 'Ngày', get: (r) => r.key, fmt: U.dateVN }, ...money] }).el),
        V.card('Theo kênh', null, U.dataTable({ rows: byCh, sort: { k: 'net', dir: 'desc' }, pageSize: 10, csv: 'ban-hang-theo-kenh',
          cols: [{ k: 'key', label: 'Kênh', get: (r) => r.key }, ...money] }).el)));
    };

    if (store) draw();
    else {
      rootEl.append(V.banner('info', 'Đang mở dữ liệu đã nhập…'));
      D.loadOrders().then((s) => { store = s; if (rootEl.isConnected) draw(); });
    }
    return rootEl;
  };
  SD.views.daily = page('overview');
  SD.views['d-products'] = page('products');
  SD.views['d-orders'] = page('orders');
  SD.views['d-import'] = page('import');
})(typeof window !== 'undefined' ? window : globalThis);
