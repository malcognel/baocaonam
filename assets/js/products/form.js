/* Popup thêm / sửa / nhân bản hàng hóa, bố cục theo màn hình "Sửa hàng hóa" của mshopkeeper. */
(function () {
  'use strict';
  const M = SD.products;

  /**
   * open({ title, product, items, readOnly, hideCost (vai không được xem giá mua), onSave(bản ghi, nút), onRemove(đóng popup) })
   * nút: 'save' | 'copy' (lưu rồi nhân bản) | 'new' (lưu rồi thêm mới)
   */
  SD.products.form = ({ title, product, items, readOnly, hideCost, onSave, onRemove }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const p = JSON.parse(JSON.stringify(product));
    const modal = U.editModal(title);
    const { touch } = modal;
    const num = U.numOr;
    const known = (key) => [...new Set(Object.values(items).flatMap((x) => x[key] || []))].sort((a, b) => a.localeCompare(b, 'vi'));
    const attrs = M.variantEditor({ p, readOnly, hideCost, touch, known });

    const set = (key) => (v) => { p[key] = v; touch(); if (key === 'name' || key === 'unit') attrs.draw(); };
    const text = (key) => h('input', { class: 'inp', type: 'text', value: p[key], disabled: readOnly, oninput: (e) => set(key)(e.target.value) });
    const all = (key) => [...new Set(Object.values(items).flatMap((x) => x[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
    /* ô chọn có tìm kiếm từ giá trị đã có; vẫn gõ được giá trị mới */
    const choose = (key) => U.combo({ value: p[key], options: all(key), disabled: readOnly, onType: set(key) });
    const number = (value, onInput) => h('input', { class: 'inp', type: 'number', min: '0', inputmode: 'numeric', value, disabled: readOnly, oninput: (e) => { onInput(num(e.target.value)); touch(); } });

    const beforeTax = h('input', { class: 'inp', disabled: true });
    const showBeforeTax = () => { beforeTax.value = Number.isFinite(p.price) ? U.vnd(p.price / (1 + (p.vat || 0) / 100)) : ''; };
    showBeforeTax();
    /* đổi giá chung thì biến thể đang cùng giá cũ đổi theo */
    const setBoth = (key, v) => { p.variants.forEach((x) => { if (x[key] === p[key]) x[key] = v; }); p[key] = v; attrs.draw(); };

    const state = (value) => h('label', null, h('input', { type: 'radio', name: 'pf-state', checked: p.active === value, disabled: readOnly, onchange: () => { p.active = value; touch(); } }), M.stateName(value ? 'on' : 'off'));
    const show = h('label', null, h('input', { type: 'checkbox', checked: p.show, disabled: readOnly, onchange: (e) => { p.show = e.target.checked; touch(); } }), 'Hiển thị trên màn hình bán hàng');

    const save = (mode) => {
      p.name = p.name.trim(); p.sku = p.sku.trim();
      const error = M.validate(p, items);
      if (error) return U.toast(error);
      if (!confirm(`Lưu hàng hóa ${p.sku}?`)) return undefined;
      modal.close();
      return onSave(p, mode);
    };

    const body = h('div', null,
      h('div', { class: 'fsec' }, 'Thông tin'),
      h('div', { class: 'fcols' },
        h('div', null,
          U.formRow('Tên hàng hóa', text('name'), true),
          U.formRow('Nhóm hàng hóa', choose('group')),
          U.formRow('Thương hiệu', choose('brand')),
          U.formRow('Mã SKU', text('sku'), true),
          U.formRow('Mã vạch', text('barcode')),
          hideCost ? null : U.formRow('Giá mua', number(p.cost, (v) => setBoth('cost', v))),
          U.formRow('Thuế suất GTGT (%)', number(p.vat, (v) => { p.vat = v; showBeforeTax(); attrs.draw(); })),
          U.formRow('Giá bán (Trước thuế)', beforeTax),
          U.formRow('Giá bán (Sau thuế)', number(p.price, (v) => { setBoth('price', v); showBeforeTax(); })),
          U.formRow('Đơn vị tính', choose('unit')),
          U.formRow('Loại hàng hóa', V.select(M.TYPES.map((t) => [t, t]), p.type, (v) => { p.type = v; touch(); }, { disabled: readOnly })),
          U.formRow('', h('div', { class: 'fchecks' }, show))),
        h('div', { class: 'fchecks' }, h('b', null, 'Trạng thái kinh doanh'), state(true), state(false))),
      h('div', { class: 'fsec' }, 'Thông tin thuộc tính'),
      attrs.tags,
      attrs.undo,
      attrs.table,
      U.saveFoot({ readOnly, save, leave: modal.leave, remove: onRemove ? () => onRemove(modal.close) : null }));
    modal.open(body);
  };
})();
