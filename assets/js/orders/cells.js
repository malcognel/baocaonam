/* Các cột đơn hàng sửa được ngay trong bảng. Tiền, số lượng, hàng hóa sửa trong popup vì tính từ các dòng hàng. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;

  /* pii: được xem người nhận; channels(), statuses(): danh sách chọn; save(dòng, phần đổi, tên trường) */
  NS.cells = ({ pii, channels, statuses, save }) => {
    const make = (label, type, value, patch, more) => Object.assign({ type, label, value, save: (r, v) => save(r, patch(r, v), label) }, more);
    const text = (k, label) => make(label, 'text', (r) => r[k] || '', (r, v) => ({ [k]: v }));
    const pick = (k, label, list) => make(label, 'select', (r) => r[k] || '', (r, v) => ({ [k]: v }),
      { options: (r) => [...new Set([r[k], ...list()].filter(Boolean))].map((v) => [v, v]) });
    /* mục đầu nói luôn web tự nhận ra gì, để biết chọn tay có lệch không */
    const auto = (r) => NS.customer.check(NS.customer.allRows(), { key: r.key, t: r.t, tel: r.tel }).kind || 'chưa rõ';
    return Object.assign({
      when: make('Ngày tạo đơn', 'date', (r) => r.d, (r, v) => ({ t: v + 'T' + r.time })),
      ship: make('Ngày giao hàng', 'date', (r) => r.ship || '', (r, v) => ({ ship: v }), { clearable: true }),
      st: pick('st', 'Trạng thái', statuses),
      ch: pick('ch', 'Kênh bán hàng', channels),
      seller: text('seller', 'NV bán hàng'),
      by: text('by', 'Thu ngân'),
      ckind: make('Phân loại khách', 'select', (r) => r.ck || '', (r, v) => ({ ck: v }),
        { options: (r) => [['', 'Tự nhận: ' + auto(r)], ...NS.customer.KINDS.map((k) => [k, k])] }),
    }, pii ? { cust: text('cust', 'Người nhận'), tel: text('tel', 'SĐT người nhận'), addr: text('addr', 'Địa chỉ') } : null);
  };
})();
