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
  const dateVN = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(2, 4) : '–');
  const dtVN = (v) => { const d = new Date(v); if (isNaN(d)) return '–'; const p = (n) => String(n).padStart(2, '0'); return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  const dateS = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '–');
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
    const t = h('div', { class: 'toast' }, msg);
    document.body.append(t);
    setTimeout(() => t.remove(), ms || 3500);
  }
  function modal(title, bodyNode, opts) {
    const close = () => { mask.remove(); document.removeEventListener('keydown', esc_); if (opts && opts.onClose) opts.onClose(); };
    const esc_ = (e) => e.key === 'Escape' && close();
    const mask = h('div', { class: 'mask', onmousedown: (e) => e.target === mask && close() },
      h('div', { class: 'modal', style: opts && opts.width ? { maxWidth: opts.width } : null },
        h('div', { class: 'mh' }, h('h2', null, title), h('button', { class: 'x', onclick: close, title: 'Đóng (Esc)' }, ico('close'))),
        h('div', { class: 'mb' }, bodyNode)));
    document.body.append(mask);
    document.addEventListener('keydown', esc_);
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
    if (v === null || v === undefined) return '';
    const s = typeof v === 'number' ? String(v) : String(v);
    return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  function toCsv(head, rows) {
    return '﻿' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  }

  /* ---------- bảng dữ liệu ---------- */
  function dataTable(opt) {
    let rows = opt.rows || [];
    const st = opt.state || {}; // truyền cùng một object để bảng vẽ lại vẫn giữ từ khóa, thứ tự, trang
    let sortK = st.k !== undefined ? st.k : opt.sort ? opt.sort.k : null;
    let sortDir = st.dir || (opt.sort ? opt.sort.dir : 'desc');
    let q = (st.text || '').trim().toLowerCase();
    let page = st.page || 0;
    const pageSize = opt.pageSize || 25;
    const cols = opt.cols;
    const open = new Set();
    const wrap = h('div');
    const info = h('span', { class: 'mute' });
    const search = opt.search
      ? h('input', { class: 'inp', placeholder: opt.searchPh || 'Tìm…', value: st.text || '', style: { minWidth: '220px' }, oninput: (e) => { st.text = e.target.value; q = st.text.trim().toLowerCase(); page = 0; draw(); } })
      : null;
    const tbar = h('div', { class: 'tb' }, search, h('span', { class: 'sp' }), info, opt.toolbar, opt.csv ? h('button', { class: 'btn', onclick: exportCsv }, ico('down'), ' CSV') : null);
    const body = h('div');
    const pager = h('div', { class: 'pg' });
    wrap.append(tbar, body, pager);

    const val = (c, r) => (c.val ? c.val(r) : c.get ? c.get(r) : r[c.k]);
    function filtered() {
      let rs = rows;
      if (q) rs = rs.filter((r) => String(opt.search(r)).toLowerCase().includes(q));
      if (sortK) {
        const c = cols.find((x) => x.k === sortK);
        if (c) {
          const s = sortDir === 'asc' ? 1 : -1;
          rs = [...rs].sort((a, b) => {
            const x = val(c, a), y = val(c, b);
            if (x === null || x === undefined) return 1;
            if (y === null || y === undefined) return -1;
            return typeof x === 'string' ? s * x.localeCompare(y, 'vi') : s * (x - y);
          });
        }
      }
      return rs;
    }
    /* dòng tổng cộng tự động: cộng các cột số trên toàn bộ dòng đang lọc (trừ cột tỷ lệ, trung bình, số ngày) */
    const NOSUM = /%|ngày|giá tb|giá bán|đơn giá|bình quân|tỷ trọng|xu hướng|hạng|Δ|chênh|yoy|so với|stt|^#$/i;
    function autoFoot(rs) {
      const first = cols.findIndex((c) => !c.num);
      return cols.map((c, i) => {
        if (i === first) return 'Tổng cộng' + (rs.length > pageSize ? ` (${rs.length.toLocaleString('vi-VN')} dòng)` : '');
        if (!c.num || c.sum === false || (c.sum === undefined && NOSUM.test(c.label || ''))) return '';
        let t = 0, n = 0;
        for (const r of rs) { const raw = c.get ? c.get(r) : r[c.k]; if (raw === null || raw === undefined) continue; const v = Number(raw); if (isFinite(v)) { t += v; n++; } }
        if (!n) return '';
        try { return c.fmt ? c.fmt(t, {}) : t.toLocaleString('vi-VN'); } catch (e) { return t.toLocaleString('vi-VN'); }
      });
    }
    function exportCsv() {
      const rs = filtered();
      const cc = cols.filter((c) => !c.noCsv);
      const csv = toCsv(cc.map((c) => c.label), rs.map((r) => cc.map((c) => (c.csv ? c.csv(r) : val(c, r)))));
      download((opt.csv || 'bang') + '.csv', csv, 'text/csv;charset=utf-8');
    }
    function draw() {
      const rs = filtered();
      const pages = Math.max(1, Math.ceil(rs.length / pageSize));
      if (page >= pages) page = pages - 1;
      Object.assign(st, { k: sortK, dir: sortDir, page });
      const slice = rs.slice(page * pageSize, page * pageSize + pageSize);
      info.textContent = rs.length.toLocaleString('vi-VN') + ' dòng';
      const thead = h('tr', null, opt.expand ? h('th', { style: { width: '34px' } }) : null,
        cols.map((c) => h('th', { class: c.num ? 'num' : '', title: c.title || '', onclick: () => { if (c.nosort) return; if (sortK === c.k) sortDir = sortDir === 'asc' ? 'desc' : 'asc'; else { sortK = c.k; sortDir = c.num ? 'desc' : 'asc'; } draw(); } },
          c.label, sortK === c.k ? h('span', { class: 'ar' }, sortDir === 'asc' ? '▲' : '▼') : null)));
      const tb = h('tbody');
      for (const r of slice) {
        const tr = h('tr', { class: (opt.onRow ? 'click ' : '') + (opt.rowClass ? opt.rowClass(r) || '' : '') });
        if (opt.expand) {
          const id = opt.rowId ? opt.rowId(r) : r;
          const can = opt.canExpand ? opt.canExpand(r) : true;
          tr.append(h('td', null, can ? h('span', { class: 'exp-btn', onclick: (e) => { e.stopPropagation(); open.has(id) ? open.delete(id) : open.add(id); draw(); } }, open.has(id) ? '–' : '+') : null));
        }
        for (const c of cols) {
          const raw = c.get ? c.get(r) : r[c.k];
          const f = c.fmt ? c.fmt(raw, r) : raw === null || raw === undefined ? '' : raw;
          tr.append(h('td', { class: (c.num ? 'num ' : '') + (c.cls || ''), title: c.tip ? c.tip(r) : null }, f));
        }
        if (opt.onRow) tr.addEventListener('click', () => opt.onRow(r));
        tb.append(tr);
        if (opt.expand) {
          const id = opt.rowId ? opt.rowId(r) : r;
          if (open.has(id)) {
            const node = opt.expand(r);
            if (node) tb.append(h('tr', { class: 'exp' }, h('td', { colspan: cols.length + 1 }, node)));
          }
        }
      }
      const fcells = opt.footer === false || !rs.length ? null : opt.footer ? opt.footer(rs) : autoFoot(rs);
      const tfoot = fcells ? h('tfoot', null, h('tr', null, opt.expand ? h('td') : null, fcells.map((x, i) => h('td', { class: cols[i] && cols[i].num ? 'num' : '' }, x === null || x === undefined ? '' : x)))) : null;
      body.replaceChildren(h('div', { class: 'tw', style: opt.maxH ? { maxHeight: opt.maxH } : null }, h('table', { class: 't' }, h('thead', null, thead), tb, tfoot)));
      pager.replaceChildren(...(pages > 1 ? [
        h('button', { class: 'btn', disabled: page === 0, onclick: () => { page--; draw(); } }, '‹'),
        h('span', null, `Trang ${page + 1}/${pages}`),
        h('button', { class: 'btn', disabled: page >= pages - 1, onclick: () => { page++; draw(); } }, '›')] : []));
    }
    draw();
    return { el: wrap, setRows(r) { rows = r; page = 0; draw(); }, redraw: draw };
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
      const c = new Chart(cv, config);
      live.push(c);
    });
    return box;
  }
  function destroyCharts() {
    while (live.length) { try { live.pop().destroy(); } catch (e) { /* đã hủy */ } }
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
      fil, list);
    document.body.append(pop);
    const off = (e) => { if (!pop.contains(e.target) && e.target !== anchor) { pop.remove(); document.removeEventListener('mousedown', off); } };
    setTimeout(() => document.addEventListener('mousedown', off), 0);
    return pop;
  }

  SD.u = { h, $, int, vnd, short, shortAxis, pctF, pct0, dec1, dateVN, dtVN, dateS, monthVN, monthS, esc, delta, spark, toast, modal, download, toCsv, dataTable, chart, destroyCharts, moneyTip, PAL, multiPicker, ico };
})(window);
