/* Phần dùng chung cho bảng quản lý kiểu mshopkeeper (Sản phẩm, Đơn hàng):
   thanh công cụ, ô lọc có chọn phép so sánh, thanh phân trang, dòng nhập "nhãn bên trái". */
(function (root) {
  'use strict';
  const U = root.SD.u;
  const { h, ico } = U;

  /* ---------- thanh công cụ ---------- */
  /* opt: readOnly, add, copy, edit, remove, reload, import, export, columns(nút) (bỏ trống thì không có nút). Trả { el, set(số dòng đang chọn) }
     extra: [[icon, nhãn, hàm]] là nút riêng của trang (điện thoại vẫn hiện chữ).
     Nút theo ngữ cảnh: chưa chọn dòng nào thì có Thêm mới, Xóa (nhắc tích dòng), Nạp, Nhập khẩu, Xuất khẩu */
  U.toolbar = (opt) => {
    const make = (icon, label, fn, cls) => h('button', { class: 'tbtn ' + (cls || ''), title: label, 'aria-label': label, onclick: fn }, ico(icon), h('span', null, label));
    const ro = opt.readOnly;
    const add = ro || !opt.add ? null : make('plus', 'Thêm mới', opt.add, 'add');
    const copy = ro || !opt.copy ? null : make('copy', 'Nhân bản', opt.copy);
    const edit = make(ro ? 'search' : 'edit', ro ? 'Xem' : 'Sửa', opt.edit);
    let chosen = 0;
    const remove = ro || !opt.remove ? null : make('trash', 'Xóa', () => (chosen ? opt.remove() : U.toast('Tích ô đầu dòng cần xóa trước.')));
    const info = h('span', { class: 'tinfo' });
    const el = h('div', { class: 'toolbar' }, add, copy, edit, remove, make('refresh', 'Nạp', opt.reload), !ro && opt.import ? make('up', 'Nhập khẩu', opt.import) : null, opt.export ? make('down', 'Xuất khẩu', opt.export) : null, opt.columns ? make('sliders', 'Cột', (e) => opt.columns(e.currentTarget)) : null, (opt.extra || []).map(([icon, label, fn]) => make(icon, label, fn, 'keep')), info);
    const set = (n) => {
      if (copy) copy.hidden = n !== 1;
      edit.hidden = n !== 1;
      chosen = n;
      info.textContent = n ? `Đã chọn ${n}` : '';
    };
    set(0);
    return { el, set };
  };

  /* ---------- lọc theo cột ---------- */
  const OPS = {
    text: [['*', 'Chứa'], ['=', 'Bằng'], ['^', 'Bắt đầu'], ['$', 'Kết thúc'], ['!', 'Không chứa']],
    num: [['≤'], ['≥'], ['='], ['<'], ['>']],
    date: [['='], ['≤'], ['≥']],
  };
  const CMP = { '=': (a, b) => a === b, '≤': (a, b) => a <= b, '≥': (a, b) => a >= b, '<': (a, b) => a < b, '>': (a, b) => a > b };
  const TEXT = { '*': (a, b) => a.includes(b), '=': (a, b) => a === b, '^': (a, b) => a.startsWith(b), '$': (a, b) => a.endsWith(b), '!': (a, b) => !a.includes(b) };
  const low = (v) => String(v === null || v === undefined ? '' : v).trim().toLowerCase();

  /* kind: 'text' | 'num' | 'date' | [[giá trị, nhãn]]. f: chuỗi (danh sách) hoặc { op, v } */
  function match(kind, value, f) {
    if (Array.isArray(kind)) return !f || f.split('|').includes(String(value)); // lựa chọn gộp: 'a|b'
    if (!f || f.v === undefined || f.v === '') return true;
    const op = f.op || OPS[kind][0][0];
    if (kind === 'text') return TEXT[op](low(value), low(f.v));
    if (kind === 'date') return !!value && CMP[op](String(value).slice(0, 10), f.v);
    const x = Number(String(f.v).replace(/[.\s]/g, '').replace(',', '.'));
    return !Number.isFinite(x) || CMP[op](Number(value), x);
  }

  function filterCell(col, state, onChange) {
    if (!col.filter) return h('th');
    if (Array.isArray(col.filter)) {
      return h('th', null, h('select', { class: 'sel', 'aria-label': 'Lọc ' + col.label, onchange: (e) => { state[col.k] = e.target.value; onChange(); } },
        [['', 'Tất cả'], ...col.filter].map(([v, l]) => h('option', { value: v, selected: (state[col.k] || '') === v }, l))));
    }
    const cur = () => state[col.k] || { op: OPS[col.filter][0][0], v: '' };
    const set = (patch) => { state[col.k] = Object.assign({}, cur(), patch); onChange(); };
    return h('th', null, h('div', { class: 'fc' },
      h('select', { class: 'fop', 'aria-label': 'Kiểu lọc ' + col.label, onchange: (e) => set({ op: e.target.value }) },
        OPS[col.filter].map(([v, l]) => h('option', { value: v, title: l || null, selected: cur().op === v }, v))),
      col.filter === 'date'
        ? root.SD.vc.dateInput(cur().v, (v) => set({ v }), { clearable: true, 'aria-label': 'Lọc ' + col.label })
        : h('input', { class: 'inp', type: 'text', 'aria-label': 'Lọc ' + col.label, inputmode: col.filter === 'num' ? 'numeric' : null, value: cur().v, oninput: (e) => set({ v: e.target.value }) })));
  }

  /* ---------- phân trang ---------- */
  /* trả các nút « ‹ Trang [n] trên N › », cỡ trang và "Hiển thị a - b trên n kết quả" */
  function pager({ page, pages, size, total, go, resize }) {
    const nav = (label, to, title) => h('button', { class: 'btn', title, disabled: to === page || to < 0 || to >= pages, onclick: () => go(to) }, label);
    const box = h('input', { class: 'inp pno', type: 'number', min: '1', max: String(pages), value: page + 1, 'aria-label': 'Số trang', onchange: (e) => go(Math.min(pages, Math.max(1, Math.round(Number(e.target.value) || 1))) - 1) });
    const from = total ? page * size + 1 : 0;
    return [
      nav('«', 0, 'Trang đầu'), nav('‹', page - 1, 'Trang trước'),
      h('span', null, 'Trang'), box, h('span', null, `trên ${pages}`),
      nav('›', page + 1, 'Trang sau'), nav('»', pages - 1, 'Trang cuối'),
      h('select', { class: 'sel', 'aria-label': 'Số dòng mỗi trang', onchange: (e) => resize(Number(e.target.value)) }, [20, 50, 100].map((n) => h('option', { value: n, selected: n === size }, n))),
      h('span', { class: 'sp' }),
      h('span', null, `Hiển thị ${from} - ${Math.min(total, (page + 1) * size)} trên ${total.toLocaleString('vi-VN')} kết quả`),
    ];
  }

  /* bảng kẻ ô tĩnh hoặc có ô nhập. cols: [[nhãn, là số]]; rows: các <tr>; foot: <tr> */
  const table = (cols, rows, foot, cls) => h('div', { class: 'tw' }, h('table', { class: 't sheet ' + (cls || '') },
    h('thead', null, h('tr', null, cols.map(([label, num]) => h('th', { class: num ? 'num' : '' }, label)))),
    rows.tagName === 'TBODY' ? rows : h('tbody', null, rows), foot ? h('tfoot', null, foot) : null));

  U.sheet = { match, filterCell, pager, table };

  /* ---------- popup nhập liệu ---------- */
  U.numOr = (v) => (v === '' ? NaN : Number(v)); // ô số bỏ trống là chưa hợp lệ, không phải 0
  U.btn = (icon, label, onclick, cls) => h('button', { class: 'btn ' + (cls || ''), onclick }, ico(icon), label);
  const manyPicks = (el) => el && el.querySelector && (el.matches('.fradios,.promochips') || el.querySelector('.fradios,.promochips'));
  U.formRow = (label, control, required) => h(manyPicks(control) ? 'div' : 'label', { class: 'frow' }, h('span', null, label, required ? h('b', { class: 'req' }, ' *') : null), control);

  /* popup có hỏi trước khi bỏ nội dung đang sửa. Trả { touch, open(body), close, leave } */
  U.editModal = (title) => {
    let dirty = false;
    let box = null;
    const mayLeave = () => !dirty || confirm('Bỏ những gì vừa sửa?');
    return {
      touch() { dirty = true; },
      open(body) { box = U.modal(title, body, { width: '1100px', guard: mayLeave }); },
      close() { box.close(); },
      leave() { if (mayLeave()) box.close(); },
    };
  };
  /* chân popup nhập liệu. save('save' | 'copy' | 'new'); single: chỉ có nút Lưu */
  U.saveFoot = ({ readOnly, single, save, leave, remove }) => h('div', { class: 'mfoot' },
    readOnly ? null : [
      U.btn('check', 'Lưu', () => save('save'), 'pri'),
      single ? null : U.btn('copy', 'Lưu và nhân bản', () => save('copy')),
      single ? null : U.btn('plus', 'Lưu và thêm mới', () => save('new'))],
    U.btn('close', readOnly ? 'Đóng' : 'Hủy bỏ', leave),
    remove && !readOnly ? U.btn('trash', 'Xóa', remove, 'danger') : null);

  /* hoàn tác những thứ vừa bỏ trong popup (chưa lưu), cái bỏ sau lấy lại trước. Trả { el, push(câu, hàm lấy lại), clear() } */
  U.undoStack = () => {
    const el = h('div');
    let list = [];
    const draw = () => {
      const last = list[list.length - 1];
      el.replaceChildren(...(last ? [root.SD.vc.undoBanner([last.message], () => { list.pop(); last.restore(); draw(); })] : []));
    };
    return { el, push(message, restore) { list.push({ message, restore }); draw(); }, clear() { list = []; draw(); } };
  };
})(typeof window !== 'undefined' ? window : globalThis);
