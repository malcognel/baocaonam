/* Ô tag trong bảng Đơn hàng và popup gắn, tạo, sửa, xóa tag. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const T = NS.tags;

  T.chip = (t) => SD.u.h('span', { class: 'otag', style: { background: t.color, color: T.inkOf(t.color) } }, t.name);

  /* ô trong bảng. onOpen = null: chỉ xem */
  T.cell = (tags, onOpen) => {
    const h = SD.u.h;
    if (!onOpen) return h('span', { class: 'otags' }, tags.map(T.chip));
    return h('button', { class: 'otags', type: 'button', title: 'Gắn tag', onclick: (e) => { e.stopPropagation(); onOpen(); } },
      tags.length ? tags.map(T.chip) : h('span', { class: 'otag add' }, '+ Tag'));
  };

  /* open({ row, edits(): store.edits, write(changes, thông báo) → Promise<bool>, draft })
     draft = { ids, onDone(ids) }: chọn trong popup sửa đơn, tag chỉ được gắn khi lưu đơn.
     Dùng cho bản ghi khác (khách hàng): truyền noun (tên bản ghi) và title */
  T.popup = ({ row, edits, write, draft, noun = 'đơn', title }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const saved = () => (draft ? T.list(edits()).filter((t) => draft.ids.includes(t.id)) : T.of(edits(), row.key)).map((t) => t.id);
    const picked = new Set(saved());
    const changed = () => saved().length !== picked.size || saved().some((id) => !picked.has(id));
    const body = h('div');
    let box = null;

    function chooser() {
      const all = T.list(edits());
      const save = async () => {
        const ids = all.filter((t) => picked.has(t.id)).map((t) => t.id);
        if (draft) { draft.onDone(ids); box.close(); return; }
        if (!confirm(`Lưu tag cho đơn ${row.id}?`)) return;
        if (await write(T.assignChanges(row.key, ids), `Đã lưu tag của đơn ${row.id}`)) box.close();
      };
      body.replaceChildren(
        h('div', { class: 'taglist' },
          all.length ? all.map((t) => h('div', null,
            V.chip(t.name, { tag: 'label', dot: t.color, on: picked.has(t.id), onClick: (e) => { e.preventDefault(); picked.has(t.id) ? picked.delete(t.id) : picked.add(t.id); chooser(); } }),
            h('button', { class: 'btn', title: `Sửa tag ${t.name}`, 'aria-label': `Sửa tag ${t.name}`, onclick: () => editor(t) }, U.ico('edit'))))
            : h('div', { class: 'mute' }, 'Chưa có tag nào.')),
        h('div', { style: { marginTop: '12px' } }, U.btn('plus', 'Tạo tag', () => editor(null))),
        h('div', { class: 'mfoot' }, U.btn('check', draft ? 'Chọn' : 'Lưu', save, 'pri'), U.btn('close', 'Đóng', () => (!changed() || confirm('Bỏ thay đổi chưa lưu?')) && box.close())));
    }

    function editor(tag) {
      const form = { name: tag ? tag.name : '', color: tag ? tag.color : T.COLORS[0] };
      const name = h('input', { class: 'inp', type: 'text', maxlength: '30', value: form.name, oninput: (e) => { form.name = e.target.value; show(); } });
      const sample = h('span');
      const swatches = h('div', { class: 'swatches' });
      const show = () => sample.replaceChildren(T.chip({ name: form.name || 'Tag', color: form.color }));
      const paint = () => {
        swatches.replaceChildren(
          ...T.COLORS.map((c) => h('button', { class: 'swatch' + (c === form.color ? ' on' : ''), type: 'button', style: { background: c }, 'aria-label': 'Màu ' + c, onclick: () => { form.color = c; paint(); } })),
          h('input', { type: 'color', value: form.color, title: 'Màu khác', 'aria-label': 'Màu khác', oninput: (e) => { form.color = e.target.value; show(); } }));
        show();
      };
      const save = async () => {
        const error = T.nameError(form.name, T.list(edits()), tag && tag.id);
        if (error) return U.toast(error);
        const label = form.name.trim();
        if (!confirm(tag ? `Sửa tag "${tag.name}"? Mọi ${noun} đang gắn tag này đổi theo.` : `Tạo tag "${label}"?`)) return undefined;
        const id = tag ? tag.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        if (!(await write(T.saveChanges(id, label, form.color), `${tag ? 'Đã sửa' : 'Đã tạo'} tag ${label}`))) return undefined;
        if (!tag) picked.add(id); // tag vừa tạo được chọn sẵn cho đơn này
        return chooser();
      };
      const remove = async () => {
        if (!confirm(`Xóa tag "${tag.name}"? Tag bị gỡ khỏi mọi ${noun}, trên mọi máy. Ngay sau đó có thể Hoàn tác.`)) return;
        if (!(await write(T.removeChanges(tag.id), `Đã xóa tag ${tag.name}`))) return;
        picked.delete(tag.id);
        chooser();
      };
      paint();
      body.replaceChildren(
        U.formRow('Tên tag', name, true),
        h('div', { class: 'frow' }, h('span', null, 'Màu'), swatches),
        h('div', { class: 'frow' }, h('span', null, 'Xem trước'), sample),
        h('div', { class: 'mfoot' }, U.btn('check', tag ? 'Lưu tag' : 'Tạo tag', save, 'pri'),
          tag ? U.btn('trash', 'Xóa tag', remove, 'danger') : null, U.btn('close', 'Quay lại', chooser)));
      name.focus();
    }

    chooser();
    box = U.modal(title || (row.id ? `Tag · đơn ${row.id}` : 'Tag · đơn mới'), body, { width: '520px', guard: () => !changed() || confirm('Bỏ thay đổi chưa lưu?') });
  };
})();
