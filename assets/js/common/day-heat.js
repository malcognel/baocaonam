/* Bản đồ nhiệt tháng × ngày (dùng chung trang Theo ngày của SUNDAY và Tổng quan chung).
   SD.vc.dayHeat({ rows: [{ d, r, partial }], day: ngày đang chọn, onDay, hint: ghi chú thêm }). Số trong ô tính bằng triệu đồng */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  const U = SD.u;
  const V = SD.vc;

  V.dayHeat = (o) => {
    const months = [...new Set(o.rows.map((x) => x.d.slice(0, 7)))].reverse();
    const by = new Map(o.rows.map((x) => [x.d, x]));
    const paint = V.heatBg(Math.max(1, ...o.rows.map((x) => x.r)));
    const cell = (m, day) => {
      const d = m + '-' + String(day).padStart(2, '0');
      const x = by.get(d);
      if (!x) return h('td', { class: 'num' });
      return h('td', { class: 'num', style: { background: paint(x.r), cursor: 'pointer', fontWeight: d === o.day ? '800' : '' }, title: `${U.dateVN(d)}: ${U.vnd(x.r)} đ${x.partial ? ' (chưa hết ngày)' : ''}`, onclick: () => o.onDay(d) }, Math.round(x.r / 1e6) + (x.partial ? '*' : ''));
    };
    const nums = Array.from({ length: 31 }, (_, i) => i + 1);
    return V.card('Bản đồ nhiệt theo ngày', 'Triệu đồng. Màu đậm là ngày bán nhiều. * là ngày chưa hết. Bấm ô để xem ngày đó' + (o.hint || ''), h('div', { class: 'tw heat', style: { maxHeight: 'none' } }, h('table', { class: 't' },
      h('thead', null, h('tr', null, h('th', null, 'Tháng'), nums.map((n) => h('th', { class: 'num' }, n)))),
      h('tbody', null, months.map((m) => h('tr', null, h('td', null, U.monthVN(m)), nums.map((n) => cell(m, n))))))));
  };
})();
