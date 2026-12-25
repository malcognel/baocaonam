/* U.tip(chữ, nhận xét): chữ tô màu theo mức; rê chuột, chạm hoặc Tab tới thì hiện hộp nhận xét và đề xuất.
   nhận xét = { level: 'good' | 'warn' | 'bad' | 'info', title, why, todo }; không có thì trả lại chữ thường */
(function () {
  'use strict';
  const SD = window.SD;
  const h = SD.u.h;
  let box = null;
  let anchor = null;

  function hide() {
    if (box) box.remove();
    box = anchor = null;
  }

  function show(el, info) {
    if (anchor === el) return;
    hide();
    anchor = el;
    box = h('div', { class: 'tipbox ' + info.level, role: 'tooltip' }, h('b', null, info.title),
      info.why ? h('p', null, info.why) : null, info.todo ? h('p', null, h('span', null, 'Nên làm: '), info.todo) : null);
    document.body.append(box);
    const a = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const top = a.bottom + 6 + b.height > window.innerHeight ? Math.max(8, a.top - b.height - 6) : a.bottom + 6;
    box.style.left = Math.max(8, Math.min(a.left, window.innerWidth - b.width - 8)) + 'px';
    box.style.top = top + 'px';
  }

  /* onOpen: chữ này còn là chỗ bấm để mở popup; rê chuột vẫn hiện nhận xét, bấm thì mở */
  SD.u.tip = (text, info, onOpen) => {
    if (!info) return onOpen ? h('button', { class: 'linkbtn', onclick: (e) => { e.stopPropagation(); hide(); onOpen(); } }, text) : text;
    const el = h('span', { class: 'tip ' + info.level + (onOpen ? ' open' : ''), tabindex: '0', role: onOpen ? 'button' : null }, text);
    const press = (e) => { e.stopPropagation(); if (!onOpen) return show(el, info); e.preventDefault(); hide(); return onOpen(); };
    el.addEventListener('mouseenter', () => show(el, info));
    el.addEventListener('mouseleave', hide);
    el.addEventListener('focus', () => show(el, info));
    el.addEventListener('blur', hide);
    el.addEventListener('click', press);
    if (onOpen) el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') press(e); });
    return el;
  };

  document.addEventListener('pointerdown', (e) => { if (anchor && !anchor.contains(e.target)) hide(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  document.addEventListener('mousemove', () => { if (anchor && !anchor.isConnected) hide(); }); // bảng vẽ lại khi đang xem
  window.addEventListener('scroll', hide, true);
  window.addEventListener('hashchange', hide);
})();
