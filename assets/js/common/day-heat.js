/* Bản đồ nhiệt tháng × ngày (dùng chung trang Theo ngày của SUNDAY và Tổng quan chung).
   SD.vc.dayHeat({ rows: [{ d, r, partial }], day: ngày đang chọn, onDay, hint: ghi chú thêm }). Số trong ô tính bằng triệu đồng */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  const U = SD.u;
  const V = SD.vc;

  const SHOWN = 12; // tháng gần nhất hiện sẵn, tháng cũ hơn bấm mới bung
  let open = false; // giữ lựa chọn khi trang vẽ lại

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
    const line = (m) => h('tr', null, h('td', null, U.monthVN(m)), nums.map((n) => cell(m, n)));
    const older = months.slice(SHOWN);
    let all = open || older.includes(String(o.day || '').slice(0, 7)); // đang xem ngày cũ thì bung sẵn
    const body = h('tbody', null);
    const more = older.length ? h('button', { class: 'btn', type: 'button', style: { marginTop: '10px' }, onclick: () => { all = open = !all; paintRows(); } }) : null;
    const paintRows = () => {
      body.replaceChildren(...(all ? months : months.slice(0, SHOWN)).map(line));
      if (more) { more.textContent = all ? 'Thu gọn, chỉ 12 tháng gần nhất' : `Xem thêm ${older.length} tháng cũ`; more.setAttribute('aria-expanded', String(all)); }
    };
    paintRows();
    return V.card('Bản đồ nhiệt theo ngày', 'Triệu đồng. Màu đậm là ngày bán nhiều. * là ngày chưa hết. Bấm ô để xem ngày đó' + (o.hint || ''), [h('div', { class: 'tw heat', style: { maxHeight: 'none' } }, h('table', { class: 't' },
      h('thead', null, h('tr', null, h('th', null, 'Tháng'), nums.map((n) => h('th', { class: 'num' }, n)))),
      body)), more]);
  };
})();
