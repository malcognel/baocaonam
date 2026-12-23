/* Sửa tay đơn hàng: lưu riêng khỏi dữ liệu file (store.edits) nên nhập file mới không làm mất.
   edits = { khóaĐơn: { ch?, st?, lines: { 'SKU#thứ tự': { sku?, name?, q?, price?, disc? } } } } */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const ORDER_KEYS = ['ch', 'st'];
  const LINE_KEYS = ['sku', 'name', 'q', 'price', 'disc'];

  /* trả bản đơn đã áp chỉnh sửa; mỗi dòng có thêm lid, file (giá trị gốc), edited */
  function apply(orders, edits) {
    const out = {};
    for (const [key, o] of Object.entries(orders)) {
      const e = (edits && edits[key]) || {};
      const seen = {};
      const lines = o.lines.map((l) => {
        const lid = l.sku + '#' + (seen[l.sku] = (seen[l.sku] || 0) + 1);
        const d = e.lines && e.lines[lid];
        const n = Object.assign({}, l, d, { lid, file: l, edited: !!(d || ORDER_KEYS.some((k) => k in e)) });
        if (d && ('q' in d || 'price' in d || 'disc' in d)) {
          n.gross = n.price * n.q;
          n.total = n.gross - n.disc;
          n.unit = n.q ? n.total / n.q : 0;
        }
        return n;
      });
      const over = {};
      ORDER_KEYS.forEach((k) => { if (k in e) over[k] = e[k]; });
      out[key] = Object.assign({}, o, over, { lines, file: { ch: o.ch, st: o.st } });
    }
    return out;
  }

  /* trả edits mới; chỉ nhớ những ô khác với file. form = null nghĩa là bỏ chỉnh sửa của cả đơn */
  function update(edits, key, lid, file, form) {
    const next = Object.assign({}, edits);
    if (!form) { delete next[key]; return next; }
    const entry = Object.assign({}, next[key]);
    ORDER_KEYS.forEach((k) => { if (form[k] === file[k]) delete entry[k]; else entry[k] = form[k]; });
    const lines = Object.assign({}, entry.lines);
    const diff = {};
    LINE_KEYS.forEach((k) => { if (form[k] !== file[k]) diff[k] = form[k]; });
    if (Object.keys(diff).length) lines[lid] = diff; else delete lines[lid];
    if (Object.keys(lines).length) entry.lines = lines; else delete entry.lines;
    if (Object.keys(entry).length) next[key] = entry; else delete next[key];
    return next;
  }

  SD.dailyEdits = { apply, update };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.dailyEdits;
  if (!root.document) return;

  /* popup sửa một dòng. row: dòng đã áp chỉnh sửa (từ flatten); onSave(editsMới, câu báo) */
  SD.dailyEdits.open = ({ row, edits, channels, statuses, onSave }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const file = Object.assign({ ch: row.fileCh, st: row.fileSt }, ...LINE_KEYS.map((k) => ({ [k]: row.file[k] })));
    const now = { ch: row.ch, st: row.st, sku: row.sku, name: row.name, q: row.q, price: row.price, disc: row.disc };
    const form = Object.assign({}, now);
    const total = h('b', null, '');
    const showTotal = () => { total.textContent = U.vnd(form.price * form.q - form.disc) + ' đ'; };
    showTotal();

    const text = (k) => h('input', { class: 'inp', type: 'text', value: form[k], oninput: (e) => { form[k] = e.target.value.trim(); } });
    const number = (k) => h('input', { class: 'inp', type: 'number', min: '0', inputmode: 'numeric', value: form[k], oninput: (e) => { form[k] = e.target.value === '' ? NaN : Number(e.target.value); showTotal(); } });
    const pick = (k, list) => V.select([...new Set([form[k], ...list])].map((v) => [v, v || '(trống)']), form[k], (v) => { form[k] = v; });

    const LABEL = { ch: 'Kênh bán', st: 'Trạng thái', sku: 'Mã SKU', name: 'Tên sản phẩm', q: 'Số lượng', price: 'Đơn giá', disc: 'Giảm giá' };
    const changed = Object.keys(LABEL).filter((k) => now[k] !== file[k]);

    let box = null;
    const commit = (next, message) => { box.close(); onSave(next, message); };
    const save = () => {
      if (!form.sku || !form.name) return U.toast('Mã SKU và tên sản phẩm không được để trống.');
      if (![form.q, form.price, form.disc].every((v) => Number.isFinite(v) && v >= 0)) return U.toast('Số lượng, đơn giá, giảm giá phải là số từ 0 trở lên.');
      if (form.disc > form.price * form.q) return U.toast('Giảm giá đang lớn hơn tiền hàng.');
      if (Object.keys(LABEL).every((k) => form[k] === now[k])) return U.toast('Chưa đổi gì.');
      if (!confirm(`Lưu chỉnh sửa cho đơn ${row.id}?`)) return undefined;
      return commit(update(edits, row.key, row.lid, file, form), `Đã sửa đơn ${row.id}`);
    };
    const revert = () => {
      if (!confirm(`Bỏ mọi chỉnh sửa của đơn ${row.id} và lấy lại số trong file?`)) return;
      commit(update(edits, row.key, row.lid, file, null), `Đã bỏ chỉnh sửa đơn ${row.id}`);
    };

    const body = h('div', null,
      h('div', { class: 'hint' }, `${row.src} · ${U.dateVN(row.d)} ${row.time}. Kênh bán và trạng thái áp cho cả đơn. Chỉnh sửa được giữ khi nhập file mới và chỉ lưu trên máy này.`),
      V.fields(
        V.field('Kênh bán', pick('ch', channels)),
        V.field('Trạng thái', pick('st', statuses)),
        V.field('Mã SKU', text('sku')),
        V.field('Tên sản phẩm', text('name'), { cls: 'sfq' }),
        V.field('Số lượng', number('q')),
        V.field('Đơn giá', number('price')),
        V.field('Giảm giá cả dòng', number('disc'))),
      V.filterSum('Thành tiền: ', total),
      changed.length ? h('div', { class: 'mute', style: { marginTop: '10px' } }, 'Theo file: ' + changed.map((k) => `${LABEL[k]} ${typeof file[k] === 'number' ? U.vnd(file[k]) : file[k] || '(trống)'}`).join(' · ')) : null,
      V.chipRow(null,
        h('button', { class: 'btn pri', onclick: save }, 'Lưu'),
        row.edited ? h('button', { class: 'btn', onclick: revert }, 'Bỏ chỉnh sửa') : null,
        h('button', { class: 'btn', onclick: () => box.close() }, 'Đóng')));
    box = U.modal(`Sửa đơn ${row.id}`, body, { width: '640px' });
  };
})(typeof window !== 'undefined' ? window : globalThis);
