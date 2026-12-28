/* V.filterCard: thẻ bộ lọc dùng chung. Máy tính: hiện thẳng trong thẻ.
   Từ 1100px trở xuống: nút "Bộ lọc" + một dòng tóm tắt, bấm thì bảng trượt từ đáy lên (assets/css/filter-sheet.css).
   Trang vẽ lại thì bảng vẫn mở, giữ chỗ cuộn. Quy tắc: COMPONENTS.md, "Nguyên tắc giao diện điện thoại" */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const { h } = U;
  const V = SD.vc;
  const phone = matchMedia('(max-width:1100px)');
  const ABOVE = '.mask,.smask,.dpick,.pop'; // lớp nổi mở từ trong bảng: Esc, bấm nền đóng chúng trước
  let scrolled = 0, pageY = 0, hadPop = false, backing = 0; // backing: popstate do chính close() gây ra
  V.filterOpen = false;

  const own = (n) => [...n.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('').trim();
  /* dòng tóm tắt đọc từ chính các điều khiển đang chọn; "Tất cả" không tính là lọc */
  function summary(body) {
    const all = [...body.querySelectorAll('.chip.on, select.sel, .datebox>.sel, input.inp, .gbtn')].map((el) =>
      el.tagName === 'SELECT' ? (el.selectedOptions[0] || {}).textContent
        : el.tagName === 'INPUT' ? el.value
          : el.matches('.chip') ? own(el) : el.textContent.trim());
    return [...new Set(all.filter((t) => t && !/^(tất cả|dd\/mm\/yy)|: tất cả$/i.test(t)))].join(' · ');
  }

  function close(fromBack) {
    if (!V.filterOpen) return;
    V.filterOpen = false;
    scrolled = 0;
    /* lịch và ô chọn nhóm đang nổi tự đóng khi bấm ra ngoài */
    ['pointerdown', 'mousedown'].forEach((t) => document.body.dispatchEvent(new MouseEvent(t, { bubbles: true })));
    document.querySelectorAll('.sfbar.fopen').forEach((c) => {
      c.classList.remove('fopen', 'fanim');
      c.querySelector('.fsum').textContent = summary(c.querySelector('.sfbody'));
      c.querySelector('.ftoggle').focus({ preventScroll: true });
    });
    if (!fromBack && history.state && history.state.fsheet) { backing++; history.back(); }
  }
  function open(card) {
    V.filterOpen = true;
    scrolled = 0;
    pageY = scrollY;
    card.classList.add('fopen', 'fanim'); // fanim chỉ khi người dùng bấm, trang vẽ lại không trượt lại
    history.pushState({ fsheet: 1 }, ''); // nút Back đóng bảng, không rời trang
    card.querySelector('.sfsheet').focus({ preventScroll: true });
  }

  V.filterCard = (...kids) => {
    const body = h('div', { class: 'sfbody', onscroll: () => { scrolled = body.scrollTop; } }, ...kids);
    const sum = h('button', { class: 'fsum', type: 'button', onclick: () => open(card) });
    const card = h('div', { class: 'card sfbar' + (V.filterOpen ? ' fopen' : '') },
      h('button', { class: 'btn ftoggle', type: 'button', onclick: () => open(card) }, U.ico('sliders'), ' Bộ lọc'),
      sum,
      h('div', { class: 'fscrim', onclick: () => { if (!hadPop) close(); } }),
      h('div', { class: 'sfsheet', tabindex: '-1', role: 'group', 'aria-label': 'Bộ lọc' },
        h('div', { class: 'fshead' }, h('b', null, 'Bộ lọc'), h('button', { class: 'btn', type: 'button', 'aria-label': 'Đóng', onclick: () => close() }, U.ico('close'))),
        body,
        h('div', { class: 'fsfoot' }, h('button', { class: 'btn pri', type: 'button', onclick: () => close() }, 'Xong'))));
    /* chạy sau khi trang vẽ xong, trước khi trình duyệt tô màn hình */
    queueMicrotask(() => {
      sum.textContent = summary(body);
      if (V.filterOpen && phone.matches) { body.scrollTop = scrolled; scrollTo(0, pageY); } // render() cuộn về 0
      setTimeout(() => V.pinRefresh && V.pinRefresh()); // thanh ghim theo thẻ mới (common/filter-pin.js)
    });
    return card;
  };

  addEventListener('pointerdown', () => { hadPop = !!document.querySelector('.dpick,.pop'); }, true);
  addEventListener('popstate', () => { if (backing) backing--; else if (!(history.state && history.state.fsheet)) close(true); }); // lùi từ popup mở trên bảng thì bảng vẫn mở
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector(ABOVE)) close(); }, true);
  phone.addEventListener('change', () => { if (!phone.matches) close(); });
})();
