/* Bảng nhập dòng trong popup khuyến mại: hàng hóa (mã, tên, đơn vị, số lượng) và các mức giảm (từ, đến, giảm).
   Chọn mã hoặc tên thì tự điền phần còn lại. Bỏ dòng có hỏi và Hoàn tác được. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const S = NS.sales;

  /* danh sách để chọn, gom từ danh mục sản phẩm và hàng đã bán. models: mẫu mã (sản phẩm cha), groups: nhóm hàng hóa */
  S.goods = (catalog, orders) => {
    const map = NS.options.skuMap(catalog, orders, (p, v) => SD.products.variantName(p, v));
    const items = Object.values((catalog && catalog.items) || {});
    return {
      goods: [...map].map(([sku, x]) => ({ sku, name: x.name, unit: x.unitName || '', price: x.price })),
      model: items.map((p) => ({ sku: p.sku, name: p.name, unit: p.unit || '', price: p.price })),
      group: [...new Set(items.map((p) => p.group).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')).map((g) => ({ sku: '', name: g, unit: '' })),
    };
  };

  const HEAD = { goods: ['Mã SKU', 'Tên hàng hóa'], model: ['Mã mẫu', 'Tên mẫu'], group: [null, 'Nhóm hàng hóa'] };
  /* cột của bảng hàng. by: 'goods' | 'model' | 'group'. extra: thêm 'price', 'q'. qLabel: tên cột số lượng */
  S.goodsCols = (goods, by, extra = [], qLabel = 'Số lượng') => {
    const U = SD.u;
    const list = goods[by];
    const fill = (row, x) => Object.assign(row, x.price === undefined ? { sku: x.sku, name: x.name, unit: x.unit } : { sku: x.sku, name: x.name, unit: x.unit, price: x.price });
    const pickBy = (key) => (row, value) => { const x = list.find((g) => g[key] === value); if (x) fill(row, x); return !!x; };
    const [code, name] = HEAD[by];
    return [
      code ? { k: 'sku', label: code, options: () => list.map((g) => ({ value: g.sku, sub: g.name })), pick: pickBy('sku') } : null,
      { k: 'name', label: name, options: () => list.map((g) => ({ value: g.name, sub: g.sku })), pick: pickBy('name') },
      by === 'group' ? null : { k: 'unit', label: 'ĐVT', text: true },
      extra.includes('price') ? { k: 'price', label: 'Giá bán', text: true, fmt: (v) => (v ? U.vnd(v) : '') } : null,
      extra.includes('q') ? { k: 'q', label: qLabel, num: true } : null,
    ].filter(Boolean);
  };

  /* rows: mảng được sửa tại chỗ. cols: [{ k, label, options(), pick(row, giá trị), num, text, fmt }].
     blank(): dòng mới. copy: có nút chép dòng. addLabel */
  S.lineTable = ({ rows, cols, blank, copy, touch, addLabel = 'Thêm dòng' }) => {
    const U = SD.u;
    const h = U.h;
    const undo = U.undoStack();
    const box = h('div');
    const redraw = () => { touch(); draw(); };
    function drop(i) {
      const row = rows[i];
      const what = row.sku || row.name || `số ${i + 1}`;
      if (!confirm(`Bỏ dòng ${what}? Ngay sau đó có thể Hoàn tác.`)) return;
      rows.splice(i, 1);
      redraw();
      undo.push(`Đã bỏ dòng ${what}`, () => { rows.splice(i, 0, row); redraw(); });
    }
    function cell(row, c) {
      if (c.text) return h('span', null, c.fmt ? c.fmt(row[c.k]) : row[c.k] || '');
      if (c.num) {
        return h('input', { class: 'inp', type: 'number', min: '0', inputmode: 'decimal', 'aria-label': c.label, value: row[c.k] === undefined ? '' : row[c.k],
          oninput: (e) => { row[c.k] = e.target.value === '' ? '' : Number(e.target.value); touch(); } });
      }
      const take = (v) => { row[c.k] = v; touch(); if (c.pick(row, v)) draw(); };
      return U.combo({ value: row[c.k], label: c.label, options: c.options, onType: (v) => { row[c.k] = v; touch(); }, onPick: (x) => take(x.value), onChange: take });
    }
    const iconBtn = (icon, label, run, cls) => h('button', { class: 'btn ' + (cls || ''), type: 'button', title: label, 'aria-label': label, onclick: run }, U.ico(icon));
    function draw() {
      const body = rows.map((row, i) => h('tr', null, h('td', null, i + 1), cols.map((c) => h('td', null, cell(row, c))),
        h('td', null, copy ? iconBtn('copy', 'Chép dòng này', () => { rows.splice(i + 1, 0, Object.assign({}, row)); redraw(); }) : null,
          iconBtn('trash', 'Bỏ dòng này', () => drop(i), 'danger'))));
      box.replaceChildren(U.sheet.table(['STT', ...cols.map((c) => c.label), ''].map((x) => [x]), body, null, 'vt pl'));
    }
    draw();
    return h('div', null, undo.el, box, h('div', { class: 'plines-add' }, U.btn('plus', addLabel, () => { rows.push(blank()); redraw(); })));
  };
})();
