/* Thanh ghim bộ lọc, dùng chung cho mọi trang có V.filterCard: hiện khi thẻ lọc đầu trang đã cuộn khuất. Lọc tại chỗ, không nhảy lên đầu trang.
   Máy tính: mượn chính các hàng chip và ô lọc của thẻ (giữ nguyên sự kiện), cuộn lại thì trả về. Điện thoại: tóm tắt và nút Bộ lọc mở bảng trượt.
   card.pinHead() (nếu có) trả phần đầu thanh, ví dụ ngày và mốc so sánh của V.dayCard.
   Gắn vào body vì thẻ có backdrop-filter, position: fixed bên trong sẽ lệch */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  const V = SD.vc;

  const pin = h('div', { class: 'fpin', hidden: true });
  let watched = null, lent = [], route = null;
  let hold = null; // chỗ đang xem khi bấm trên thanh ghim, để trang vẽ lại xong thì về đúng chỗ

  /* chuyển node làm mất con trỏ đang gõ, nên đặt lại */
  const keepFocus = (move) => {
    const at = document.activeElement;
    move();
    if (at && at !== document.body && at !== document.activeElement && at.isConnected) at.focus({ preventScroll: true });
  };
  const giveBack = () => keepFocus(() => {
    lent.forEach(([node, mark]) => mark.replaceWith(node));
    lent = [];
    if (watched) watched.style.minHeight = '';
  });
  const lend = () => keepFocus(() => {
    const rows = [...watched.querySelectorAll('.sfbody > .sfrow:not(.daybase), .sfbody > .sfgrid > .sf')]; // chỉ chip và ô lọc; nút tải dữ liệu ở lại thẻ
    watched.style.minHeight = watched.offsetHeight + 'px'; // thẻ giữ chiều cao, trang không bị giật
    lent = rows.map((node) => { const mark = document.createComment(''); node.replaceWith(mark); pin.append(node); return [node, mark]; });
  });

  function place() {
    const head = [...document.querySelectorAll('.topbar, .mbar')].find((e) => e.offsetParent !== null && getComputedStyle(e).position === 'sticky');
    const top = head ? head.getBoundingClientRect().bottom : 0;
    const r = watched && watched.isConnected ? watched.getBoundingClientRect() : null;
    pin.hidden = !r || r.bottom > top;
    if (!r) return;
    const phone = watched.querySelector('.ftoggle').offsetParent !== null;
    pin.querySelectorAll('.fpphone').forEach((e) => { e.hidden = !phone; });
    if (pin.hidden || phone) { if (lent.length) giveBack(); } else if (!lent.length) lend();
    if (pin.hidden) return;
    Object.assign(pin.style, { top: top + 6 + 'px', left: r.left + 'px', width: r.width + 'px' });
    if (hold !== null) hold = window.scrollY;
  }

  /* V.filterCard gọi sau mỗi lần dựng thẻ: theo thẻ lọc đầu tiên đang hiện trong trang */
  V.pinRefresh = () => {
    const card = [...document.querySelectorAll('.content .sfbar')].find((e) => e.offsetParent !== null);
    if (!card || card === watched) return place();
    const here = SD.state && SD.state.route;
    const back = here === route ? hold : null;
    route = here;
    if (watched && watched.isConnected) giveBack(); else lent = []; // thẻ cũ đã bỏ, các hàng mượn của nó bỏ theo
    watched = card;
    pin.replaceChildren(...(card.pinHead ? card.pinHead() : [h('span', { class: 'fpsum fpphone', hidden: true }, card.querySelector('.fsum').textContent || 'Bộ lọc')]),
      h('button', { type: 'button', class: 'btn fpmore fpphone', hidden: true, title: 'Bộ lọc', 'aria-label': 'Bộ lọc', onclick: () => card.querySelector('.ftoggle').click() }, SD.u.ico('sliders'), h('span', { class: 'txt' }, ' Bộ lọc')));
    if (!pin.isConnected) document.body.append(pin);
    if (back !== null) window.scrollTo(0, back);
    place();
  };

  addEventListener('scroll', place, { passive: true });
  addEventListener('resize', place);
  /* bấm trên thanh ghim thì nhớ chỗ; bấm nơi khác (trừ hộp chọn đang mở) thì thôi */
  addEventListener('click', (e) => {
    if (pin.contains(e.target)) hold = window.scrollY;
    else if (!e.target.closest('.pop')) hold = null;
  }, true);
})();
