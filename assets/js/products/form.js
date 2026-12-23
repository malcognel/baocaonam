/* Popup thêm / sửa / nhân bản hàng hóa, bố cục theo màn hình "Sửa hàng hóa" của mshopkeeper. */
(function () {
  'use strict';
  const M = SD.products;

  /**
   * open({ title, product, items, readOnly, onSave(bản ghi, nút) })
   * nút: 'save' | 'copy' (lưu rồi nhân bản) | 'new' (lưu rồi thêm mới)
   */
  SD.products.form = ({ title, product, items, readOnly, onSave }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const p = JSON.parse(JSON.stringify(product));
    const modal = U.editModal(title);
    const { touch } = modal;
    const num = U.numOr;
    const attrs = M.variantEditor({ p, readOnly, touch });

    const text = (key, list) => h('input', { class: 'inp', type: 'text', value: p[key], list: list || null, disabled: readOnly, oninput: (e) => { p[key] = e.target.value; touch(); if (key === 'name' || key === 'unit') attrs.draw(); } });
    const datalist = (id, key) => h('datalist', { id }, [...new Set(Object.values(items).map((x) => x[key]).filter(Boolean))].sort().map((v) => h('option', { value: v })));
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
      datalist('pf-group', 'group'), datalist('pf-unit', 'unit'), datalist('pf-brand', 'brand'),
      h('div', { class: 'fsec' }, 'Thông tin'),
      h('div', { class: 'fcols' },
        h('div', null,
          U.formRow('Tên hàng hóa', text('name'), true),
          U.formRow('Nhóm hàng hóa', text('group', 'pf-group')),
          U.formRow('Thương hiệu', text('brand', 'pf-brand')),
          U.formRow('Mã SKU', text('sku'), true),
          U.formRow('Mã vạch', text('barcode')),
          U.formRow('Giá mua', number(p.cost, (v) => setBoth('cost', v))),
          U.formRow('Thuế suất GTGT (%)', number(p.vat, (v) => { p.vat = v; showBeforeTax(); attrs.draw(); })),
          U.formRow('Giá bán (Trước thuế)', beforeTax),
          U.formRow('Giá bán (Sau thuế)', number(p.price, (v) => { setBoth('price', v); showBeforeTax(); })),
          U.formRow('Đơn vị tính', text('unit', 'pf-unit')),
          U.formRow('Loại hàng hóa', V.select(M.TYPES.map((t) => [t, t]), p.type, (v) => { p.type = v; touch(); }, { disabled: readOnly })),
          U.formRow('', h('div', { class: 'fchecks' }, show))),
        h('div', { class: 'fchecks' }, h('b', null, 'Trạng thái kinh doanh'), state(true), state(false))),
      h('div', { class: 'fsec' }, 'Thông tin thuộc tính'),
      attrs.tags,
      attrs.table,
      U.saveFoot({ readOnly, save, leave: modal.leave }));
    modal.open(body);
  };
})();
