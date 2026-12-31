/* Lịch chọn ngày theo theme, thay lịch của trình duyệt. SD.u.datePicker(nút, { value, min, max, clearable, onPick })
   Ngày dạng yyyy-mm-dd; tuần bắt đầu từ thứ Hai. Phần tính (không đụng giao diện) test ở tests/datepicker.test.mjs. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
  /** 6 tuần quanh tháng 'yyyy-mm' */
  function monthCells(ym) {
    const [y, m] = ym.split('-').map(Number);
    const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, i) => iso(y, m - 1, 1 - lead + i));
  }
  const shift = (ym, n) => iso(Number(ym.slice(0, 4)), Number(ym.slice(5)) - 1 + n, 1).slice(0, 7);
  /** giờ gõ tay: '9:05', '0905', '9h05', '9' → 'hh:mm'; '' nếu sai */
  function readTime(text) {
    const m = /^\s*(\d{1,2}?)\s*[:h.]?\s*(\d{2})?\s*$/i.exec(String(text));
    if (!m || Number(m[1]) > 23 || Number(m[2] || 0) > 59) return '';
    return m[1].padStart(2, '0') + ':' + (m[2] || '00');
  }

  /** ngày gõ tay: '24/12/26', '24/12/2026', '24-12', '241226', '2412' → 'yyyy-mm-dd'; thiếu năm thì dùng year; '' nếu sai */
  function readDate(text, year) {
    const t = String(text).trim();
    const m = /^(\d{1,2})[/.\- ](\d{1,2})(?:[/.\- ](\d{2}|\d{4}))?$/.exec(t) || /^(\d{2})(\d{2})(\d{2}|\d{4})?$/.exec(t);
    if (!m) return '';
    const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : Number(year);
    const d = iso(y, Number(m[2]) - 1, Number(m[1]));
    return Number(d.slice(8)) === Number(m[1]) && Number(d.slice(5, 7)) === Number(m[2]) ? d : '';
  }

  let open = null; // lịch đang mở: { anchor, close }

  function datePicker(anchor, o) {
    if (open) { const again = open.anchor === anchor; open.close(); if (again) return; }
    const U = SD.u;
    const h = U.h;
    const today = SD.periods.today();
    const out = (d) => !!((o.min && d < o.min) || (o.max && d > o.max));
    let ym = (o.value || (out(today) ? o.max || o.min : today)).slice(0, 7);
    const box = h('div', { class: 'dpick', role: 'dialog', 'aria-label': 'Chọn ngày' });

    const place = () => {
      if (!anchor.isConnected) return close();
      const r = anchor.getBoundingClientRect();
      const top = r.bottom + 4 + box.offsetHeight > innerHeight - 8 ? Math.max(8, r.top - box.offsetHeight - 4) : r.bottom + 4;
      box.style.left = Math.max(8, Math.min(r.left, innerWidth - box.offsetWidth - 8)) + 'px';
      box.style.top = top + 'px';
    };
    const outside = (e) => { if (!box.contains(e.target) && !anchor.contains(e.target)) close(); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); anchor.focus(); } };
    function close() {
      box.remove();
      document.removeEventListener('pointerdown', outside, true);
      removeEventListener('keydown', onKey, true);
      removeEventListener('scroll', place, true);
      removeEventListener('resize', place);
      removeEventListener('hashchange', close);
      open = null;
    }
    const pick = (v) => { close(); anchor.focus(); o.onPick(v); };
    const step = (n, text, label) => h('button', { type: 'button', class: 'dpick-nav', 'aria-label': label, onclick: () => { ym = shift(ym, n); draw(); } }, text);

    /* gõ thẳng ngày: Enter hoặc nút Chọn; sai hoặc ngoài khoảng cho phép thì tô viền và báo */
    const typed = h('input', { type: 'text', class: 'inp', inputmode: 'numeric', autocomplete: 'off', placeholder: 'Gõ ngày: dd/mm/yy', 'aria-label': 'Gõ ngày dạng ngày/tháng/năm' });
    const bad = h('div', { class: 'dpick-bad', role: 'alert' });
    const take = () => {
      const d = readDate(typed.value, ym.slice(0, 4));
      if (d && !out(d)) return pick(d);
      typed.setAttribute('aria-invalid', 'true');
      bad.textContent = d ? `Chỉ chọn được ${o.min ? 'từ ' + U.dateVN(o.min) : ''}${o.max ? ' đến ' + U.dateVN(o.max) : ''}` : 'Ngày không đúng, ví dụ 24/12/26';
      place();
    };
    typed.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); take(); } });
    typed.addEventListener('input', () => { typed.removeAttribute('aria-invalid'); bad.textContent = ''; });

    function draw() {
      const y = Number(ym.slice(0, 4));
      const first = Math.min(y, Number((o.min || '2020').slice(0, 4))), last = Math.max(y, Number((o.max || today).slice(0, 4)) + (o.max ? 0 : 1));
      const choose = (label, options, value, onPick) => h('select', { class: 'sel', 'aria-label': label, onchange: (e) => { ym = onPick(e.target.value); draw(); } },
        options.map(([v, t]) => h('option', { value: v, selected: v === value }, t)));
      box.replaceChildren(
        h('div', { class: 'dpick-type' }, typed, h('button', { type: 'button', class: 'btn', onclick: take }, 'Chọn')),
        bad,
        h('div', { class: 'dpick-head' }, step(-1, '‹', 'Tháng trước'),
          choose('Tháng', Array.from({ length: 12 }, (_, i) => [String(i + 1).padStart(2, '0'), 'Tháng ' + (i + 1)]), ym.slice(5), (m) => ym.slice(0, 5) + m),
          choose('Năm', Array.from({ length: last - first + 1 }, (_, i) => [String(first + i), String(first + i)]), ym.slice(0, 4), (v) => v + ym.slice(4)),
          step(1, '›', 'Tháng sau')),
        h('div', { class: 'dpick-grid' }, ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => h('b', null, d)),
          monthCells(ym).map((d) => h('button', { type: 'button', disabled: out(d), 'aria-label': U.dateVN(d), onclick: () => pick(d),
            class: [d.slice(0, 7) !== ym ? 'out' : '', d === today ? 'now' : '', d === o.value ? 'on' : ''].join(' ').trim() }, String(Number(d.slice(8)))))),
        h('div', { class: 'dpick-foot' },
          o.clearable ? h('button', { type: 'button', class: 'btn', onclick: () => pick('') }, 'Xóa ngày') : null,
          h('span', { class: 'sp' }),
          h('button', { type: 'button', class: 'btn', disabled: out(today), onclick: () => pick(today) }, 'Hôm nay')));
      place();
    }

    document.body.append(box);
    open = { anchor, close };
    draw();
    document.addEventListener('pointerdown', outside, true);
    addEventListener('keydown', onKey, true);
    addEventListener('scroll', place, true);
    addEventListener('resize', place);
    addEventListener('hashchange', close);
  }

  if (SD.u) SD.u.datePicker = datePicker;
  if (typeof module !== 'undefined' && module.exports) module.exports = { monthCells, shift, readTime, readDate };
  SD.time = { readTime };
})(typeof window !== 'undefined' ? window : globalThis);
