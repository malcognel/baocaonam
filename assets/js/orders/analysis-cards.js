/* Các bảng phân tích trên trang Doanh số Online · Tổng quan. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const A = NS.analysis;
  const TOP = 20;

  /* list: dòng hàng đã lọc; may: quyền trên đơn; csv(tên) → tên tệp hoặc null; open(tiêu đề, khóa đơn); gap: style khoảng cách.
     So kỳ: counted (đúng kênh, trạng thái, mọi ngày), prev (dòng của kỳ trước, null = không có để so), end (ngày cuối kỳ), cut (ngày cuối đem so, ngày sau đó chưa đủ đơn),
     vs (chữ ghi kỳ so), first (ngày có đơn đầu tiên), color(kênh) */
  A.cards = ({ list, may, csv, open, gap, color, counted, prev, end, cut, vs, first }) => {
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
    const click = 'Bấm một dòng để xem danh sách đơn' + (prev ? ` · Δ kỳ trước ${vs}` : '');

    const K = SD.compare;
    const cmp = list.filter((l) => l.d <= cut); // phần của kỳ đem so với kỳ trước
    const chOrder = A.group(counted, (l) => l.ch).sort((a, b) => b.net - a.net).map((x) => x.key); // một thứ tự kênh cho mọi dòng
    const parts = (ls) => {
      const by = new Map(A.group(ls, (l) => l.ch).map((x) => [x.key, x.net]));
      return chOrder.filter((c) => by.has(c)).map((c) => ({ name: c, value: by.get(c), color: color(c) }));
    };
    const mix = K.mixCol('Kênh', (r) => parts(r.ls));
    /* Δ so kỳ trước và biểu đồ 60 ngày cho bảng gom theo keyOf */
    const trend = (keyOf, value = (r) => r.net, more) => {
      const before = prev ? new Map(A.group(prev, keyOf).map((r) => [r.key, value(r)])) : null;
      const line = K.series(counted, keyOf, end, 60);
      const now = before ? new Map(A.group(cmp, keyOf).map((r) => [r.key, value(r)])) : null;
      const chg = (r) => (now.has(r.key) || before.has(r.key) ? K.change(now.get(r.key) || 0, before.get(r.key) || 0) : undefined);
      return [...(before ? [K.deltaCol('chg', 'Δ kỳ trước', chg)] : []),
        ...(more || []), K.sparkCol('60 ngày', (r) => line.get(r.key))];
    };
    const share = (total) => num('share', '% Tổng', (v) => (v === null ? '—' : U.pct0(v)), { sum: false, get: (r) => (total ? r.net / total : null) });
    const total = A.measure(list).net;

    /* từng ngày: so hôm trước, so cùng ngày tháng trước */
    const byDay = new Map(A.group(counted, (l) => l.d).map((r) => [r.key, r.net]));
    const against = (r, d) => (r.key <= cut && d && d >= first ? (byDay.get(d) ? K.change(r.net, byDay.get(d)) : undefined) : undefined);
    const dayCols = [K.deltaCol('d1', 'Δ hôm trước', (r) => against(r, K.addDays(r.key, -1))),
      K.deltaCol('m1', 'Δ tháng trước', (r) => against(r, K.monthBack(r.key))), mix];

    const days = card('Theo ngày', note + click, A.group(list, (l) => l.d, kindOf), [{ k: 'key', label: 'Ngày', get: (r) => r.key, fmt: U.dateVN }, ...money, ...dayCols, ...who],
      { sort: { k: 'key', dir: 'desc' }, file: 'ban-hang-theo-ngay', title: (r) => 'Đơn · ' + U.dateVN(r.key) });
    const channels = card('Theo kênh', click, A.group(list, (l) => l.ch, kindOf), [text('Kênh', (r) => r.key), ...money, share(total), ...trend((l) => l.ch), ...who],
      { sort: { k: 'net', dir: 'desc' }, file: 'ban-hang-theo-kenh', title: (r) => 'Đơn kênh ' + r.key });

    const kindKey = (l) => kindOf(l.key) || 'Không có số';
    const kinds = may.pii ? card('Khách mới, khách cũ', click, A.group(list, kindKey, kindOf),
      [text('Phân loại khách', (r) => r.key), num('orders', 'Số đơn'), num('net', 'Doanh thu', U.vnd), share(total), ...trend(kindKey, undefined, [mix]), aov, pct('off', '% Giảm giá')],
      { sort: { k: 'net', dir: 'desc' }, file: 'ban-hang-theo-phan-loai-khach', title: (r) => 'Đơn của ' + r.key }) : null;
    /* theo thứ: so trung bình một ngày; biểu đồ là 8 tuần gần nhất của thứ đó */
    const wdBefore = prev ? new Map(A.byWeekday(prev).map((r) => [r.key, r.perDay])) : null;
    const wdLine = K.series(counted, (l) => l.d, end, 56);
    const wdNow = prev ? new Map(A.byWeekday(cmp).map((r) => [r.key, r.perDay])) : null;
    const wdSpark = (r) => { const total8 = new Array(8).fill(0); for (const [d, values] of wdLine) if ((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7 === r.key) values.forEach((v, i) => { if (v) total8[Math.floor(i / 7)] += v; }); return total8; };
    const weekdays = card('Theo thứ trong tuần', click, A.byWeekday(list, kindOf),
      [text('Thứ', (r) => r.label), num('days', 'Số ngày bán'), num('orders', 'Số đơn'), num('net', 'Doanh thu', U.vnd), num('perDay', 'Trung bình một ngày', (v) => U.vnd(Math.round(v)), { sum: false }),
        ...(wdBefore ? [K.deltaCol('chg', 'Δ kỳ trước', (r) => wdNow.has(r.key) ? K.change(wdNow.get(r.key), wdBefore.get(r.key) || 0) : undefined)] : []), mix, K.sparkCol('8 tuần', wdSpark), aov],
      { file: 'ban-hang-theo-thu', title: (r) => 'Đơn ' + r.label });

    let customers = null;
    if (may.pii) {
      /* tên lấy theo đơn mới nhất, giống trang Khách hàng */
      const nameOf = (ls) => (ls.map((l) => byKey.get(l.key)).filter((o) => o && o.cust).sort((a, b) => (a.t < b.t ? 1 : -1))[0] || {}).cust || '';
      const best = A.top(A.group(list, (l) => phoneOf(l.key), kindOf), TOP).map((r) => Object.assign(r, { name: nameOf(r.ls), phone: SD.customers.phoneText(r.key) }));
      customers = card(`Top ${TOP} khách mua nhiều`, 'Xếp theo doanh thu trong kỳ; đơn bị sàn che số không tính. ' + click, best,
        [text('Khách hàng', (r) => r.name || r.phone), { k: 'phone', label: 'SĐT', get: (r) => r.phone }, num('orders', 'Số đơn'), num('q', 'SL'), num('net', 'Doanh thu', U.vnd), ...trend((l) => phoneOf(l.key), undefined, [mix]), aov, pct('off', '% Giảm giá')],
        { sort: { k: 'net', dir: 'desc' }, file: 'top-khach-hang', title: (r) => 'Đơn của ' + (r.name || r.phone) });
    }
    const goods = A.top(A.group(list, (l) => l.sku), TOP).map((r) => Object.assign(r, { name: r.ls[0].name }));
    const products = card(`Top ${TOP} sản phẩm bán chạy`, 'Xếp theo doanh thu trong kỳ. ' + click, goods,
      [{ k: 'key', label: 'Mã SKU', get: (r) => r.key }, text('Tên hàng hóa', (r) => r.name), num('q', 'SL'), num('orders', 'Số đơn'), num('disc', 'Giảm giá', U.vnd), pct('off', '% Giảm giá'), num('net', 'Doanh thu', U.vnd), ...trend((l) => l.sku, undefined, [mix])],
      { sort: { k: 'net', dir: 'desc' }, file: 'top-san-pham', title: (r) => 'Đơn có ' + r.key });

    const promoOf = (l) => { const r = byKey.get(l.key); return (r && NS.discount.names(r).join(' + ')) || 'Không giảm giá'; };
    const promos = card('Theo khuyến mại', 'Đơn có nhiều loại giảm giá thì gộp tên các loại. ' + click, A.group(list, promoOf, kindOf),
      [text('Loại giảm giá', (r) => r.key), ...money, ...trend(promoOf, undefined, [mix]), aov, ...who],
      { sort: { k: 'net', dir: 'desc' }, file: 'ban-hang-theo-khuyen-mai', title: (r) => 'Đơn · ' + r.key });

    const block = (el) => h('div', { style: gap }, el);
    return [block(days), block(channels), h('div', { class: kinds ? 'grid g2' : '', style: gap }, kinds, weekdays), customers && block(customers), block(products), block(promos)].filter(Boolean);
  };
})();
