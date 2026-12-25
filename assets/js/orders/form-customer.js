/* Ô "Phân loại khách" trong popup đơn hàng: tự nhận theo số điện thoại, chọn tay được, nút Kiểm tra trả về kết quả tự nhận. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;

  /* o: đơn đang sửa (ghi o.ck); key: khóa đơn, null nếu đơn mới. Trả { el, sync() } — gọi sync khi số điện thoại hoặc ngày đổi */
  NS.customerField = (o, { key, touch }) => {
    const U = SD.u;
    const h = U.h;
    const C = NS.customer;
    const rows = C.allRows();
    const result = () => C.check(rows, { key, t: o.t, tel: o.tel });
    const note = h('small', { class: 'cknote' });
    const auto = h('option', { value: '' });
    const select = h('select', { class: 'sel', 'aria-label': 'Phân loại khách', onchange: (e) => { o.ck = e.target.value; note.textContent = ''; touch(); } },
      auto, C.KINDS.map((k) => h('option', { value: k }, k)));
    const sync = () => { auto.textContent = 'Tự nhận: ' + (result().kind || 'chưa rõ'); select.value = o.ck || ''; note.textContent = ''; };

    function verify() {
      const r = result();
      const dropped = o.ck ? ' Đã bỏ lựa chọn tay.' : '';
      if (o.ck) { o.ck = ''; touch(); }
      sync();
      const why = !r.kind ? 'Chưa có số điện thoại đủ để kiểm tra.'
        : r.kind === 'Khách Shopee' ? 'Số bị sàn che: Khách Shopee.'
          : r.count ? `${r.kind}: số này đã mua ${U.int(r.count)} đơn trước đó, gần nhất ${U.dateVN(r.last.slice(0, 10))}.`
            : `${r.kind}: chưa có đơn nào trước đó dùng số này.`;
      note.textContent = why + dropped;
    }

    sync();
    return { el: h('div', null, h('div', { class: 'ckrow' }, select, U.btn('search', 'Kiểm tra', verify)), note), sync };
  };
})();
