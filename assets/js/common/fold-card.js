/* Thẻ khép được: mặc định chỉ hiện tiêu đề (và những gì truyền làm body), bấm Mở ra để xem. Trang giữ trạng thái mở.
   V.foldCard(tiêu đề, ghi chú, đang mở, đổi, body) */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  SD.vc.foldCard = (title, hint, open, onToggle, body) => SD.vc.card(title, hint, body || null,
    h('button', { type: 'button', class: 'btn', 'aria-expanded': String(open), onclick: onToggle }, open ? 'Thu gọn ▴' : 'Mở ra ▾'));
})();
