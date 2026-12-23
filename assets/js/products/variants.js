/* "Thông tin thuộc tính" trong popup hàng hóa: ô Màu sắc, Size và bảng biến thể sinh ra từ đó. */
(function () {
  'use strict';
  const M = SD.products;

  /* p: bản nháp hàng hóa (sửa trực tiếp). Trả { tags, table, draw() } */
  SD.products.variantEditor = ({ p, readOnly, touch }) => {
    const U = SD.u;
    const h = U.h;
    const num = U.numOr;
    const ask = (what) => confirm(`Bỏ ${what}? Mã và giá đã sửa của biến thể bị bỏ sẽ mất; bấm "Hủy bỏ" ở popup để lấy lại bản đã lưu.`);
    const tags = h('div', { class: 'tagrows' });
    const table = h('div');

    const setAttr = (key, list) => { p[key] = list; p.variants = M.genVariants(p, p.colors, p.sizes); touch(); drawTags(); drawTable(); };
    function drawTags(focus) {
      tags.replaceChildren(...[['colors', 'Màu sắc'], ['sizes', 'Size']].map(([key, label]) => {
        const add = (input) => {
          const val = input.value.replace(/,/g, '').trim();
          if (!val || p[key].some((x) => x.toLowerCase() === val.toLowerCase())) return;
          if (!p.sku.trim()) { U.toast('Nhập mã SKU trước để sinh mã biến thể.'); return; }
          setAttr(key, p[key].concat(val));
          drawTags(key);
        };
        /* gõ rồi Enter (hoặc dấu phẩy) để thêm, × để bỏ */
        const input = readOnly ? null : h('input', { class: 'taginp', placeholder: 'Thêm rồi Enter', onkeydown: (e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(e.target); } }, onchange: (e) => add(e.target) });
        if (input && focus === key) setTimeout(() => input.focus(), 0);
        return h('div', { class: 'tagrow' }, h('span', null, label), h('div', { class: 'tags' },
          p[key].map((x) => h('span', { class: 'pill' }, x, readOnly ? null : h('button', { class: 'tagx', title: 'Bỏ ' + x, onclick: () => { if (ask(`${label.toLowerCase()} "${x}"`)) setAttr(key, p[key].filter((y) => y !== x)); } }, '×'))),
          input));
      }));
    }

    function drawTable() {
      if (!p.variants.length) { table.replaceChildren(h('div', { class: 'mute' }, 'Chưa có biến thể. Thêm màu sắc hoặc size để tạo.')); return; }
      const cell = (v, key, type, after) => h('input', { class: 'inp', type, value: v[key], disabled: readOnly, oninput: (e) => { v[key] = type === 'number' ? num(e.target.value) : e.target.value.trim(); touch(); if (after) after(); } });
      const head = ['Tên hàng hóa', 'Đơn vị tính', 'Mã SKU', 'Mã vạch', 'Giá mua', 'Giá bán (Trước thuế)', 'Giá bán (Sau thuế)', ''].map((x) => [x]);
      table.replaceChildren(U.sheet.table(head, p.variants.map((v) => {
          const before = h('td', { class: 'num' });
          const show = () => { before.textContent = Number.isFinite(v.price) ? U.vnd(v.price / (1 + (p.vat || 0) / 100)) : ''; };
          show();
          return h('tr', null,
            h('td', { class: 'wrap' }, M.variantName(p, v)),
            h('td', null, p.unit),
            h('td', null, cell(v, 'sku', 'text')),
            h('td', null, cell(v, 'barcode', 'text')),
            h('td', null, cell(v, 'cost', 'number')),
            before,
            h('td', null, cell(v, 'price', 'number', show)),
            h('td', null, readOnly ? null : h('button', { class: 'btn danger', title: 'Bỏ biến thể này', 'aria-label': 'Bỏ biến thể này', onclick: () => { if (!ask(`biến thể ${v.sku}`)) return; p.variants = p.variants.filter((x) => x !== v); touch(); drawTable(); } }, U.ico('trash'))));
      }), null, 'vt'));
    }

    drawTags();
    drawTable();
    return { tags, table, draw: drawTable };
  };
})();
