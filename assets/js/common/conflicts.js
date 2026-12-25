/* Bảng "đã sửa trên web, file ghi khác" trong màn xem trước khi nhập file.
   Mặc định giữ bản web; chỗ có def (ô của phần mềm bán hàng) thì mặc định lấy theo file. */
(function () {
  'use strict';
  const SD = window.SD;

  const text = (U, v) => {
    if (v === undefined || v === null || v === '') return '(trống)';
    if (typeof v === 'number') return U.int(v);
    if (typeof v === 'boolean') return v ? 'Có' : 'Không';
    return String(v).replace(/^(\d{4})-(\d\d)-(\d\d)(T|$)/, '$3/$2/$1 ').trim();
  };

  /* list: [{ id, who, field, web, file, def? }]; take: Set mã các chỗ người dùng đổi khác mặc định (bảng tự sửa vào Set này).
     state: giữ trang và thứ tự bảng khi vẽ lại. Không có chỗ nào lệch thì trả null */
  SD.conflictCard = ({ list, take: flip, state, label }) => {
    if (!list.length) return null;
    const U = SD.u;
    const h = U.h;
    const box = h('div', { class: 'card', style: { marginBottom: '12px' } });
    const takes = (c) => flip.has(c.id) !== !!c.def;
    const set = (c, on) => { if (on !== !!c.def) flip.add(c.id); else flip.delete(c.id); };
    const all = (on) => { for (const c of list) set(c, on); draw(); };
    function draw() {
      box.replaceChildren(
        h('h3', null, `${U.int(list.length)} chỗ đã sửa trên web mà file ghi khác`),
        h('div', { class: 'hint' }, 'Tích "Lấy file" là thay bằng số trong file, bỏ tích là giữ bản web.'
          + (list.some((c) => c.def) ? ' Tiền, số lượng, trạng thái được tích sẵn vì phần mềm bán hàng là bản gốc.' : '')),
        h('div', { class: 'ckrow' }, U.btn('check', 'Giữ hết bản web', () => all(false)), U.btn('up', 'Lấy hết theo file', () => all(true))),
        U.dataTable({
          rows: list, state, pageSize: 10, footer: false, cols: [
            { k: 'take', label: 'Lấy file', get: (c) => (takes(c) ? 1 : 0), fmt: (v, c) => h('input', { type: 'checkbox', checked: takes(c), 'aria-label': `Lấy file: ${c.who} ${c.field}`, onclick: (e) => e.stopPropagation(), onchange: (e) => set(c, e.target.checked) }) },
            { k: 'who', label, get: (c) => c.who },
            { k: 'field', label: 'Ô', get: (c) => c.field },
            { k: 'web', label: 'Trên web', cls: 'wrap', get: (c) => text(U, c.web) },
            { k: 'file', label: 'Trong file', cls: 'wrap', get: (c) => text(U, c.file) },
          ],
        }).el);
    }
    draw();
    return box;
  };
})();
