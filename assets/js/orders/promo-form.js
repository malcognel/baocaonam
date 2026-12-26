/* Chương trình khuyến mãi: popup tạo, sửa (danh mục chung), popup tích chọn cho một kỳ và ô hiện các chương trình đã tích. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const S = NS.sales;
  const HINT = { pct: 'Ví dụ: 10%', amt: 'Ví dụ: 50.000đ', multi: 'Ví dụ: mua 2 giảm 15%', gift: 'Ví dụ: tặng 1 vỏ gối', ship: 'Ví dụ: tối đa 30.000đ' };

  /* onSaved(mã): gọi sau khi lưu. orders(): có thì popup sửa thêm nút "Xem đơn" */
  S.editPromo = ({ promo, edits, write, onSaved, orders }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const form = Object.assign({ name: '', kind: 'pct', value: '', note: '' }, promo);
    const input = (k, max, placeholder) => h('input', { class: 'inp', type: 'text', maxlength: max, value: form[k], placeholder, oninput: (e) => { form[k] = e.target.value; } });
    const name = input('name', '60', 'Ví dụ: Giảm 10% toàn bộ gối');
    const value = input('value', '40', HINT[form.kind]);
    const save = async () => {
      const wrong = S.promoError(form, S.promos(edits()), promo && promo.id);
      if (wrong) return U.toast(wrong);
      const label = form.name.trim();
      if (!confirm(promo ? `Sửa chương trình "${label}"? Kỳ sale và đơn đang chọn đổi theo.` : `Thêm chương trình "${label}"?`)) return undefined;
      const id = promo ? promo.id : S.newId();
      if (!(await write(S.savePromo(id, form), `${promo ? 'Đã sửa' : 'Đã thêm'} chương trình ${label}`))) return undefined;
      box.close();
      if (onSaved) onSaved(id);
      return undefined;
    };
    const remove = async () => {
      if (!confirm(`Xóa chương trình "${promo.name}"? Kỳ sale và đơn đang chọn bỏ chương trình này, trên mọi máy. Ngay sau đó có thể Hoàn tác.`)) return;
      if (await write(S.removePromo(promo.id), `Đã xóa chương trình ${promo.name}`)) box.close();
    };
    const box = U.modal(`${promo ? 'Sửa' : 'Thêm'} chương trình`, h('div', null,
      U.formRow('Tên chương trình', name, true),
      U.formRow('Loại', V.select(Object.entries(NS.discount.KINDS), form.kind, (v) => { form.kind = v; value.placeholder = HINT[v]; }), true),
      U.formRow('Mức', value),
      U.formRow('Điều kiện', input('note', '200', 'Ví dụ: đơn từ 500.000đ')),
      h('div', { class: 'mfoot' }, U.btn('check', 'Lưu', save, 'pri'),
        promo ? U.btn('trash', 'Xóa', remove, 'danger') : null, orders ? U.btn('search', 'Xem đơn', orders) : null,
        U.btn('close', 'Đóng', () => box.close()))), { width: '520px' });
    name.focus();
  };

  /* tích chọn chương trình từ danh mục; tạo mới ngay tại đây thì được tích luôn. onPick(mã[]) khi bấm "Xong" */
  S.promoPicker = ({ edits, picked, write, onPick }) => {
    const U = SD.u;
    const h = U.h;
    const now = new Set(picked);
    const body = h('div');
    const draw = () => {
      const all = S.promos(edits());
      body.replaceChildren(all.length ? h('div', { class: 'promochips' }, all.map((p) => SD.vc.chip(S.promoLabel(p), {
        tag: 'span', on: now.has(p.id), title: [NS.discount.KINDS[p.kind], p.note].filter(Boolean).join(' · '),
        onClick: () => { if (!now.delete(p.id)) now.add(p.id); draw(); },
      }))) : h('div', { class: 'mute' }, 'Chưa có chương trình nào. Bấm "Tạo chương trình" để tạo.'));
    };
    const create = () => S.editPromo({ edits, write, onSaved: (id) => { now.add(id); draw(); } });
    const done = () => { box.close(); onPick(S.promos(edits()).filter((p) => now.has(p.id)).map((p) => p.id)); };
    draw();
    const box = U.modal('Chọn chương trình', h('div', null, body,
      h('div', { class: 'mfoot' }, U.btn('check', 'Xong', done, 'pri'), U.btn('plus', 'Tạo chương trình', create), U.btn('close', 'Đóng', () => box.close()))), { width: '520px' });
  };

  /* ô hiện tên chương trình đã tích, bấm để chọn lại */
  S.promoField = ({ edits, picked, write, onPick }) => {
    const h = SD.u.h;
    const names = S.promos(edits()).filter((p) => picked.includes(p.id)).map((p) => p.name).join(', ');
    return h('button', { class: 'otags', type: 'button', title: names || 'Chọn chương trình', onclick: (e) => { e.preventDefault(); S.promoPicker({ edits, picked, write, onPick }); } },
      names || h('span', { class: 'otag add' }, '+ Chọn'));
  };
})();
