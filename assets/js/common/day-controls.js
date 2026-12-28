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

  V.baseRow = (current, onPick) => V.chipRow('So với', SD.dayModel.BASES.map(([k, label]) => V.chip(label, { on: current === k, onClick: () => onPick(k) })));

  /* thanh ghim gọn: hiện khi thẻ ngày đã cuộn khuất, chỉ còn ngày, mốc so sánh và nút Bộ lọc.
     Gắn vào body vì thẻ có backdrop-filter, position: fixed bên trong sẽ lệch */
  const pin = h('div', { class: 'daypin', hidden: true });
  let watched = null;
  const place = () => {
    const head = [...document.querySelectorAll('.topbar, .mbar')].find((e) => e.offsetParent !== null && getComputedStyle(e).position === 'sticky');
    const top = head ? head.getBoundingClientRect().bottom : 0;
    const r = watched && watched.isConnected ? watched.getBoundingClientRect() : null;
    pin.hidden = !r || r.bottom > top;
    if (!pin.hidden) Object.assign(pin.style, { top: top + 6 + 'px', left: r.left + 'px', width: r.width + 'px' });
  };
  addEventListener('scroll', place, { passive: true });
  addEventListener('resize', place);

  function pinFor(card, { dates, day, onDay, base, onBase }) {
    /* đổi ngày, đổi mốc thì giữ nguyên chỗ đang xem để so sánh */
    const stay = (change) => (v) => { const y = window.scrollY; change(v); window.scrollTo(0, y); place(); };
    const openFilters = () => {
      const toggle = card.querySelector('.ftoggle');
      if (toggle.offsetParent !== null) toggle.click(); // điện thoại: mở bảng lọc tại chỗ
      else window.scrollTo(0, 0);
    };
    watched = card;
    pin.replaceChildren(V.dayNav({ dates, day, onDay: stay(onDay) }),
      ...(base ? [V.lbl('So với'), V.select(SD.dayModel.BASES, base, stay(onBase), { 'aria-label': 'So với' })] : []),
      h('button', { type: 'button', class: 'btn', title: 'Bộ lọc', 'aria-label': 'Bộ lọc', onclick: openFilters }, SD.u.ico('sliders'), h('span', { class: 'txt' }, ' Bộ lọc')));
    if (!pin.isConnected) document.body.append(pin);
    requestAnimationFrame(place);
  }

  /* một thẻ duy nhất đầu tab Theo ngày: ngày và mốc so sánh cùng hàng, bộ lọc ở hàng dưới.
     Trên điện thoại chỉ còn hàng ngày và nút bộ lọc. Bỏ dates khi không có ngày nào để chọn */
  V.dayCard = ({ dates, day, onDay, base, onBase }, ...rows) => {
    const card = V.filterCard(base ? V.baseRow(base, onBase) : null, ...rows);
    card.classList.add('daybar');
    card.querySelector('.ftoggle').setAttribute('aria-label', 'Bộ lọc');
    if (dates) {
      card.prepend(V.dayNav({ dates, day, onDay }));
      pinFor(card, { dates, day, onDay, base, onBase });
    }
    return card;
  };

  /* đang xem ngày mặc định mà không phải hôm nay thì nói rõ; người dùng tự chọn ngày thì thôi */
  V.staleDay = (day, today, picked) => (picked || day === today ? null : V.banner('warn', h('b', null, 'Chưa có số ' + SD.u.dateVN(today) + '. '), 'Đang xem ngày gần nhất có số: ' + SD.u.dateVN(day) + '.'));
})();
