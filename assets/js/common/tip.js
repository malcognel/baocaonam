/* U.tip(chữ, nhận xét): chữ tô màu theo mức; rê chuột, chạm hoặc Tab tới thì hiện hộp nhận xét và đề xuất.
   nhận xét = { level: 'good' | 'warn' | 'bad' | 'info', title, why, todo, rows, head, more, notes }; không có thì trả lại chữ thường.
   rows, more = [[nhãn, giá trị]] (more đứng dưới dòng head); notes = [câu lưu ý]; node = phần tử đặt trên cùng (ảnh, thẻ xem bài), cls = class thêm cho hộp.
   U.tipOn(phần tử, nhận xét): gắn cùng hộp vào phần tử có sẵn. U.tipAt(neo, nhận xét, khung, khóa) và U.tipHide(neo): cho biểu đồ */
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

  const table = (rows) => (rows && rows.length ? h('table', null, h('tbody', null, rows.map(([k, v]) => h('tr', null, h('th', null, k), h('td', null, v))))) : null);
  let current = null;

  /* at: khung để đặt hộp cạnh đó; bỏ trống thì lấy khung của el. key: cùng một el mà khác khóa thì vẽ lại */
  function show(el, info, at, key) {
    if (anchor === el && current === key) return;
    hide();
    anchor = el;
    current = key;
    box = h('div', { class: 'tipbox ' + info.level + (info.cls ? ' ' + info.cls : ''), role: 'tooltip' }, info.node || null, info.title ? h('b', null, info.title) : null,
      info.why ? h('p', null, info.why) : null, info.todo ? h('p', null, h('span', null, 'Nên làm: '), info.todo) : null,
      table(info.rows), info.head ? h('p', null, h('span', null, info.head)) : null, table(info.more),
      info.notes && info.notes.length ? h('ul', null, info.notes.map((n) => h('li', null, n))) : null);
    document.body.append(box);
    const a = at || el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const top = a.bottom + 6 + b.height > window.innerHeight ? Math.max(8, a.top - b.height - 6) : a.bottom + 6;
    box.style.left = Math.max(8, Math.min(a.left, window.innerWidth - b.width - 8)) + 'px';
    box.style.top = top + 'px';
  }

  SD.u.tipOn = (el, info) => {
    el.setAttribute('tabindex', '0');
    el.addEventListener('mouseenter', () => show(el, info));
    el.addEventListener('mouseleave', hide);
    el.addEventListener('focus', () => show(el, info));
    el.addEventListener('blur', hide);
    el.addEventListener('click', () => show(el, info));
    return el;
  };
  SD.u.tipAt = show;
  SD.u.tipHide = (el) => { if (anchor === el) hide(); };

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
