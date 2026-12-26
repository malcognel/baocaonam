/* Các trường của bộ lọc chi tiết trang Đơn hàng. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const NS = (SD.orders = SD.orders || {});

  /* pii: được xem người nhận; goods(): Map mã SKU → { name, group } */
  NS.filterFields = ({ pii, goods }) => {
    const text = (k, label, get) => ({ k, label, type: 'text', get });
    const multi = (k, label, get) => ({ k, label, type: 'multi', get: get || ((r) => r[k]) });
    const range = (k, label, get) => ({ k, label, type: 'range', get });
    const bool = (k, label, get) => ({ k, label, type: 'bool', get });
    const goodsOptions = (rows) => {
      const names = new Map(rows.flatMap((r) => r.lines.map((l) => [l.sku, l.name])));
      return [...names].map(([value, sub]) => ({ value, sub })).sort((a, b) => a.value.localeCompare(b.value));
    };
    return [
      Object.assign(text('find', pii ? 'Tìm mã đơn, khách, SĐT, địa chỉ, ghi chú' : 'Tìm mã đơn', (r) => (pii ? [r.id, r.cust, r.tel, r.addr, r.note] : [r.id])), { quick: true }),
      pii ? multi('cust', 'Khách hàng') : null,
      multi('ckind', 'Phân loại khách'),
      Object.assign(multi('sku', 'Hàng hóa (SKU)', (r) => r.lines.map((l) => l.sku)), { options: goodsOptions }),
      multi('group', 'Nhóm hàng', (r) => r.lines.map((l) => (goods().get(l.sku) || {}).group)),
      multi('ch', 'Kênh bán hàng'),
      multi('st', 'Trạng thái đơn'),
      multi('type', 'Loại đơn'),
      multi('camp', 'Kỳ sale'),
      multi('promos', 'Chương trình khuyến mãi'),
      multi('tags', 'Tag', (r) => (r.tags || []).map((t) => t.name)),
      multi('src', 'Nguồn'),
      multi('seller', 'NV bán hàng'),
      multi('by', 'Thu ngân'),
      multi('partner', 'Đối tác giao hàng'),
      range('net', 'Tổng thanh toán (đ)', (r) => Math.round(r.net)),
      range('other', 'Thu khác (đ)', (r) => Math.round(r.other || 0)),
      range('qty', 'Số lượng', (r) => r.q),
      range('off', 'Giảm giá (đ)', (r) => Math.round(r.disc + (r.voucher || 0))),
      multi('kinds', 'Loại giảm giá'),
      bool('sale', 'Có giảm giá', (r) => r.disc + (r.voucher || 0) > 0),
      bool('cod', 'Thu hộ', (r) => r.cod),
      bool('edited', 'Đã sửa tay', (r) => r.edited),
    ].filter(Boolean);
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.filterFields;
})(typeof window !== 'undefined' ? window : globalThis);
