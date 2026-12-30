/* Dùng được bằng bàn phím và trình đọc màn hình: phần tử bấm được không phải nút, popup, menu trượt. */
(function () {
  'use strict';
  const SD = window.SD;
  /* gắn vào phần tử có onclick mà không phải button, a, input: Tab tới được, Enter hoặc phím cách là bấm */
  SD.press = { tabindex: '0', 'data-press': '' };
  const FOCUS = 'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

  /* popup: nhận focus, đóng thì trả focus về chỗ cũ. Gọi sau khi gắn vào trang; trả hàm gọi khi đóng */
  SD.dialog = (mask, title) => {
    const back = document.activeElement;
    const box = mask.firstChild;
    [['role', 'dialog'], ['aria-modal', 'true'], ['aria-label', String(title)], ['tabindex', '-1']].forEach(([k, v]) => box.setAttribute(k, v));
    if (!mask.contains(document.activeElement)) box.focus({ preventScroll: true });
    return () => { if (back && back.isConnected && back !== document.body) back.focus({ preventScroll: true }); };
  };

  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && t.hasAttribute && t.hasAttribute('data-press')) { e.preventDefault(); t.click(); return; }
    const mask = [...document.querySelectorAll('.mask')].pop();
    if (e.key === 'Escape' && !mask) { const app = document.querySelector('.app.nav-open'); if (app) app.classList.remove('nav-open'); return; }
    if (e.key !== 'Tab' || !mask || !mask.contains(t)) return; // Tab đi vòng trong popup trên cùng
    const list = [...mask.firstChild.querySelectorAll(FOCUS)].filter((x) => x.offsetParent !== null);
    if (!list.length) return;
    const first = list[0], last = list[list.length - 1];
    if (e.shiftKey && (t === first || t === mask.firstChild)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && t === last) { e.preventDefault(); first.focus(); }
  });
})();
