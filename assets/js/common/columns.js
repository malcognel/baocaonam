/* Cột của bảng: dời, co kéo, ẩn hiện. Nhớ riêng từng bảng trên máy này (localStorage 'sd_cols').
   Phần tính (không đụng giao diện) test ở tests/columns.test.mjs. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const STORE = 'sd_cols';

  /* keys: thứ tự gốc; saved: { o: thứ tự đã lưu, h: cột ẩn }. Cột mới thêm sau này đứng sau cột vốn trước nó */
  function arrange(keys, saved = {}) {
    const order = (saved.o || []).filter((k) => keys.includes(k));
    keys.forEach((k, i) => {
      if (order.includes(k)) return;
      const prev = keys.slice(0, i).reverse().find((x) => order.includes(x));
      order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, k);
    });
    const hidden = new Set(saved.h || []);
    const shown = order.filter((k) => !hidden.has(k));
    return { order, shown: shown.length ? shown : order };
  }
  function move(order, key, target, after) {
    if (key === target) return order;
    const list = order.filter((k) => k !== key);
    list.splice(list.indexOf(target) + (after ? 1 : 0), 0, key);
    return list;
  }

  const readAll = () => { try { return JSON.parse(root.localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } };

  /* keep: cột không cho ẩn (cột chứa link mở chi tiết). onChange(cột vừa ẩn) → bảng vẽ lại */
  function columns({ id, cols, keep, onChange }) {
    const U = SD.u;
    const h = U.h;
    const keyOf = (c) => c.k || c.label;
    const keys = cols.map(keyOf);
    const byKey = new Map(cols.map((c) => [keyOf(c), c]));
    const read = () => readAll()[id] || {};
    const save = (patch) => {
      const all = readAll();
      if (patch) all[id] = Object.assign({}, all[id], patch); else delete all[id];
      try { root.localStorage.setItem(STORE, JSON.stringify(all)); } catch (e) { U.toast('Máy không lưu được cách xếp cột.'); }
    };
    let dragged = false;

    /* ---------- độ rộng ---------- */
    const heads = (table) => [...table.tHead.rows[0].cells];
    function size(table, widths = read().w) {
      if (!widths) return;
      const px = heads(table).map((th) => (th.dataset.col ? widths[th.dataset.col] || 140 : th.classList.contains('pick') ? 44 : 34));
      const group = table.querySelector(':scope > colgroup') || table.insertBefore(h('colgroup'), table.firstChild);
      group.replaceChildren(...px.map((w) => h('col', { style: { width: w + 'px' } })));
      table.classList.add('fixed');
      table.style.width = px.reduce((a, b) => a + b, 0) + 'px';
    }
    const track = (onMove, onUp) => {
      const up = () => { removeEventListener('pointermove', onMove); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); onUp(); };
      addEventListener('pointermove', onMove); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    };
    function resize(e, th) {
      e.preventDefault(); e.stopPropagation();
      const table = th.closest('table');
      const w = Object.assign({}, read().w);
      heads(table).forEach((x) => { if (x.dataset.col && !w[x.dataset.col]) w[x.dataset.col] = x.offsetWidth; });
      const start = e.clientX, base = th.offsetWidth;
      size(table, w);
      track((ev) => { w[th.dataset.col] = Math.max(70, Math.round(base + ev.clientX - start)); size(table, w); }, () => save({ w }));
    }

    /* ---------- kéo tiêu đề để dời (chuột, bút; điện thoại dùng mũi tên trong bảng chọn cột) ---------- */
    function drag(e, th) {
      if (e.button || e.pointerType === 'touch') return;
      const start = e.clientX;
      let moving = false, target = null, after = false;
      const clear = () => th.parentNode.querySelectorAll('.cdrop-l,.cdrop-r').forEach((x) => x.classList.remove('cdrop-l', 'cdrop-r'));
      track((ev) => {
        if (!moving && Math.abs(ev.clientX - start) < 6) return;
        moving = true; th.classList.add('cdrag'); clear();
        const el = document.elementFromPoint(ev.clientX, ev.clientY);
        const over = el && el.closest('th[data-col]');
        target = over && over !== th && over.parentNode === th.parentNode ? over : null;
        if (!target) return;
        const r = target.getBoundingClientRect();
        after = ev.clientX > r.left + r.width / 2;
        target.classList.add(after ? 'cdrop-r' : 'cdrop-l');
      }, () => {
        th.classList.remove('cdrag'); clear();
        if (!moving) return;
        dragged = true; setTimeout(() => { dragged = false; }, 0); // thả xong không tính là bấm sắp xếp
        if (target) { save({ o: move(arrange(keys, read()).order, th.dataset.col, target.dataset.col, after) }); onChange(); }
      });
    }

    function wire(th, c) {
      th.dataset.col = keyOf(c);
      th.addEventListener('pointerdown', (e) => drag(e, th));
      th.append(h('span', { class: 'cgrip', title: 'Kéo để chỉnh độ rộng', onclick: (e) => e.stopPropagation(), onpointerdown: (e) => resize(e, th) }));
    }

    /* ---------- bảng chọn cột ---------- */
    function panel(anchor) {
      const old = document.querySelector('.colpop');
      if (old) { old.close(); return; }
      const pop = h('div', { class: 'pop colpop', role: 'dialog', 'aria-label': 'Chọn cột' });
      const draw = () => {
        const saved = read();
        const { order, shown } = arrange(keys, saved);
        const toggle = (k, on) => {
          const hidden = new Set(saved.h || []);
          if (on) hidden.delete(k); else hidden.add(k);
          save({ h: [...hidden] }); onChange(on ? null : k); draw();
        };
        const arrow = (k, i, step, text, label) => h('button', { type: 'button', class: 'btn', 'aria-label': label, disabled: !order[i + step],
          onclick: () => { save({ o: move(order, k, order[i + step], step > 0) }); onChange(); draw(); } }, text);
        pop.replaceChildren(
          ...order.map((k, i) => {
            const c = byKey.get(k), name = c.label || c.title || k, on = shown.includes(k);
            return h('div', { class: 'colrow' },
              h('label', null, h('input', { type: 'checkbox', checked: on, disabled: k === keep || (on && shown.length === 1), onchange: (e) => toggle(k, e.target.checked) }), name),
              arrow(k, i, -1, '↑', 'Đưa ' + name + ' lên trước'), arrow(k, i, 1, '↓', 'Đưa ' + name + ' ra sau'));
          }),
          h('button', { type: 'button', class: 'btn colreset', onclick: () => { save(null); onChange(); draw(); } }, 'Về mặc định'));
      };
      const outside = (e) => { if (!pop.contains(e.target) && !anchor.contains(e.target)) pop.close(); };
      const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); pop.close(); } };
      pop.close = () => { pop.remove(); document.removeEventListener('pointerdown', outside, true); removeEventListener('keydown', onKey, true); removeEventListener('hashchange', pop.close); };
      draw();
      document.body.append(pop);
      const r = anchor.getBoundingClientRect();
      pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + 'px';
      pop.style.top = Math.min(r.bottom + 4, Math.max(8, innerHeight - pop.offsetHeight - 8)) + 'px';
      document.addEventListener('pointerdown', outside, true);
      addEventListener('keydown', onKey, true);
      addEventListener('hashchange', pop.close);
    }

    return { list: () => arrange(keys, read()).shown.map((k) => byKey.get(k)), wire, size, panel, dragged: () => dragged };
  }

  if (SD.u) SD.u.columns = columns;
  if (typeof module !== 'undefined' && module.exports) module.exports = { arrange, move };
})(typeof window !== 'undefined' ? window : globalThis);
