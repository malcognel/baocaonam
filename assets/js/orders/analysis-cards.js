/* Các bảng phân tích trên trang Doanh số Online · Tổng quan. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const A = NS.analysis;
  const TOP = 20;

  /* list: dòng hàng đã lọc; may: quyền trên đơn; csv(tên) → tên tệp hoặc null; open(tiêu đề, khóa đơn); gap: style khoảng cách */
  A.cards = ({ list, may, csv, open, gap }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const rows = NS.customer.allRows(); // phân loại khách xét trên mọi đơn, không theo kỳ đang lọc
    const byKey = new Map(rows.map((r) => [r.key, r]));
    const classify = NS.customer.classifier(rows);
    const kindOf = may.pii ? (key) => classify(byKey.get(key) || {}) : null; // không được xem người nhận thì không phân loại được
    const phoneOf = (key) => { const r = byKey.get(key); const k = r ? NS.customer.phoneKey(r.tel) : ''; return k === '*' ? '' : k; };

    const num = (k, label, fmt, more) => Object.assign({ k, label, num: true, get: (r) => r[k], fmt: fmt || U.int }, more);
    const pct = (k, label) => num(k, label, (v) => (v === null ? '—' : U.pct0(v)), { csv: (r) => (r[k] === null ? '' : Math.round(r[k] * 1000) / 10) });
    const money = [num('orders', 'Số đơn'), num('q', 'SL'), num('gross', 'Tiền hàng', U.vnd), num('disc', 'Giảm giá', U.vnd), pct('off', '% Giảm giá'), num('net', 'Doanh thu', U.vnd)];
    const who = may.pii ? [pct('newPct', '% Khách mới'), pct('oldPct', '% Khách cũ')] : [];
    const aov = num('aov', 'Trung bình mỗi đơn', (v) => (v === null ? '—' : U.vnd(Math.round(v))), { sum: false });
    const text = (label, get) => ({ k: 'label', label, get, cls: 'wrap' });

    const card = (title, hint, data, cols, opt) => V.card(title, hint, U.dataTable(Object.assign({
      rows: data, cols, onRow: (r) => open(opt.title(r), A.orderKeys(r.ls)), csv: csv(opt.file),
    }, opt)).el);
    const note = may.pii ? '% Khách mới, cũ tính trên đơn có số điện thoại đọc được. ' : '';
    const click = 'Bấm một dòng để xem danh sách đơn';

    const days = card('Theo ngày', note + click, A.group(list, (l) => l.d, kindOf), [{ k: 'key', label: 'Ngày', get: (r) => r.key, fmt: U.dateVN }, ...money, ...who],
      { sort: { k: 'key', dir: 'desc' }, file: 'ban-hang-theo-ngay', title: (r) => 'Đơn ngày ' + U.dateVN(r.key) });
    const channels = card('Theo kênh', click, A.group(list, (l) => l.ch, kindOf), [text('Kênh', (r) => r.key), ...money, ...who],
      { sort: { k: 'net', dir: 'desc' }, file: 'ban-hang-theo-kenh', title: (r) => 'Đơn kênh ' + r.key });

    const total = A.measure(list).net;
    const kinds = may.pii ? card('Khách mới, khách cũ', click, A.group(list, (l) => kindOf(l.key) || 'Không có số', kindOf),
      [text('Phân loại khách', (r) => r.key), num('orders', 'Số đơn'), num('net', 'Doanh thu', U.vnd), num('share', '% Doanh thu', (v) => (v === null ? '—' : U.pct0(v)), { get: (r) => (total ? r.net / total : null) }), aov, pct('off', '% Giảm giá')],
      { sort: { k: 'net', dir: 'desc' }, file: 'ban-hang-theo-phan-loai-khach', title: (r) => 'Đơn của ' + r.key }) : null;
    const weekdays = card('Theo thứ trong tuần', click, A.byWeekday(list, kindOf),
      [text('Thứ', (r) => r.label), num('days', 'Số ngày bán'), num('orders', 'Số đơn'), num('net', 'Doanh thu', U.vnd), num('perDay', 'Trung bình một ngày', (v) => U.vnd(Math.round(v)), { sum: false }), aov],
      { file: 'ban-hang-theo-thu', title: (r) => 'Đơn ' + r.label });

    let customers = null;
    if (may.pii) {
      /* tên lấy theo đơn mới nhất, giống trang Khách hàng */
      const nameOf = (ls) => (ls.map((l) => byKey.get(l.key)).filter((o) => o && o.cust).sort((a, b) => (a.t < b.t ? 1 : -1))[0] || {}).cust || '';
      const best = A.top(A.group(list, (l) => phoneOf(l.key), kindOf), TOP).map((r) => Object.assign(r, { name: nameOf(r.ls), phone: SD.customers.phoneText(r.key) }));
      customers = card(`Top ${TOP} khách mua nhiều`, 'Xếp theo doanh thu trong kỳ; đơn bị sàn che số không tính. ' + click, best,
        [text('Khách hàng', (r) => r.name || r.phone), { k: 'phone', label: 'SĐT', get: (r) => r.phone }, num('orders', 'Số đơn'), num('q', 'SL'), num('net', 'Doanh thu', U.vnd), aov, pct('off', '% Giảm giá')],
        { sort: { k: 'net', dir: 'desc' }, file: 'top-khach-hang', title: (r) => 'Đơn của ' + (r.name || r.phone) });
    }
    const goods = A.top(A.group(list, (l) => l.sku), TOP).map((r) => Object.assign(r, { name: r.ls[0].name }));
    const products = card(`Top ${TOP} sản phẩm bán chạy`, 'Xếp theo doanh thu trong kỳ. ' + click, goods,
      [{ k: 'key', label: 'Mã SKU', get: (r) => r.key }, text('Tên hàng hóa', (r) => r.name), num('q', 'SL'), num('orders', 'Số đơn'), num('disc', 'Giảm giá', U.vnd), pct('off', '% Giảm giá'), num('net', 'Doanh thu', U.vnd)],
      { sort: { k: 'net', dir: 'desc' }, file: 'top-san-pham', title: (r) => 'Đơn có ' + r.key });

    const promoOf = (l) => { const r = byKey.get(l.key); return (r && NS.discount.names(r).join(' + ')) || 'Không giảm giá'; };
    const promos = card('Theo khuyến mại', 'Đơn có nhiều loại giảm giá thì gộp tên các loại. ' + click, A.group(list, promoOf, kindOf),
      [text('Loại giảm giá', (r) => r.key), ...money, aov, ...who],
      { sort: { k: 'net', dir: 'desc' }, file: 'ban-hang-theo-khuyen-mai', title: (r) => 'Đơn · ' + r.key });

    const block = (el) => h('div', { style: gap }, el);
    return [block(days), block(channels), h('div', { class: kinds ? 'grid g2' : '', style: gap }, kinds, weekdays), customers && block(customers), block(products), block(promos)].filter(Boolean);
  };
})();
