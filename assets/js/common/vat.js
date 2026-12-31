/* Công tắc Chưa VAT / Gồm VAT của các bản đồ nhiệt: một lựa chọn chung, giữ khi vẽ lại.
   V.vat.of(chưa VAT, gồm VAT nếu nguồn có số thật): số đang chọn xem. V.vat.chips(vẽ lại) */
(function () {
  'use strict';
  const SD = window.SD;
  const V = (SD.vc = SD.vc || {});
  let on = false;

  V.vat = {
    on: () => on,
    of: (r, g) => (on ? (g === null || g === undefined ? r * SD.calc.VAT : g) : r),
    chips: (redraw) => SD.u.h('div', { class: 'sfrow' }, V.lbl('Số'), [['Chưa VAT', false], ['Gồm VAT', true]].map(([text, v]) => V.chip(text, { tag: 'button', on: on === v, onClick: () => { on = v; redraw(); } }))),
  };
})();
