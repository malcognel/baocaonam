/* Các trường của bộ lọc chi tiết trang Sản phẩm. Dòng: hàng hóa kèm sale (số bán trong kỳ). */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const NS = (SD.products = SD.products || {});

  /* cost: được xem giá mua */
  NS.filterFields = ({ cost }) => {
    const multi = (k, label, get) => ({ k, label, type: 'multi', get: get || ((r) => r[k]) });
    const range = (k, label, get) => ({ k, label, type: 'range', get });
    const bool = (k, label, get) => ({ k, label, type: 'bool', get });
    /* giá chung, hoặc trung bình các biến thể, đúng như cột trong bảng */
    const avg = (key) => (r) => {
      const list = r.variants.length ? r.variants.map((v) => v[key]) : [r[key]];
      return list.reduce((a, b) => a + b, 0) / list.length;
    };
    return [
      { k: 'find', label: 'Tìm mã, mã vạch, tên (kể cả biến thể)', type: 'text', quick: true, get: (r) => [r.sku, r.barcode, r.name, ...r.variants.flatMap((v) => [v.sku, v.barcode])] },
      multi('group', 'Nhóm hàng hóa'),
      multi('brand', 'Thương hiệu'),
      multi('colors', 'Màu sắc'),
      multi('sizes', 'Size'),
      multi('unit', 'Đơn vị tính'),
      multi('type', 'Loại hàng hóa'),
      range('price', 'Giá bán (đ)', avg('price')),
      cost ? range('cost', 'Giá mua (đ)', avg('cost')) : null,
      range('sold', 'SL bán trong kỳ', (r) => r.sale.q),
      range('net', 'Doanh thu trong kỳ (đ)', (r) => r.sale.net),
      bool('selling', 'Có bán trong kỳ', (r) => r.sale.q > 0),
      bool('show', 'Hiển thị trên MH bán hàng', (r) => r.show && !r.unlisted),
      bool('barcoded', 'Có mã vạch', (r) => r.barcode || r.variants.some((v) => v.barcode)),
      bool('listed', 'Đã khai báo trong danh sách', (r) => !r.unlisted),
    ].filter(Boolean);
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.filterFields;
})(typeof window !== 'undefined' ? window : globalThis);
