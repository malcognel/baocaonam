/* Menu nhỏ xổ từ một nút (dùng chung): bấm một mục thì chạy rồi đóng; bấm ra ngoài hoặc Esc thì đóng. */
(function (root) {
  'use strict';
  const SD = root.SD;

  /* items: [[nhãn, hàm]] */
  SD.u.menu = (anchor, items) => {
    const h = SD.u.h;
    const open = document.querySelector('.pop.pmenu');
    if (open) open.remove();
    const close = () => {
      pop.remove();
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', key, true);
    };
    const outside = (e) => { if (!pop.contains(e.target) && !anchor.contains(e.target)) close(); };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }; // chỉ đóng menu, popup bên dưới giữ nguyên
    const pop = h('div', { class: 'pop pmenu', role: 'menu' }, items.map(([label, run]) =>
      h('button', { type: 'button', role: 'menuitem', onclick: () => { close(); run(); } }, label)));
    const r = anchor.getBoundingClientRect();
    document.body.append(pop);
    pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - pop.offsetWidth - 8)) + window.scrollX + 'px';
    pop.style.top = r.bottom + window.scrollY + 4 + 'px';
    setTimeout(() => document.addEventListener('mousedown', outside), 0);
    document.addEventListener('keydown', key, true);
    pop.firstChild.focus();
    return pop;
  };
})(window);
