/* Ô chọn có tìm kiếm (dùng chung): gõ để lọc, bấm hoặc mũi tên + Enter để chọn, vẫn gõ được giá trị mới.
   Gõ không dấu vẫn tìm ra chữ có dấu. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const SHOW = 60;

  const norm = (s) => String(s === null || s === undefined ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().trim();
  /* options: [{ value, label?, sub? }] hoặc chuỗi. Mọi từ đã gõ đều phải có; mục bắt đầu đúng chữ gõ lên trước */
  function search(options, query) {
    const list = options.map((o) => (typeof o === 'object' ? o : { value: o }));
    const words = norm(query).split(/\s+/).filter(Boolean);
    if (!words.length) return list;
    const q = words.join(' ');
    const first = [], rest = [];
    for (const o of list) {
      const label = norm(o.label || o.value);
      const all = o.sub ? label + ' ' + norm(o.sub) : label;
      if (words.every((w) => all.includes(w))) (label.startsWith(q) ? first : rest).push(o);
    }
    return first.concat(rest);
  }

  SD.combo = { norm, search };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.combo;
  if (!root.document) return;

  const h = SD.u.h;
  let closeOpen = null; // mỗi lúc chỉ một danh sách mở

  /* opt: value, options (mảng hoặc hàm trả mảng), free (được gõ giá trị mới, mặc định có),
     onType(chữ), onChange(chữ, khi rời ô), onPick(mục), onEnter(chữ), placeholder, label, disabled, cls */
  SD.u.combo = (opt) => {
    const free = opt.free !== false;
    let list = null, shown = [], active = -1, watch = null;
    const input = h('input', {
      class: opt.cls || 'inp', type: 'text', value: opt.value || '', placeholder: opt.placeholder || '', 'aria-label': opt.label || null,
      disabled: opt.disabled, autocomplete: 'off', role: 'combobox', 'aria-expanded': 'false',
    });
    const el = h('span', { class: 'combo' }, input, opt.disabled ? null : h('button', { class: 'combo-arrow', type: 'button', tabindex: '-1', 'aria-label': 'Mở danh sách', onmousedown: (e) => { e.preventDefault(); if (list) close(); else { input.focus(); open(''); } } }, '▾'));
    el.input = input;

    function place() {
      if (!input.isConnected) return close();
      const r = input.getBoundingClientRect();
      const width = Math.min(Math.max(r.width, 260), window.innerWidth - 16);
      const below = window.innerHeight - r.bottom;
      const up = below < 220 && r.top > below;
      Object.assign(list.style, {
        width: width + 'px', left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)) + 'px',
        top: up ? '' : r.bottom + 4 + 'px', bottom: up ? window.innerHeight - r.top + 4 + 'px' : '',
        maxHeight: Math.min(300, (up ? r.top : below) - 12) + 'px',
      });
      return undefined;
    }
    function draw() {
      const items = shown.slice(0, SHOW).map((o, i) => h('div', {
        class: 'combo-opt' + (i === active ? ' on' : ''), role: 'option',
        onmousedown: (e) => e.preventDefault(), onclick: () => pick(o),
      }, o.label || o.value, o.sub ? h('small', null, o.sub) : null));
      if (!shown.length) items.push(h('div', { class: 'combo-note' }, free ? 'Chưa có sẵn, sẽ dùng chữ vừa gõ' : 'Không tìm thấy'));
      if (shown.length > SHOW) items.push(h('div', { class: 'combo-note' }, `Còn ${shown.length - SHOW} mục, gõ thêm để lọc`));
      list.replaceChildren(...items);
      const on = list.querySelector('.combo-opt.on');
      if (on) on.scrollIntoView({ block: 'nearest' });
    }
    function open(query) {
      if (opt.disabled) return;
      const options = typeof opt.options === 'function' ? opt.options() : opt.options || [];
      shown = search(options, query);
      active = !free && query && shown.length ? 0 : -1;
      if (!list) {
        if (closeOpen) closeOpen();
        list = h('div', { class: 'combo-list', role: 'listbox' });
        document.body.append(list);
        closeOpen = close;
        input.setAttribute('aria-expanded', 'true');
        window.addEventListener('scroll', place, true);
        window.addEventListener('resize', place);
        watch = setInterval(() => { if (!input.isConnected) close(); }, 300); // popup đóng thì đóng theo
      }
      draw();
      place();
    }
    function close() {
      if (!list) return undefined;
      list.remove();
      list = null;
      clearInterval(watch);
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      input.setAttribute('aria-expanded', 'false');
      closeOpen = null;
      return undefined;
    }
    function pick(o) {
      input.value = o.value;
      close();
      if (opt.onType) opt.onType(o.value);
      if (opt.onPick) opt.onPick(o);
    }

    input.addEventListener('click', () => open(''));
    input.addEventListener('input', () => { if (opt.onType) opt.onType(input.value); open(input.value); });
    input.addEventListener('change', () => { if (opt.onChange) opt.onChange(input.value); });
    input.addEventListener('blur', close);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!list) return open('');
        const max = Math.min(shown.length, SHOW);
        if (max) { active = (active + (e.key === 'ArrowDown' ? 1 : -1) + max) % max; draw(); }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (list && active >= 0) pick(shown[active]);
        else { close(); if (opt.onEnter) opt.onEnter(input.value); }
      } else if (e.key === 'Escape' && list) {
        e.preventDefault(); e.stopPropagation(); // chỉ đóng danh sách, popup vẫn mở
        close();
      } else if (e.key === 'Tab') close();
      return undefined;
    });
    return el;
  };
})(typeof window !== 'undefined' ? window : globalThis);
