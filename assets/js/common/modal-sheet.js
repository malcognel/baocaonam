/* Popup (U.modal) trên điện thoại và tablet dọc: bảng trượt từ đáy (assets/css/modal-sheet.css), đóng bằng ✕,
   bấm nền, vuốt đầu bảng xuống hoặc nút Back. Cả chồng popup chỉ chiếm một mục trong lịch sử trình duyệt. */
(function () {
  'use strict';
  const SD = window.SD;
  const phone = matchMedia('(max-width:900px)');
  const stack = []; // popup đang mở, cuối là trên cùng
  let backing = 0; // popstate do chính mình gọi history.back()

  const mine = () => !!(history.state && history.state.modal);
  const push = () => history.pushState({ modal: 1 }, '');

  function swipe(mask, ask) {
    const box = mask.firstChild;
    const head = box.querySelector('.mh');
    let y0 = null, dy = 0;
    head.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; dy = 0; box.style.transition = 'none'; }, { passive: true });
    head.addEventListener('touchmove', (e) => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); box.style.transform = `translateY(${dy}px)`; }, { passive: true });
    head.addEventListener('touchend', () => { y0 = null; box.style.transition = ''; box.style.transform = ''; if (dy > 90) ask(); });
  }

  /* gọi khi mở popup; ask() = đóng có hỏi (guard). Trả về hàm gọi khi popup đã đóng */
  SD.modalSheet = (mask, ask) => {
    if (!phone.matches) return () => {};
    const item = { ask };
    stack.push(item);
    if (!mine()) push();
    swipe(mask, ask);
    return () => {
      const i = stack.indexOf(item);
      if (i >= 0) stack.splice(i, 1);
      /* chờ một nhịp: popup khác có thể mở ngay sau khi đóng */
      setTimeout(() => { if (!stack.length && mine() && !backing) { backing++; history.back(); } });
    };
  };

  addEventListener('popstate', () => {
    if (backing) { backing--; return; }
    const top = stack[stack.length - 1];
    if (!top) return;
    top.ask();
    if (stack.length && !mine()) push();
  });
})();
