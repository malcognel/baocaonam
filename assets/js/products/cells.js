/* Các cột hàng hóa sửa được ngay trong bảng. Tên là link mở chi tiết; hàng có biến thể thì giá sửa trong popup. */
(function () {
  'use strict';
  const SD = window.SD;
  const M = SD.products;

  /* cost: được xem giá mua; items(): danh mục hiện tại; commit(thay đổi, câu báo) */
  M.cells = ({ cost, items, commit }) => {
    const U = SD.u;
    const save = (r, patch, label) => {
      const next = Object.assign({}, items()[r.id], patch, { updatedAt: new Date().toISOString() });
      const error = M.validate(next, items());
      if (error) return U.toast(error);
      return commit({ [next.id]: next }, `Đã sửa ${label.toLowerCase()} của hàng hóa ${next.sku}`);
    };
    const listed = (r) => !r.unlisted; // dòng "chưa có trong danh sách" phải thêm bằng popup
    const make = (label, type, value, patch, more) => Object.assign({ type, label, value, can: listed, save: (r, v) => save(r, patch(v), label) }, more);
    const text = (k, label) => make(label, 'text', (r) => r[k] || '', (v) => ({ [k]: v }));
    const money = (k, label) => make(label, 'text', (r) => r[k], (v) => ({ [k]: U.numOr(v.replace(/[.\s]/g, '').replace(',', '.')) }), { can: (r) => !r.unlisted && !r.variants.length });
    return Object.assign({
      sku: text('sku', 'Mã SKU'),
      barcode: text('barcode', 'Mã vạch'),
      group: text('group', 'Nhóm hàng'),
      unit: text('unit', 'Đơn vị tính'),
      brand: text('brand', 'Thương hiệu'),
      price: money('price', 'Giá bán'),
      show: make('Hiển thị trên MH bán hàng', 'select', (r) => (r.show ? 'Có' : 'Không'), (v) => ({ show: v === 'Có' }), { options: () => [['Có', 'Có'], ['Không', 'Không']] }),
      type: make('Loại hàng hóa', 'select', (r) => r.type, (v) => ({ type: v }), { options: () => M.TYPES.map((t) => [t, t]) }),
      state: make('Trạng thái', 'select', (r) => (r.active ? 'on' : 'off'), (v) => ({ active: v === 'on' }), { options: () => M.STATES.filter(([k]) => k !== 'new') }),
    }, cost ? { cost: money('cost', 'Giá mua') } : null);
  };
})();
