/* Popup khai kỳ sale (thêm nhiều kỳ một lượt, sửa một kỳ) và khai chương trình khuyến mãi. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const S = NS.sales;

  /* ba ô của một kỳ: tên và hai ngày, ghi thẳng vào form */
  const fields = (form) => {
    const h = SD.u.h;
    const name = h('input', { class: 'inp', type: 'text', maxlength: '40', value: form.name, placeholder: 'Ví dụ: Sale 12.12', 'aria-label': 'Tên kỳ sale', oninput: (e) => { form.name = e.target.value; } });
    const day = (k, label) => SD.vc.dateInput(form[k], (v) => { form[k] = v; }, { 'aria-label': label });
    return { name, from: day('from', 'Từ ngày'), to: day('to', 'Đến ngày') };
  };

  /* popup thêm kỳ sale, một hoặc nhiều kỳ một lượt; ngày điền sẵn theo date.
     onSaved(mã, kỳ): kỳ vừa thêm chứa ngày date, không có thì kỳ đầu */
  S.addSales = ({ date, edits, write, onSaved }) => {
    const U = SD.u;
    const h = U.h;
    const start = date || SD.periods.today();
    const forms = [{ name: '', from: start, to: start }];
    const listBox = h('div');
    const rows = []; // ô của mỗi dòng dựng một lần, thêm dòng không mất chữ đang gõ
    function add() {
      const last = forms[forms.length - 1];
      forms.push({ name: '', from: last.from, to: last.to });
      draw();
      rows[rows.length - 1].name.focus();
    }
    function draw() {
      listBox.replaceChildren(...forms.map((form, i) => {
        if (!rows[i]) rows[i] = fields(form);
        const r = rows[i];
        return h('div', { class: 'salerow' },
          h('div', { class: 'sn' }, r.name), h('span', { class: 'mute' }, 'từ'), r.from, h('span', { class: 'mute' }, 'đến'), r.to,
          forms.length > 1 ? h('button', { class: 'btn', type: 'button', title: 'Bỏ dòng này', 'aria-label': 'Bỏ dòng này', onclick: () => { forms.splice(i, 1); rows.splice(i, 1); draw(); } }, U.ico('close')) : null);
      }));
    }
    const save = async () => {
      const made = S.batch(forms, S.list(edits()), S.newId);
      if (made.error) return U.toast(made.error);
      const names = made.added.map((x) => x.name).join(', ');
      const what = made.added.length === 1 ? `kỳ sale ${names}` : `${made.added.length} kỳ sale: ${names}`;
      if (!confirm(`Thêm ${what}?`)) return undefined;
      if (!(await write(made.changes, `Đã thêm ${what}`))) return undefined;
      box.close();
      const hit = made.added.find((x) => date && x.from <= date && date <= x.to) || made.added[0];
      if (onSaved) await onSaved(hit.id, hit);
      return undefined;
    };
    draw();
    const box = U.modal('Thêm kỳ sale', h('div', null, listBox,
      h('div', { class: 'mfoot' }, U.btn('check', 'Lưu', save, 'pri'), U.btn('plus', 'Thêm kỳ nữa', add), U.btn('close', 'Đóng', () => box.close()))), { width: '640px' });
    rows[0].name.focus();
  };

  /* popup sửa một kỳ sale; không truyền sale thì mở popup thêm */
  S.editSale = (opt) => {
    const { sale, edits, write } = opt;
    if (!sale) return S.addSales(opt);
    const U = SD.u;
    const h = U.h;
    const form = { name: sale.name, from: sale.from, to: sale.to };
    const { name, from, to } = fields(form);
    const save = async () => {
      const wrong = S.error(form, S.list(edits()), sale.id);
      if (wrong) return U.toast(wrong);
      if (!confirm(`Sửa kỳ sale "${sale.name}"? Đơn đang chọn kỳ này đổi theo.`)) return undefined;
      if (await write(S.saveChanges(sale.id, form), `Đã sửa kỳ sale ${form.name.trim()}`)) box.close();
      return undefined;
    };
    const remove = async () => {
      if (!confirm(`Xóa kỳ sale "${sale.name}" và các chương trình của nó? Đơn đang chọn kỳ này thành chưa chọn, trên mọi máy. Ngay sau đó có thể Hoàn tác.`)) return;
      if (await write(S.removeChanges(sale.id), `Đã xóa kỳ sale ${sale.name}`)) box.close();
    };
    const box = U.modal('Sửa kỳ sale', h('div', null,
      U.formRow('Tên kỳ sale', name, true),
      U.formRow('Từ ngày', from, true),
      U.formRow('Đến ngày', to, true),
      h('div', { class: 'mfoot' }, U.btn('check', 'Lưu', save, 'pri'), U.btn('trash', 'Xóa', remove, 'danger'), U.btn('close', 'Đóng', () => box.close()))), { width: '520px' });
    name.focus();
    return undefined;
  };

  /* popup thêm, sửa một chương trình trong kỳ sale */
  S.editPromo = ({ sale, promo, edits, write }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const HINT = { pct: 'Ví dụ: 10%', amt: 'Ví dụ: 50.000đ', multi: 'Ví dụ: mua 2 giảm 15%', gift: 'Ví dụ: tặng 1 vỏ gối', ship: 'Ví dụ: tối đa 30.000đ' };
    const form = Object.assign({ name: '', kind: 'pct', value: '', note: '' }, promo);
    const input = (k, max, placeholder) => h('input', { class: 'inp', type: 'text', maxlength: max, value: form[k], placeholder, oninput: (e) => { form[k] = e.target.value; } });
    const name = input('name', '60', 'Ví dụ: Giảm 10% toàn bộ gối');
    const value = input('value', '40', HINT[form.kind]);
    const save = async () => {
      const wrong = S.promoError(form, S.promos(edits(), sale.id), promo && promo.id);
      if (wrong) return U.toast(wrong);
      const label = form.name.trim();
      if (!confirm(`${promo ? 'Sửa' : 'Thêm'} chương trình "${label}" của kỳ ${sale.name}?`)) return undefined;
      if (await write(S.savePromo(promo ? promo.id : S.newId(), sale.id, form), `${promo ? 'Đã sửa' : 'Đã thêm'} chương trình ${label}`)) box.close();
      return undefined;
    };
    const remove = async () => {
      if (!confirm(`Xóa chương trình "${promo.name}"? Đơn đang chọn chương trình này bỏ chọn, trên mọi máy. Ngay sau đó có thể Hoàn tác.`)) return;
      if (await write(S.removePromo(promo.id), `Đã xóa chương trình ${promo.name}`)) box.close();
    };
    const box = U.modal(`${promo ? 'Sửa' : 'Thêm'} chương trình · ${sale.name}`, h('div', null,
      U.formRow('Tên chương trình', name, true),
      U.formRow('Loại', V.select(Object.entries(NS.discount.KINDS), form.kind, (v) => { form.kind = v; value.placeholder = HINT[v]; }), true),
      U.formRow('Mức', value),
      U.formRow('Điều kiện', input('note', '200', 'Ví dụ: đơn từ 500.000đ')),
      h('div', { class: 'mfoot' }, U.btn('check', 'Lưu', save, 'pri'),
        promo ? U.btn('trash', 'Xóa', remove, 'danger') : null, U.btn('close', 'Đóng', () => box.close()))), { width: '520px' });
    name.focus();
  };
})();
