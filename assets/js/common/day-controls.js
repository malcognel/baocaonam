/* Điều khiển của tab Theo ngày, dùng chung cho Tổng quan chung, moments, SUNDAY, Doanh số Online:
   tab Theo kỳ / Theo ngày, hàng chọn ngày, hàng mốc so sánh, báo "chưa có số hôm nay".
   Trang nào có tab khai dayView trong shell/routes.js; app.js vẽ tab và chọn view */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  const V = SD.vc;

  V.viewTabs = (current, onPick) => h('div', { class: 'viewtabs', role: 'tablist' },
    [['period', 'Theo kỳ'], ['day', 'Theo ngày']].map(([k, label]) => h('button', {
      type: 'button', role: 'tab', 'aria-selected': String(current === k), class: 'chip' + (current === k ? ' on' : ''),
      onclick: () => { if (current !== k) onPick(k); },
    }, label)));

  /* dates: các ngày có số (tăng dần); day: ngày đang xem. Chọn ngày không có số thì giữ nguyên */
  V.dayNav = ({ dates, day, onDay }) => {
    const at = dates.indexOf(day);
    const step = (n, label, title) => h('button', { type: 'button', class: 'btn', title, 'aria-label': title, disabled: !dates[at + n], onclick: () => onDay(dates[at + n]) }, label);
    return V.chipRow('Ngày', step(-1, '‹', 'Ngày trước'),
      V.dateInput(day, (v) => onDay(dates.includes(v) ? v : day), { min: dates[0], max: dates[dates.length - 1], 'aria-label': 'Ngày xem' }),
      step(1, '›', 'Ngày sau'));
  };

  V.baseRow = (current, onPick) => V.chipRow('So với', SD.dayModel.BASES.map(([k, label]) => V.chip(label, { on: current === k, onClick: () => onPick(k) })));

  /* đang xem ngày mặc định mà không phải hôm nay thì nói rõ; người dùng tự chọn ngày thì thôi */
  V.staleDay = (day, today, picked) => (picked || day === today ? null : V.banner('warn', h('b', null, 'Chưa có số ' + SD.u.dateVN(today) + '. '), 'Đang xem ngày gần nhất có số: ' + SD.u.dateVN(day) + '.'));
})();
