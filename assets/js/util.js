/* util.js — định dạng số, dựng DOM, bảng dữ liệu, biểu đồ, hộp thoại. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});

  /* ---------- DOM ---------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'html') el.innerHTML = v;
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid === null || kid === undefined || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }
  const $ = (s, r) => (r || document).querySelector(s);

  /* icon tối giản (nét mảnh, màu theo chữ) dùng thay emoji ở mọi nơi */
  const ICO = {
    search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-4.3-4.3',
    chart: 'M5 20V11M12 20V4M19 20v-6',
    print: 'M7 9V3h10v6M7 17H5a1 1 0 01-1-1v-5a1 1 0 011-1h14a1 1 0 011 1v5a1 1 0 01-1 1h-2M7 14h10v7H7z',
    fire: 'M12 3c.5 3.5 4.5 5 4.5 10a4.5 4.5 0 01-9 0c0-1.8.8-3 2-4 0 1.6.8 2.5 1.8 2.5C12 9 11 6 12 3z',
    warn: 'M12 4l9 16H3L12 4zM12 10v4M12 17v.5',
    sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
    sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5',
    moon: 'M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z',
    menu: 'M4 6h16M4 12h16M4 18h16',
    up: 'M12 16V4m0 0L8 8m4-4l4 4M4 20h16',
    down: 'M12 4v12m0 0l-4-4m4 4l4-4M4 20h16',
    refresh: 'M20 11a8 8 0 10-2.3 6M20 4v7h-7',
    close: 'M6 6l12 12M18 6L6 18',
    check: 'M5 12.5l4.5 4.5L19 7',
    plus: 'M12 5v14M5 12h14',
    edit: 'M4 20h4L19 9l-4-4L4 16v4zM13.500 6.500l4 4',
    copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
    calendar: 'M5 6h14a1 1 0 011 1v12a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1zM4 10h16M8 3v4M16 3v4',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.2 1 5.9L12 17l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8L12 3.5z',
  };
  function ico(k) {
    return h('span', { class: 'ico', html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + ICO[k] + '"/></svg>' });
  }

  /* ---------- định dạng ---------- */
  const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const nf2 = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const int = (n) => (n === null || n === undefined || !isFinite(n) ? '–' : nf.format(Math.round(n)));
  const vnd = (n) => (n === null || n === undefined || !isFinite(n) ? '–' : nf.format(Math.round(n)));
  function short(n) {
    if (n === null || n === undefined || !isFinite(n)) return '–';
    const a = Math.abs(n), s = n < 0 ? '-' : '';
    if (a >= 1e9) return s + nf2.format(a / 1e9) + ' tỷ';
    if (a >= 1e6) return s + nf1.format(a / 1e6) + ' tr';
    if (a >= 1e3) return s + nf.format(a / 1e3) + ' k';
    return s + nf.format(a);
  }
  const shortAxis = (n) => {
    const a = Math.abs(n);
    if (a >= 1e9) return (n / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tỷ';
    if (a >= 1e6) return (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 0 }) + ' tr';
    return nf.format(n);
  };
  const pctF = (p, d = 1) => (p === null || p === undefined || !isFinite(p) ? '–' : (p > 0 ? '+' : '') + (p * 100).toLocaleString('vi-VN', { maximumFractionDigits: d, minimumFractionDigits: d }) + '%');
  const pct0 = (p, d = 1) => (p === null || p === undefined || !isFinite(p) ? '–' : (p * 100).toLocaleString('vi-VN', { maximumFractionDigits: d, minimumFractionDigits: d }) + '%');
  const dec1 = (n) => (n === null || n === undefined || !isFinite(n) ? '–' : nf1.format(n));
  /* ngày để xem: kèm Hôm nay, Hôm qua, thứ (common/day-word.js). datePlain: chỉ số, cho ô gõ tay đọc lại */
  const datePlain = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(2, 4) : '–');
  const dateVN = (iso) => (iso ? `${root.SD.dayWord(iso)}, ${datePlain(iso)}` : '–');
  const dtVN = (v) => { const d = new Date(v); if (isNaN(d)) return '–'; const p = (n) => String(n).padStart(2, '0'); return root.SD.dayWord(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`) + ', ' + p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  const dateS = (iso) => (iso ? `${root.SD.dayWord(iso, true)} ${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '–');
  const monthVN = (m) => 'T' + m.slice(5, 7) + '/' + m.slice(0, 4);
  const monthS = (m) => m.slice(5, 7) + '/' + m.slice(2, 4);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function delta(p, opts) {
    opts = opts || {};
    if (p === null || p === undefined || !isFinite(p)) return h('span', { class: 'dl flat' }, 'mới');
    const cls = Math.abs(p) < 0.0005 ? 'flat' : (p > 0) !== !!opts.invert ? 'up' : 'down';
    return h('span', { class: 'dl ' + cls }, (p > 0 ? '▲ ' : p < 0 ? '▼ ' : '') + Math.abs(p * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%');
  }

  /* ---------- sparkline SVG ---------- */
  function spark(vals, opts) {
    opts = opts || {};
    const w = opts.w || 90, hgt = opts.h || 24;
    const n = vals.length;
    if (n < 2) return h('span', { class: 'mute' }, '');
    const mx = Math.max(...vals), mn = Math.min(0, ...vals);
    const rng = mx - mn || 1;
    const pts = vals.map((v, i) => [(i / (n - 1)) * (w - 2) + 1, hgt - 2 - ((v - mn) / rng) * (hgt - 4)]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    const col = opts.color || '#7a6cff';
    const area = d + `L${w - 1} ${hgt - 1}L1 ${hgt - 1}Z`;
    const last = pts[n - 1];
    return h('span', { html: `<svg width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}" style="vertical-align:middle"><path d="${area}" fill="${col}" opacity=".12"/><path d="${d}" fill="none" stroke="${col}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2" fill="${col}"/></svg>` });
  }

  /* ---------- toast / modal ---------- */
  function toast(msg, ms) {
    const t = h('div', { class: 'toast', role: 'status' }, msg);
    document.body.append(t);
    setTimeout(() => t.remove(), ms || 3500);
  }
  function modal(title, bodyNode, opts) {
    let off = null;
    let refocus = null;
    const close = () => { mask.remove(); document.removeEventListener('keydown', esc_); if (off) off(); off = null; if (refocus) refocus(); refocus = null; if (opts && opts.onClose) opts.onClose(); };
    const ask = () => { if (!opts || !opts.guard || opts.guard()) close(); }; // guard: hỏi trước khi bỏ nội dung đang sửa
    const esc_ = (e) => e.key === 'Escape' && mask === [...document.querySelectorAll('.mask')].pop() && ask(); // chỉ popup trên cùng
    const mask = h('div', { class: 'mask', onmousedown: (e) => e.target === mask && ask() },
      h('div', { class: 'modal', style: opts && opts.width ? { maxWidth: opts.width } : null },
        h('div', { class: 'mh' }, h('h2', null, title), h('button', { class: 'x', onclick: ask, title: 'Đóng (Esc)' }, ico('close'))),
        h('div', { class: 'mb' }, bodyNode)));
    document.body.append(mask);
    refocus = SD.dialog && SD.dialog(mask, title);
    document.addEventListener('keydown', esc_);
    off = SD.modalSheet && SD.modalSheet(mask, ask); // điện thoại: bảng trượt, Back và vuốt để đóng
    return { close, el: mask };
  }

  /* ---------- tải file ---------- */
  function download(name, content, type) {
    const blob = new Blob([content], { type: type || 'text/plain' });
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const csvCell = (v) => {
    if (v === null || v === undefined || Number.isNaN(v)) return '';
    let s = v === Infinity ? '∞' : String(v); // không bán trong kỳ: số ngày đủ bán là vô hạn, ghi như trên màn hình
    // chữ mở đầu = + - @ bị Excel chạy như công thức: thêm ' phía trước; số (kể cả số âm, SĐT) giữ nguyên
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d\s.,]+%?$/.test(s)) s = "'" + s;
    return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  function toCsv(head, rows) {
    return '﻿' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  }

  /* ---------- biểu đồ ---------- */
  const live = [];
  const PAL = ['#7a6cff', '#3fc1c9', '#ffb26b', '#ec5fb4', '#a78bfa', '#34c27a', '#ea580c', '#0891b2', '#65a30d', '#be123c', '#4f46e5', '#ca8a04', '#0e7490', '#9333ea', '#f0527a'];
  function chart(config, cls) {
    const box = h('div', { class: 'chartbox ' + (cls || '') });
    const cv = h('canvas');
    box.append(cv);
    queueMicrotask(() => {
      if (!window.Chart) return;
      Chart.defaults.font.family = 'Segoe UI, Inter, system-ui, sans-serif';
      Chart.defaults.font.size = 12;
      const cs = getComputedStyle(document.documentElement);
      Chart.defaults.color = cs.getPropertyValue('--ink2').trim() || '#475569';
      Chart.defaults.borderColor = cs.getPropertyValue('--chart-grid').trim() || 'rgba(0,0,0,.08)';
      if (config.options && config.options.indexAxis === 'y') {
        config.options.scales = config.options.scales || {};
        config.options.scales.y = Object.assign({}, config.options.scales.y, { ticks: Object.assign({ autoSkip: false }, (config.options.scales.y || {}).ticks) });
      }
      config.options = Object.assign({ responsive: true, maintainAspectRatio: false, animation: { duration: 250 } }, config.options || {});
      const c = new Chart(cv, SD.barValues ? SD.barValues.attach(config) : config);
      live.push(c);
    });
    return box;
  }
  function destroyCharts() {
    for (let i = live.length - 1; i >= 0; i--) {
      const cv = live[i].canvas;
      if (cv && cv.isConnected && cv.closest('.mask')) continue; // biểu đồ trong popup đang mở
      try { live.splice(i, 1)[0].destroy(); } catch (e) { /* đã hủy */ }
    }
  }
  const moneyTip = {
    callbacks: {
      /* biểu đồ tròn: parsed là số; cột ngang (indexAxis 'y') đọc trục x; còn lại đọc trục y. Chart.js luôn đặt indexAxis, mặc định 'x' */
      label: (c) => ' ' + (c.dataset.label ? c.dataset.label + ': ' : '') + vnd(typeof c.parsed === 'number' ? c.parsed : c.chart.options.indexAxis === 'y' ? c.parsed.x : c.parsed.y) + ' đ',
    },
  };

  /* ---------- popover chọn nhiều ---------- */
  function multiPicker(anchor, items, selected, onChange) {
    const sel = new Set(selected);
    const pop = h('div', { class: 'pop' });
    const r = anchor.getBoundingClientRect();
    pop.style.left = Math.min(r.left + window.scrollX, window.innerWidth - 320) + 'px';
    pop.style.top = r.bottom + window.scrollY + 4 + 'px';
    const list = h('div');
    const fil = h('input', { class: 'inp', placeholder: 'Tìm nhóm…', style: { width: '100%', marginBottom: '6px' }, oninput: () => draw() });
    function draw() {
      const q = fil.value.toLowerCase();
      list.replaceChildren(...items.filter((i) => i.toLowerCase().includes(q)).map((i) =>
        h('label', null, h('input', { type: 'checkbox', checked: sel.has(i), onchange: (e) => { e.target.checked ? sel.add(i) : sel.delete(i); onChange(new Set(sel)); } }), i)));
    }
    draw();
    pop.append(
      h('div', { style: { display: 'flex', gap: '6px', marginBottom: '6px' } },
        h('button', { class: 'btn', onclick: () => { items.forEach((i) => sel.add(i)); onChange(new Set(sel)); draw(); } }, 'Chọn hết'),
        h('button', { class: 'btn', onclick: () => { sel.clear(); onChange(new Set(sel)); draw(); } }, 'Bỏ hết')),
      fil, list,
      /* điện thoại: ô chọn phủ gần hết màn hình nên cần nút đóng (filter-sheet.css) */
      h('div', { class: 'fdone' }, h('button', { class: 'btn pri', type: 'button', onclick: () => shut() }, 'Xong')));
    document.body.append(pop);
    const shut = () => { pop.remove(); document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
    const esc = (e) => { if (e.key === 'Escape') shut(); };
    const off = (e) => { if (!pop.contains(e.target) && e.target !== anchor) shut(); };
    document.addEventListener('keydown', esc);
    setTimeout(() => document.addEventListener('mousedown', off), 0);
    return pop;
  }

  SD.u = { h, $, int, vnd, short, shortAxis, pctF, pct0, dec1, dateVN, datePlain, dtVN, dateS, monthVN, monthS, esc, delta, spark, toast, modal, download, toCsv, chart, destroyCharts, moneyTip, PAL, multiPicker, ico };
})(window);
