/* Popup danh sách đơn đứng sau một dòng báo cáo (một ngày, một kênh). Bấm vào đơn để xem phiếu hóa đơn. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = (SD.orders = SD.orders || {});

  /* rows: dòng từ SD.daily.orderRows; may: quyền trên đơn (chỉ dùng export) */
  NS.listPopup = ({ title, rows, may }) => {
    const U = SD.u;
    const h = U.h;
    const word = (k, label) => ({ k, label, get: (r) => r[k] || '' });
    const kindOf = NS.customer.classifier(NS.customer.allRows());
    const edits = SD.daily.cached().edits;
    const sales = NS.sales.list(edits);
    const table = U.dataTable({
      rows, pageSize: 20, sort: { k: 'when', dir: 'desc' }, onRow: (r) => NS.invoice(r, { canExport: may.export, pii: may.pii }),
      cols: [
        { k: 'when', label: 'Thời gian', get: (r) => r.d + ' ' + r.time, fmt: (v, r) => `${U.dateVN(r.d)} ${r.time}` },
        { k: 'id', label: 'Hóa đơn', get: (r) => r.id, fmt: (v) => h('span', { class: 'link' }, v) },
        word('ch', 'Kênh'),
        word('st', 'Trạng thái'),
        ...(may.pii ? [word('cust', 'Người nhận')] : []),
        ...(sales.length ? [{ k: 'camp', label: 'Kỳ sale', get: (r) => (NS.sales.of(edits, r.key, sales) || {}).label || '' }, { k: 'promos', label: 'Chương trình KM', get: (r) => NS.sales.promosOf(edits, r.key).map((p) => p.name).join(', ') }] : []),
        ...(may.pii ? [{ k: 'ckind', label: 'Phân loại khách', get: (r) => kindOf(r) }] : []),
        { k: 'q', label: 'SL', num: true, get: (r) => r.q, fmt: U.int },
        { k: 'net', label: 'Tổng thanh toán', num: true, get: (r) => Math.round(r.net), fmt: U.vnd },
      ],
    });
    U.modal(title, table.el, { width: '1100px' });
  };
})();
