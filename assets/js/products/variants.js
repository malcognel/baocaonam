/* "Thông tin thuộc tính" trong popup hàng hóa: ô Màu sắc, Size và bảng biến thể sinh ra từ đó. */
(function () {
  'use strict';
  const M = SD.products;

  /* p: bản nháp hàng hóa (sửa trực tiếp). Trả { tags, table, draw() } */
  /* known(khóa): màu hoặc size đã dùng ở các hàng hóa khác */
  SD.products.variantEditor = ({ p, readOnly, hideCost, touch, known }) => {
    const U = SD.u;
    const h = U.h;
    const num = U.numOr;
    const ask = (what) => confirm(`Bỏ ${what}? Biến thể bị bỏ mất theo cả mã và giá đã sửa. Ngay sau đó có thể Hoàn tác.`);
    const undo = U.undoStack();
    const tags = h('div', { class: 'tagrows' });
    const table = h('div');

    const setAttr = (key, list) => { p[key] = list; p.variants = M.genVariants(p, p.colors, p.sizes); touch(); drawTags(); drawTable(); };
    const redraw = () => { touch(); drawTags(); drawTable(); };
    function drop(key, label, x) {
      const what = `${label.toLowerCase()} "${x}"`;
      if (!ask(what)) return;
      const before = { list: p[key], variants: p.variants };
      setAttr(key, p[key].filter((y) => y !== x));
      undo.push('Đã bỏ ' + what, () => { p[key] = before.list; p.variants = before.variants; redraw(); });
    }
    function dropVariant(v) {
      if (!ask(`biến thể ${v.sku}`)) return;
      const before = p.variants;
      p.variants = before.filter((x) => x !== v); touch(); drawTable();
      undo.push('Đã bỏ biến thể ' + v.sku, () => { p.variants = before; redraw(); });
    }
    function drawTags(focus) {
      tags.replaceChildren(...[['colors', 'Màu sắc'], ['sizes', 'Size']].map(([key, label]) => {
        const add = (raw) => {
          const val = String(raw).replace(/,/g, '').trim();
          if (!val || p[key].some((x) => x.toLowerCase() === val.toLowerCase())) return;
          if (!p.sku.trim()) { U.toast('Nhập mã SKU trước để sinh mã biến thể.'); return; }
          undo.clear(); // bảng biến thể đã sinh lại, bản chụp cũ không còn đúng
          setAttr(key, p[key].concat(val));
          drawTags(key);
        };
        /* chọn từ danh sách, hoặc gõ mới rồi Enter (dấu phẩy); × để bỏ */
        const box = readOnly ? null : U.combo({ cls: 'taginp', label, placeholder: 'Chọn hoặc gõ rồi Enter', options: () => known(key).filter((x) => !p[key].includes(x)), onPick: (o) => add(o.value), onEnter: add, onChange: add, onType: (v) => { if (v.endsWith(',')) add(v); } });
        if (box && focus === key) setTimeout(() => box.input.focus(), 0);
        return h('div', { class: 'tagrow' }, h('span', null, label), h('div', { class: 'tags' },
          p[key].map((x) => h('span', { class: 'pill' }, x, readOnly ? null : h('button', { class: 'tagx', title: 'Bỏ ' + x, onclick: () => drop(key, label, x) }, '×'))),
          box));
      }));
    }

    function drawTable() {
      if (!p.variants.length) { table.replaceChildren(h('div', { class: 'mute' }, 'Chưa có biến thể. Thêm màu sắc hoặc size để tạo.')); return; }
      const cell = (v, key, type, after) => h('input', { class: 'inp', type, value: v[key], disabled: readOnly, oninput: (e) => { v[key] = type === 'number' ? num(e.target.value) : e.target.value.trim(); touch(); if (after) after(); } });
      const head = ['Tên hàng hóa', 'Đơn vị tính', 'Mã SKU', 'Mã vạch', ...(hideCost ? [] : ['Giá mua']), 'Giá bán (Trước thuế)', 'Giá bán (Sau thuế)', ''].map((x) => [x]);
      table.replaceChildren(U.sheet.table(head, p.variants.map((v) => {
          const before = h('td', { class: 'num' });
          const show = () => { before.textContent = Number.isFinite(v.price) ? U.vnd(v.price / (1 + (p.vat || 0) / 100)) : ''; };
          show();
          return h('tr', null,
            h('td', { class: 'wrap' }, M.variantName(p, v)),
            h('td', null, p.unit),
            h('td', null, cell(v, 'sku', 'text')),
            h('td', null, cell(v, 'barcode', 'text')),
            hideCost ? null : h('td', null, cell(v, 'cost', 'number')),
            before,
            h('td', null, cell(v, 'price', 'number', show)),
            h('td', null, readOnly ? null : h('button', { class: 'btn danger', title: 'Bỏ biến thể này', 'aria-label': 'Bỏ biến thể này', onclick: () => dropVariant(v) }, U.ico('trash'))));
      }), null, 'vt'));
    }

    drawTags();
    drawTable();
    return { tags, table, undo: undo.el, draw: drawTable };
  };
})();
