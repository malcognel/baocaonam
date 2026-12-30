/* Popup thêm và sửa hồ sơ khách. */
(function () {
  'use strict';
  const SD = window.SD;
  const C = SD.customers;

  /* customer: khách đang sửa (null = thêm mới); taken: các số đã có khách; sources: gợi ý nguồn, tên trường;
     tags: { list(), pick(ids, onDone, vẽ lại) }; onSave(khóa, form); draft: nội dung đã gõ ở lần lưu lỗi */
  C.form = ({ customer, taken, sources, labels, tags, onSave, draft }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const p = (customer && customer.profile) || {};
    const form = {
      phone: customer ? customer.phone : '',
      name: p.name || (customer ? customer.name : ''),
      email: p.email || '', birthday: p.birthday || '', gender: p.gender || '',
      source: p.source || (customer ? customer.source : ''), note: p.note || '',
      addresses: [...(p.addresses || [])],
      fields: (p.fields || []).map((f) => Object.assign({}, f)),
      tags: [...(p.tags || [])],
    };
    Object.assign(form, draft);
    const modal = U.editModal(customer ? `Sửa khách ${customer.name || customer.phone}` : 'Thêm khách hàng');
    const { touch } = modal;
    const undo = U.undoStack();
    const text = (k, type) => h('input', { class: 'inp', type: type || 'text', value: form[k], disabled: k === 'phone' && !!customer, oninput: (e) => { form[k] = e.target.value; touch(); } });

    const tagBox = h('div');
    const drawTags = () => tagBox.replaceChildren(SD.orders.tags.cell(tags.list().filter((t) => form.tags.includes(t.id)), () => tags.pick(form.tags, (ids) => { form.tags = ids; touch(); drawTags(); }, drawTags)));
    drawTags();

    /* danh sách thêm bớt được (địa chỉ, trường tự thêm); bỏ dòng thì hỏi và hoàn tác được */
    function listOf(items, what, add, cells) {
      const box = h('div', { class: 'clist' });
      const draw = () => box.replaceChildren(
        ...items.map((item, i) => h('div', { class: 'crow' }, cells(item, i),
          h('button', { class: 'btn danger', type: 'button', title: 'Bỏ ' + what, 'aria-label': 'Bỏ ' + what, onclick: () => {
            if (!confirm(`Bỏ ${what} này? Ngay sau đó có thể Hoàn tác.`)) return;
            items.splice(i, 1); touch(); draw();
            undo.push(`Đã bỏ ${what}`, () => { items.splice(i, 0, item); touch(); draw(); });
          } }, U.ico('trash')))),
        U.btn('plus', 'Thêm ' + what, () => { items.push(add()); touch(); draw(); }));
      draw();
      return box;
    }
    const addresses = listOf(form.addresses, 'địa chỉ', () => '', (value, i) => h('input', { class: 'inp', type: 'text', 'aria-label': 'Địa chỉ giao hàng', value, oninput: (e) => { form.addresses[i] = e.target.value; touch(); } }));
    const custom = listOf(form.fields, 'trường', () => ({ label: '', value: '' }), (f) => [
      U.combo({ value: f.label, label: 'Tên trường', options: labels, onType: (v) => { f.label = v; touch(); } }),
      h('input', { class: 'inp', type: 'text', 'aria-label': 'Giá trị', placeholder: 'Giá trị', value: f.value, oninput: (e) => { f.value = e.target.value; touch(); } })]);
    const fromOrders = customer ? customer.addresses.filter((a) => !form.addresses.includes(a)) : [];

    const save = () => {
      const error = C.validate(form, customer ? null : taken);
      if (error) return U.toast(error);
      if (!confirm(`Lưu hồ sơ khách ${form.name.trim() || form.phone}?`)) return undefined;
      modal.close();
      return onSave(C.keyOf(form.phone), form);
    };

    modal.open(h('div', null,
      h('div', { class: 'fsec' }, 'Thông tin định danh'),
      h('div', { class: 'binfo' },
        h('div', null,
          U.formRow('Họ tên', text('name')),
          U.formRow('Số điện thoại', text('phone', 'tel'), true),
          U.formRow('Email', text('email', 'email')),
          U.formRow('Ngày sinh', V.dateInput(form.birthday, (v) => { form.birthday = v; touch(); }, { clearable: true }))),
        h('div', null,
          U.formRow('Giới tính', V.select([['', 'Chưa rõ'], ...C.GENDERS.map((g) => [g, g])], form.gender, (v) => { form.gender = v; touch(); })),
          U.formRow('Nguồn khách', U.combo({ value: form.source, label: 'Nguồn khách', options: sources, onType: (v) => { form.source = v; touch(); } })),
          h('div', { class: 'frow' }, h('span', null, 'Tag'), tagBox))),
      undo.el,
      h('div', { class: 'fsec' }, 'Địa chỉ giao hàng'),
      fromOrders.length ? h('div', { class: 'mute' }, 'Đã có từ đơn hàng: ' + fromOrders.join(' · ')) : null,
      addresses,
      h('div', { class: 'fsec' }, 'Trường tự thêm'),
      custom,
      h('div', { class: 'fsec' }, 'Ghi chú nội bộ'),
      h('textarea', { class: 'inp cnote', 'aria-label': 'Ghi chú nội bộ', oninput: (e) => { form.note = e.target.value; touch(); } }, form.note),
      U.saveFoot({ single: true, save, leave: modal.leave })));
  };
})();
