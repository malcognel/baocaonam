/* Sửa ngay trong ô của bảng. SD.u.editCell(td, dòng, { type: 'text' | 'select' | 'date', label, value(r), options(r), clearable, save(r, giá trị) })
   Enter hoặc bấm ra ngoài là lưu, Esc là bỏ; không đổi gì thì không lưu. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.u;
  const h = U.h;

  U.editCell = (td, r, ed) => {
    if (td.classList.contains('editing')) return;
    const value = ed.value(r);
    const old = value === null || value === undefined ? '' : String(value);
    if (ed.type === 'date') { U.datePicker(td, { value: old, clearable: ed.clearable, onPick: (v) => { if (v !== old) ed.save(r, v); } }); return; }
    const back = [...td.childNodes];
    const list = ed.type === 'select';
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      td.classList.remove('editing');
      td.replaceChildren(...back);
      if (v !== null && v !== old) ed.save(r, v);
    };
    const field = list
      ? h('select', { class: 'sel', 'aria-label': ed.label, onchange: (e) => finish(e.target.value) }, ed.options(r).map(([v, l]) => h('option', { value: v, selected: v === old }, l)))
      : h('input', { class: 'inp', type: 'text', 'aria-label': ed.label, value: old });
    field.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); finish(null); } else if (e.key === 'Enter' && !list) finish(field.value.trim());
    });
    field.addEventListener('focusout', (e) => { if (!field.contains(e.relatedTarget)) finish(list ? null : field.value.trim()); });
    td.classList.add('editing');
    td.replaceChildren(field);
    field.focus();
    if (list && field.showPicker) { try { field.showPicker(); } catch (e) { /* không tự mở được thì bấm vào ô chọn */ } }
  };
})(typeof window !== 'undefined' ? window : globalThis);
