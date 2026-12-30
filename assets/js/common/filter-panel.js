/* Bộ lọc chi tiết dùng chung (Đơn hàng, Sản phẩm, Khách hàng). Một trường:
   { k, label, type: 'multi' | 'range' | 'bool' | 'text', get(row) → giá trị hoặc mảng, options?(rows) → [{value, sub?}] }
   Trường 'text' có quick: true là ô tìm nhanh, luôn hiện cạnh nút Bộ lọc.
   state = { open, values: {} } do trang giữ, để vẽ lại không mất lựa chọn. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const EMPTY = '(trống)';
  const BOOL = [['', 'Tất cả'], ['yes', 'Có'], ['no', 'Không']];

  const blank = (v) => v === undefined || v === null || v === '';
  const norm = (s) => SD.combo.norm(s);
  function valuesOf(row, field) {
    const list = [].concat(field.get(row)).map((v) => (blank(v) ? EMPTY : String(v)));
    return list.length ? list : [EMPTY];
  }
  function isOn(field, value) {
    if (field.type === 'multi') return !!(value && value.length);
    if (field.type === 'range') return !!value && !(blank(value.min) && blank(value.max));
    return !!value;
  }
  function match(row, field, value) {
    if (field.type === 'multi') return valuesOf(row, field).some((v) => value.includes(v));
    if (field.type === 'bool') return !!field.get(row) === (value === 'yes');
    if (field.type === 'text') {
      const all = norm([].concat(field.get(row)).join(' '));
      return norm(value).split(/\s+/).every((w) => all.includes(w));
    }
    const n = Number(field.get(row));
    return (blank(value.min) || n >= Number(value.min)) && (blank(value.max) || n <= Number(value.max));
  }
  function apply(rows, fields, values) {
    const on = fields.filter((f) => isOn(f, values[f.k]));
    return on.length ? rows.filter((r) => on.every((f) => match(r, f, values[f.k]))) : rows;
  }
  /* các giá trị đang có trong bảng, để chọn */
  const optionsOf = (rows, field) => (field.options ? field.options(rows)
    : [...new Set(rows.flatMap((r) => valuesOf(r, field)))].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true })).map((value) => ({ value })));

  SD.filters = { EMPTY, isOn, match, apply, optionsOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.filters;
  if (!root.document) return;

  const U = SD.u;
  const h = U.h;

  /* trả { el, apply(dòng) → dòng đã lọc }. onChange: vẽ lại bảng */
  const phone = root.matchMedia ? root.matchMedia('(max-width:1100px)') : { matches: false }; // cùng mốc với filter-sheet.css
  let closeOpen = null; // đóng bảng lọc đang mở
  let backing = 0; // popstate do chính mình gọi history.back()
  if (root.addEventListener) {
    root.addEventListener('popstate', () => { if (backing) backing--; else if (closeOpen && !(history.state && history.state.fpanel)) closeOpen(true); });
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && closeOpen && !document.querySelector('.mask,.pop,.dpick,.colpop')) closeOpen(); });
  }

  U.filterPanel = ({ fields, state, onChange }) => {
    const V = SD.vc;
    let rows = [];
    const head = h('div', { class: 'fpanel-head' });
    const grid = h('div', { class: 'fgrid' });
    const values = state.values;

    const changed = () => { drawHead(); onChange(); };
    /* ô tìm nhanh dựng một lần, ngoài phần vẽ lại, để đang gõ không mất con trỏ */
    const quick = fields.find((f) => f.quick);
    const search = quick ? h('input', { class: 'inp fquick', type: 'search', value: values[quick.k] || '', placeholder: quick.label, 'aria-label': quick.label, oninput: (e) => { values[quick.k] = e.target.value.trim(); changed(); } }) : null;
    const tools = h('div', { class: 'ftools' });
    if (search) head.append(search);
    head.append(tools);
    const chip = (text, remove) => h('span', { class: 'pill' }, text, h('button', { class: 'tagx', type: 'button', title: 'Bỏ lọc ' + text, onclick: () => { remove(); drawGrid(); changed(); } }, '×'));
    function chips(f) {
      const v = values[f.k];
      if (f.type === 'multi') return v.map((x) => chip(`${f.label}: ${x}`, () => { values[f.k] = v.filter((y) => y !== x); }));
      const shown = f.type === 'bool' ? (v === 'yes' ? 'Có' : 'Không') : f.type === 'range' ? [blank(v.min) ? '' : 'từ ' + U.vnd(Number(v.min)), blank(v.max) ? '' : 'đến ' + U.vnd(Number(v.max))].filter(Boolean).join(' ') : v;
      return [chip(`${f.label}: ${shown}`, () => { delete values[f.k]; })];
    }
    function drawHead() {
      const on = fields.filter((f) => f !== quick && isOn(f, values[f.k]));
      tools.replaceChildren(...[
        h('button', { class: 'btn' + (state.open ? ' pri' : ''), type: 'button', 'aria-expanded': String(!!state.open), onclick: () => setOpen(!state.open) }, U.ico('search'), on.length ? ` Bộ lọc (${on.length})` : ' Bộ lọc'),
        ...on.flatMap(chips),
        on.length ? V.clearBtn(() => { Object.keys(values).forEach((k) => delete values[k]); if (search) search.value = ''; drawGrid(); changed(); }) : null,
      ].filter(Boolean));
    }

    function control(f) {
      if (f.type === 'bool') return V.select(BOOL, values[f.k] || '', (v) => { values[f.k] = v; changed(); });
      if (f.type === 'text') return h('input', { class: 'inp', type: 'search', value: values[f.k] || '', placeholder: 'Gõ để tìm', oninput: (e) => { values[f.k] = e.target.value.trim(); changed(); } });
      if (f.type === 'range') {
        const side = (key, label) => h('input', { class: 'inp', type: 'number', inputmode: 'numeric', placeholder: label, 'aria-label': `${f.label} ${label.toLowerCase()}`, value: (values[f.k] || {})[key] || '', oninput: (e) => { values[f.k] = Object.assign({ min: '', max: '' }, values[f.k], { [key]: e.target.value }); changed(); } });
        return h('span', { class: 'frange' }, side('min', 'Từ'), side('max', 'Đến'));
      }
      const box = U.combo({
        free: false, placeholder: 'Chọn hoặc gõ để tìm', options: () => optionsOf(rows, f).filter((o) => !(values[f.k] || []).includes(o.value)),
        onPick: (o) => { values[f.k] = (values[f.k] || []).concat(o.value); box.input.value = ''; changed(); },
      });
      return box;
    }
    function drawGrid() {
      /* điện thoại: lưới là bảng trượt từ đáy, cần nút đóng (filter-sheet.css) */
      const done = h('div', { class: 'fdone' }, h('button', { class: 'btn pri', type: 'button', onclick: () => setOpen(false) }, 'Xong'));
      grid.replaceChildren(...fields.filter((f) => f !== quick).map((f) => h('label', { class: 'ffield' }, h('span', null, f.label), control(f))), done);
    }

    /* điện thoại: bảng trượt đóng được bằng nút Back và Esc, không rời trang */
    function setOpen(on, fromBack) {
      state.open = on; grid.hidden = !on; drawHead();
      closeOpen = on ? (back) => { if (grid.isConnected) setOpen(false, back); } : null;
      if (on && phone.matches) history.pushState({ fpanel: 1 }, '');
      else if (!on && !fromBack && history.state && history.state.fpanel) { backing++; history.back(); }
    }
    if (state.open) closeOpen = (back) => { if (grid.isConnected) setOpen(false, back); };

    grid.hidden = !state.open;
    drawGrid();
    drawHead();
    return { el: h('div', { class: 'fpanel' }, head, grid), apply(next) { rows = next; return apply(next, fields, values); } };
  };
})(typeof window !== 'undefined' ? window : globalThis);
