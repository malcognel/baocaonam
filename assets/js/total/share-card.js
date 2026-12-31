/* Thẻ "Tỷ trọng doanh thu" của Tổng quan chung: mỗi chi nhánh một thanh, xếp từ lớn đến nhỏ. */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const { h } = U;

  /* parts: [{ name, value, color }]; value là doanh thu (theo công tắc VAT) của kỳ đang chọn */
  function shareCard(title, parts) {
    const list = [...parts].sort((a, b) => b.value - a.value);
    const total = list.reduce((a, p) => a + Math.max(0, p.value), 0);
    const rows = list.map((p) => {
      const share = total ? Math.max(0, p.value) / total : 0;
      return h('div', { class: 'share-row', title: `${p.name}: ${U.vnd(p.value)} đ` },
        h('span', { class: 'share-name' }, p.name),
        h('span', { class: 'share-track' }, h('span', { style: { width: share * 100 + '%', background: p.color } })),
        h('span', { class: 'share-val' }, h('b', null, U.pct0(share, 1)), ' · ' + U.short(p.value)));
    });
    return SD.vc.card(title, SD.vat.Word() + ' · tổng ' + U.short(total), h('div', { class: 'share' }, rows));
  }

  SD.total.shareCard = shareCard;
})();
