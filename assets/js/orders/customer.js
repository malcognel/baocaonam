/* Phân loại khách theo số điện thoại (không đụng giao diện; test ở tests/customer.test.mjs).
   Đơn mua đầu tiên của một số là Khách mới, các đơn sau là Khách cũ; đơn đã hủy không tính là đã mua.
   Số bị sàn che (có dấu *) là Khách Shopee. Nhân viên chọn tay thì lưu ở o.ck, bỏ trống là tự nhận. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const NS = (SD.orders = SD.orders || {});
  const NEW = 'Khách mới';
  const OLD = 'Khách cũ';
  const HIDDEN = 'Khách Shopee';
  const KINDS = [NEW, OLD, HIDDEN];

  /* '*' = sàn che số; '' = không đủ để nhận ra (trống, bị ẩn theo quyền, quá ngắn).
     +84 966…, 0966…, 966… (Excel làm mất số 0) là cùng một số */
  const phoneKey = (tel) => {
    const s = String(tel || '');
    if (s.includes('*')) return '*';
    let d = s.replace(/\D/g, '');
    d = d.length === 11 && d.startsWith('84') ? d.slice(2) : d.replace(/^0/, '');
    return d.length >= 9 ? d : '';
  };

  const bought = (r) => !SD.daily.dropped(r) && !(r.q < 0);
  /* a mua trước b. Cùng giờ thì xét theo khóa đơn; đơn chưa lưu (không khóa) đứng sau cùng */
  const before = (a, b) => a.t < b.t || (a.t === b.t && (!b.key || a.key < b.key));

  /* kiểm tra một đơn với mọi đơn đang có. rows: SD.daily.orderRows. Trả { kind, count: số đơn mua trước, last: giờ đơn gần nhất } */
  function check(rows, order) {
    const phone = phoneKey(order.tel);
    if (phone === '*') return { kind: HIDDEN, count: 0, last: '' };
    if (!phone) return { kind: '', count: 0, last: '' };
    const prior = rows.filter((r) => (!order.key || r.key !== order.key) && bought(r) && phoneKey(r.tel) === phone && before(r, order));
    return { kind: prior.length ? OLD : NEW, count: prior.length, last: prior.reduce((a, r) => (r.t > a ? r.t : a), '') };
  }

  /* cho cả bảng: trả hàm (đơn) → phân loại, chọn tay được ưu tiên */
  function classifier(rows) {
    const first = new Map(); // số → đơn mua sớm nhất
    rows.forEach((r) => {
      const phone = phoneKey(r.tel);
      if (!phone || phone === '*' || !bought(r)) return;
      const f = first.get(phone);
      if (!f || before(r, f)) first.set(phone, r);
    });
    return (order) => {
      if (order.ck) return order.ck;
      const phone = phoneKey(order.tel);
      if (phone === '*') return HIDDEN;
      if (!phone) return '';
      const f = first.get(phone);
      return f && f.key !== order.key && before(f, order) ? OLD : NEW;
    };
  }

  /* mọi đơn đang có (không theo bộ lọc của trang) */
  const allRows = () => {
    const s = SD.daily.cached();
    return SD.daily.orderRows(SD.dailyEdits.apply(s.orders, s.edits));
  };

  NS.customer = { KINDS, phoneKey, check, classifier, allRows };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.customer;
})(typeof window !== 'undefined' ? window : globalThis);
