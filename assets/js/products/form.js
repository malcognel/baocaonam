/* Popup thêm / sửa / nhân bản hàng hóa (bố cục theo mshopkeeper). */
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
    let dirty = false;
    let box = null;
    const touch = () => { dirty = true; };
    const num = (v) => (v === '' ? NaN : Number(v));

    const text = (key, list) => h('input', { class: 'inp', type: 'text', value: p[key], list: list || null, disabled: readOnly, oninput: (e) => { p[key] = e.target.value; touch(); if (key === 'name') drawVariants(); } });
    const datalist = (id, key) => h('datalist', { id }, [...new Set(Object.values(items).map((x) => x[key]).filter(Boolean))].sort().map((v) => h('option', { value: v })));
    const number = (value, onInput) => h('input', { class: 'inp', type: 'number', min: '0', inputmode: 'numeric', value, disabled: readOnly, oninput: (e) => { onInput(num(e.target.value)); touch(); } });

    const beforeTax = h('input', { class: 'inp', disabled: true });
    const showBeforeTax = () => { beforeTax.value = Number.isFinite(p.price) ? U.vnd(p.price / (1 + (p.vat || 0) / 100)) : ''; };
    showBeforeTax();
    /* đổi giá chung thì biến thể đang cùng giá cũ đổi theo */
    const setBoth = (key, v) => { p.variants.forEach((x) => { if (x[key] === p[key]) x[key] = v; }); p[key] = v; drawVariants(); };

    /* ô thuộc tính: gõ rồi Enter (hoặc dấu phẩy) để thêm, × để bỏ */
    const tagBox = h('div', { class: 'tagrows' });
    const setAttr = (key, list) => { p[key] = list; p.variants = M.genVariants(p, p.colors, p.sizes); touch(); drawTags(); drawVariants(); };
    function drawTags(focus) {
      tagBox.replaceChildren(...[['colors', 'Màu sắc'], ['sizes', 'Size']].map(([key, label]) => {
        const add = (input) => {
          const val = input.value.replace(/,/g, '').trim();
          if (!val || p[key].some((x) => x.toLowerCase() === val.toLowerCase())) return;
          if (!p.sku.trim()) { U.toast('Nhập mã SKU trước để sinh mã biến thể.'); return; }
          setAttr(key, p[key].concat(val));
          drawTags(key);
        };
        const input = readOnly ? null : h('input', { class: 'taginp', placeholder: 'Thêm rồi Enter', onkeydown: (e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(e.target); } }, onchange: (e) => add(e.target) });
        if (input && focus === key) setTimeout(() => input.focus(), 0);
        return h('div', { class: 'tagrow' }, h('span', { class: 'lbl' }, label), h('div', { class: 'tags' },
          p[key].map((x) => h('span', { class: 'pill' }, x, readOnly ? null : h('button', { class: 'tagx', title: 'Bỏ ' + x, onclick: () => setAttr(key, p[key].filter((y) => y !== x)) }, '×'))),
          input));
      }));
    }

    const variantBox = h('div');
    function drawVariants() {
      if (!p.variants.length) { variantBox.replaceChildren(h('div', { class: 'mute' }, 'Chưa có biến thể. Thêm màu sắc hoặc size để tạo.')); return; }
      const cell = (v, key, type) => h('input', { class: 'inp', type, value: v[key], disabled: readOnly, oninput: (e) => { v[key] = type === 'number' ? num(e.target.value) : e.target.value.trim(); touch(); } });
      variantBox.replaceChildren(h('div', { class: 'tw' }, h('table', { class: 't vt' },
        h('thead', null, h('tr', null, ['Tên hàng hóa', 'Mã SKU', 'Mã vạch', 'Giá mua', 'Giá bán', ''].map((x) => h('th', null, x)))),
        h('tbody', null, p.variants.map((v) => h('tr', null,
          h('td', null, M.variantName(p, v)),
          h('td', null, cell(v, 'sku', 'text')),
          h('td', null, cell(v, 'barcode', 'text')),
          h('td', null, cell(v, 'cost', 'number')),
          h('td', null, cell(v, 'price', 'number')),
          h('td', null, readOnly ? null : h('button', { class: 'btn danger', title: 'Bỏ biến thể này', onclick: () => { p.variants = p.variants.filter((x) => x !== v); touch(); drawVariants(); } }, '×'))))))));
    }

    const leave = () => { if (dirty && !confirm('Bỏ những gì vừa sửa?')) return; box.close(); };
    const save = (mode) => {
      p.name = p.name.trim(); p.sku = p.sku.trim();
      const error = M.validate(p, items);
      if (error) return U.toast(error);
      if (!confirm(`Lưu hàng hóa ${p.sku}?`)) return undefined;
      box.close();
      return onSave(p, mode);
    };

    drawTags();
    drawVariants();
    const body = h('div', null,
      datalist('pf-group', 'group'), datalist('pf-unit', 'unit'), datalist('pf-brand', 'brand'),
      h('h3', null, 'Thông tin'),
      V.fields(
        V.field('Tên hàng hóa *', text('name'), { cls: 'sfq' }),
        V.field('Mã SKU *', text('sku')),
        V.field('Mã vạch', text('barcode')),
        V.field('Nhóm hàng hóa', text('group', 'pf-group')),
        V.field('Thương hiệu', text('brand', 'pf-brand')),
        V.field('Đơn vị tính', text('unit', 'pf-unit')),
        V.field('Loại hàng hóa', V.select(M.TYPES.map((t) => [t, t]), p.type, (v) => { p.type = v; touch(); }, { disabled: readOnly })),
        V.field('Giá mua', number(p.cost, (v) => setBoth('cost', v))),
        V.field('Thuế suất GTGT (%)', number(p.vat, (v) => { p.vat = v; showBeforeTax(); })),
        V.field('Giá bán (trước thuế)', beforeTax),
        V.field('Giá bán (sau thuế)', number(p.price, (v) => { setBoth('price', v); showBeforeTax(); })),
        V.field('Trạng thái kinh doanh', V.select([['1', 'Đang kinh doanh'], ['0', 'Ngừng kinh doanh']], p.active ? '1' : '0', (v) => { p.active = v === '1'; touch(); }, { disabled: readOnly })),
        V.field('Màn hình bán hàng', V.select([['1', 'Hiển thị'], ['0', 'Ẩn']], p.show ? '1' : '0', (v) => { p.show = v === '1'; touch(); }, { disabled: readOnly }))),
      h('h3', null, 'Thông tin thuộc tính'),
      tagBox,
      variantBox,
      V.chipRow(null,
        readOnly ? null : h('button', { class: 'btn pri', onclick: () => save('save') }, 'Lưu'),
        readOnly ? null : h('button', { class: 'btn', onclick: () => save('copy') }, 'Lưu và nhân bản'),
        readOnly ? null : h('button', { class: 'btn', onclick: () => save('new') }, 'Lưu và thêm mới'),
        h('button', { class: 'btn', onclick: leave }, readOnly ? 'Đóng' : 'Hủy bỏ')));
    box = U.modal(title, body, { width: '900px', guard: () => !dirty || confirm('Bỏ những gì vừa sửa?') });
  };
})();
