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

  /* thanh ghim: hiện khi thẻ ngày đã cuộn khuất, gồm ngày, mốc so sánh và các hàng lọc. Lọc và đổi ngày tại chỗ, không nhảy lên đầu trang.
     Máy tính: mượn chính các hàng lọc của thẻ (giữ nguyên sự kiện), cuộn lại thì trả về. Điện thoại: nút Bộ lọc mở bảng trượt.
     Gắn vào body vì thẻ có backdrop-filter, position: fixed bên trong sẽ lệch */
  const pin = h('div', { class: 'daypin', hidden: true });
  let watched = null, lent = [], route = null;
  let hold = null; // chỗ đang xem khi bấm trên thanh ghim, để trang vẽ lại xong thì về đúng chỗ
  const giveBack = () => {
    lent.forEach(([node, mark]) => mark.replaceWith(node));
    lent = [];
    if (watched) watched.style.minHeight = '';
  };
  const lend = () => {
    const rows = [...watched.querySelectorAll('.sfbody > .sfrow:not(.daybase)')]; // chỉ hàng chip lọc; nút tải dữ liệu ở lại thẻ
    watched.style.minHeight = watched.offsetHeight + 'px'; // thẻ giữ chiều cao, trang không bị giật
    lent = rows.map((node) => { const mark = document.createComment(''); node.replaceWith(mark); pin.append(node); return [node, mark]; });
  };
  const place = () => {
    const head = [...document.querySelectorAll('.topbar, .mbar')].find((e) => e.offsetParent !== null && getComputedStyle(e).position === 'sticky');
    const top = head ? head.getBoundingClientRect().bottom : 0;
    const r = watched && watched.isConnected ? watched.getBoundingClientRect() : null;
    pin.hidden = !r || r.bottom > top;
    if (!r) return;
    const phone = watched.querySelector('.ftoggle').offsetParent !== null;
    const more = pin.querySelector('.daymore');
    if (more) more.hidden = !phone;
    if (pin.hidden || phone) { if (lent.length) giveBack(); } else if (!lent.length) lend();
    if (pin.hidden) return;
    Object.assign(pin.style, { top: top + 6 + 'px', left: r.left + 'px', width: r.width + 'px' });
    if (hold !== null) hold = window.scrollY;
  };
  addEventListener('scroll', place, { passive: true });
  addEventListener('resize', place);
  /* bấm trên thanh ghim thì nhớ chỗ; bấm nơi khác (trừ hộp chọn đang mở) thì thôi */
  addEventListener('click', (e) => {
    if (pin.contains(e.target)) hold = window.scrollY;
    else if (!e.target.closest('.pop')) hold = null;
  }, true);

  function pinFor(card, { dates, day, onDay, base, onBase }) {
    const here = SD.state && SD.state.route;
    const back = here === route ? hold : null;
    route = here;
    watched = card;
    lent = []; // thẻ cũ đã bỏ, các hàng mượn của nó bỏ theo
    pin.replaceChildren(V.dayNav({ dates, day, onDay }),
      ...(base ? [V.lbl('So với'), V.select(SD.dayModel.BASES, base, onBase, { 'aria-label': 'So với' })] : []),
      h('button', { type: 'button', class: 'btn daymore', hidden: true, title: 'Bộ lọc', 'aria-label': 'Bộ lọc', onclick: () => card.querySelector('.ftoggle').click() }, SD.u.ico('sliders'), h('span', { class: 'txt' }, ' Bộ lọc')));
    if (!pin.isConnected) document.body.append(pin);
    if (back === null) requestAnimationFrame(place);
    else setTimeout(() => { window.scrollTo(0, back); place(); });
  }

  /* một thẻ duy nhất đầu tab Theo ngày: ngày và mốc so sánh cùng hàng, bộ lọc ở hàng dưới.
     Trên điện thoại chỉ còn hàng ngày và nút bộ lọc. Bỏ dates khi không có ngày nào để chọn */
  V.dayCard = ({ dates, day, onDay, base, onBase }, ...rows) => {
    const baseRow = base ? V.baseRow(base, onBase) : null;
    if (baseRow) baseRow.classList.add('daybase'); // thanh ghim đã có ô So với riêng
    const card = V.filterCard(baseRow, ...rows);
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
