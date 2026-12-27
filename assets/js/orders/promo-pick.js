/* Tích chọn chương trình từ danh mục (cho một kỳ sale) và ô hiện các chương trình đã tích. */
(function () {
  'use strict';
  const SD = window.SD;
  const S = SD.orders.sales;

  /* tạo mới ngay tại đây thì được tích luôn. onPick(mã[]) khi bấm "Xong" */
  S.promoPicker = ({ edits, picked, write, onPick }) => {
    const U = SD.u;
    const h = U.h;
    const now = new Set(picked);
    const body = h('div');
    const draw = () => {
      const all = S.promos(edits());
      body.replaceChildren(all.length ? h('div', { class: 'promochips' }, all.map((p) => SD.vc.chip(S.promoLabel(p), {
        tag: 'span', on: now.has(p.id), title: [S.typeName(p), p.note].filter(Boolean).join(' · '),
        onClick: () => { if (!now.delete(p.id)) now.add(p.id); draw(); },
      }))) : h('div', { class: 'mute' }, 'Chưa có chương trình nào. Bấm "Tạo chương trình" để tạo.'));
    };
    const create = (e) => S.newPromo(e.currentTarget, { edits, write, onSaved: (id) => { now.add(id); draw(); } });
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
