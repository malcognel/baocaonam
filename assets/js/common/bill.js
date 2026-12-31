/* Phiếu "HÓA ĐƠN THANH TOÁN": một khung cho đơn Online và hóa đơn SUNDAY (class .bill ở manage.css). */
(function () {
  'use strict';
  const SD = window.SD;

  /* info: [[nhãn, giá trị]]; cols: [[tên cột, là số]] (cột thứ 3 là tên hàng); rows: mảng ô của từng dòng; foot: ô dòng tổng;
     sums: hai cột, mỗi cột [[nhãn, giá trị, in đậm]] (mục null bỏ qua); actions: nút ở chân popup */
  (SD.vc = SD.vc || {}).bill = ({ sub, info, cols, rows, foot, sums, actions }) => {
    const h = SD.u.h;
    const cls = (c, wrap) => (cols[c][1] ? 'num' : wrap && c === 2 ? 'wrap' : '');
    return h('div', { class: 'bill' },
      h('h3', { class: 'bt' }, 'HÓA ĐƠN THANH TOÁN'),
      h('div', { class: 'bsub' }, sub),
      h('div', { class: 'binfo' }, info.map(([label, value]) => h('div', null, h('b', null, label + ': '), value || '—'))),
      SD.u.sheet.table(cols,
        rows.map((cells) => h('tr', null, cells.map((v, c) => h('td', { class: cls(c, true) }, v)))),
        h('tr', null, foot.map((v, c) => h('td', { class: cls(c) }, v)))),
      h('div', { class: 'bsum' }, sums.map((list) => h('dl', null, list.filter(Boolean).map(([label, value, big]) => [h('dt', { class: big ? 'big' : '' }, label), h('dd', { class: big ? 'big' : '' }, value)])))),
      h('div', { class: 'mfoot' }, actions));
  };
})();
