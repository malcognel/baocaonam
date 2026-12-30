/* Điều khiển của tab Theo ngày, dùng chung cho Tổng quan chung, moments, SUNDAY, Doanh số Online:
   tab Theo kỳ / Theo ngày, thẻ điều khiển (ngày, mốc so sánh, bộ lọc), báo "chưa có số hôm nay".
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
    return h('div', { class: 'daynav' }, step(-1, '‹', 'Ngày trước'),
      V.dateInput(day, (v) => onDay(dates.includes(v) ? v : day), { min: dates[0], max: dates[dates.length - 1], 'aria-label': 'Ngày xem' }),
      step(1, '›', 'Ngày sau'));
  };

  /* bases: trang có ít mốc hơn thì truyền danh sách riêng [[khóa, chữ]] */
  V.baseRow = (current, onPick, bases = SD.dayModel.BASES) => V.chipRow('So với', bases.map(([k, label]) => V.chip(label, { on: current === k, onClick: () => onPick(k) })));

  /* một thẻ duy nhất đầu tab Theo ngày: ngày và mốc so sánh cùng hàng, bộ lọc ở hàng dưới.
     Trên điện thoại chỉ còn hàng ngày và nút bộ lọc. Bỏ dates khi không có ngày nào để chọn */
  V.dayCard = ({ dates, day, onDay, base, onBase, bases = base && SD.dayModel.BASES }, ...rows) => {
    const baseRow = base ? V.baseRow(base, onBase, bases) : null;
    if (baseRow) baseRow.classList.add('daybase'); // thanh ghim đã có ô So với riêng
    const card = V.filterCard(baseRow, ...rows);
    card.classList.add('daybar');
    card.querySelector('.ftoggle').setAttribute('aria-label', 'Bộ lọc');
    if (dates) {
      card.prepend(V.dayNav({ dates, day, onDay }));
      card.pinHead = () => [V.dayNav({ dates, day, onDay }), // thanh ghim (common/filter-pin.js) có ngày và mốc riêng
        ...(base ? [V.lbl('So với'), V.select(bases, base, onBase, { 'aria-label': 'So với' })] : [])];
    }
    return card;
  };

  /* đang xem ngày mặc định mà không phải hôm nay thì nói rõ; người dùng tự chọn ngày thì thôi */
  V.staleDay = (day, today, picked) => (picked || day === today ? null : V.banner('warn', h('b', null, 'Chưa có số ' + SD.u.dateVN(today) + '. '), 'Đang xem ngày gần nhất có số: ' + SD.u.dateVN(day) + '.'));
})();
