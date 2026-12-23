/* U.dataTable: sắp xếp, tìm, phân trang, xuất CSV, dòng tổng; tùy chọn lọc theo cột và ô chọn dòng.
   opt: rows, cols, sort, pageSize, search, csv, onRow, expand, footer, state,
        selected (Set id) + rowId (hiện ô chọn) + onSelect() + canSelect(dòng), cols[].filter: 'text' | 'max' | [[giá trị, nhãn]] */
(function (root) {
  'use strict';
  const U = root.SD.u;
  const { h, ico, toCsv, download } = U;

  U.dataTable = function dataTable(opt) {
    let rows = opt.rows || [];
    const st = opt.state || {}; // truyền cùng một object để bảng vẽ lại vẫn giữ từ khóa, bộ lọc, thứ tự, trang
    let sortK = st.k !== undefined ? st.k : opt.sort ? opt.sort.k : null;
    let sortDir = st.dir || (opt.sort ? opt.sort.dir : 'desc');
    let q = (st.text || '').trim().toLowerCase();
    let page = st.page || 0;
    const pageSize = opt.pageSize || 25;
    const cols = opt.cols;
    const sel = opt.selected || null;
    const extra = (opt.expand ? 1 : 0) + (sel ? 1 : 0);
    const colF = (st.f = st.f || {});
    const hasFilter = cols.some((c) => c.filter);
    const open = new Set();
    const wrap = h('div');
    const info = h('span', { class: 'mute' });
    const search = opt.search
      ? h('input', { class: 'inp', placeholder: opt.searchPh || 'Tìm…', value: st.text || '', style: { minWidth: '220px' }, oninput: (e) => { st.text = e.target.value; q = st.text.trim().toLowerCase(); page = 0; draw(true); } })
      : null;
    const tbar = h('div', { class: 'tb' }, search, h('span', { class: 'sp' }), info, opt.toolbar, opt.csv ? h('button', { class: 'btn', onclick: exportCsv }, ico('down'), ' CSV') : null);
    const body = h('div');
    const pager = h('div', { class: 'pg' });
    wrap.append(tbar, body, pager);

    const val = (c, r) => (c.val ? c.val(r) : c.get ? c.get(r) : r[c.k]);
    function match(r) {
      return cols.every((c) => {
        const f = colF[c.k];
        if (!c.filter || f === undefined || f === '') return true;
        const v = val(c, r);
        if (c.filter === 'max') return Number(v) <= Number(f);
        if (Array.isArray(c.filter)) return String(v) === f;
        return String(v === null || v === undefined ? '' : v).toLowerCase().includes(f.trim().toLowerCase());
      });
    }
    function filtered() {
      let rs = hasFilter ? rows.filter(match) : rows;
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

    const sortBy = (c) => { if (c.nosort) return; if (sortK === c.k) sortDir = sortDir === 'asc' ? 'desc' : 'asc'; else { sortK = c.k; sortDir = c.num ? 'desc' : 'asc'; } draw(); };
    const setF = (c, v) => { colF[c.k] = v; page = 0; draw(true); };
    function filterCell(c) {
      if (!c.filter) return h('th');
      if (Array.isArray(c.filter)) {
        return h('th', null, h('select', { class: 'sel', 'aria-label': 'Lọc ' + c.label, onchange: (e) => setF(c, e.target.value) },
          [['', 'Tất cả'], ...c.filter].map(([v, l]) => h('option', { value: v, selected: (colF[c.k] || '') === v }, l))));
      }
      return h('th', null, h('input', { class: 'inp', 'aria-label': 'Lọc ' + c.label, placeholder: c.filter === 'max' ? '≤' : '', inputmode: c.filter === 'max' ? 'numeric' : null, value: colF[c.k] || '', oninput: (e) => setF(c, e.target.value) }));
    }
    const rowId = (r) => (opt.rowId ? opt.rowId(r) : r);
    const can = (r) => !opt.canSelect || opt.canSelect(r);
    let allBox = null; // ô "chọn tất cả dòng đang lọc"
    function head() {
      allBox = sel ? h('input', { type: 'checkbox', 'aria-label': 'Chọn tất cả', onchange: (e) => { filtered().filter(can).forEach((r) => (e.target.checked ? sel.add(rowId(r)) : sel.delete(rowId(r)))); draw(true); if (opt.onSelect) opt.onSelect(); } }) : null;
      const top = h('tr', null, opt.expand ? h('th', { style: { width: '34px' } }) : null, sel ? h('th', { class: 'pick' }, allBox) : null,
        cols.map((c) => h('th', { class: c.num ? 'num' : '', title: c.title || '', onclick: () => sortBy(c) }, c.label, sortK === c.k ? h('span', { class: 'ar' }, sortDir === 'asc' ? '▲' : '▼') : null)));
      return h('thead', null, top, hasFilter ? h('tr', { class: 'flt' }, opt.expand ? h('th') : null, sel ? h('th') : null, cols.map(filterCell)) : null);
    }

    function rowNodes(r) {
      const tr = h('tr', { class: (opt.onRow ? 'click ' : '') + (sel && sel.has(rowId(r)) ? 'sel ' : '') + (opt.rowClass ? opt.rowClass(r) || '' : '') });
      const id = rowId(r);
      if (opt.expand) {
        const can = opt.canExpand ? opt.canExpand(r) : true;
        tr.append(h('td', null, can ? h('span', { class: 'exp-btn', onclick: (e) => { e.stopPropagation(); open.has(id) ? open.delete(id) : open.add(id); draw(); } }, open.has(id) ? '–' : '+') : null));
      }
      if (sel && !can(r)) tr.append(h('td', { class: 'pick' }));
      else if (sel) {
        tr.append(h('td', { class: 'pick', onclick: (e) => { e.stopPropagation(); if (e.target.tagName !== 'INPUT') e.currentTarget.firstChild.click(); } },
          h('input', { type: 'checkbox', 'aria-label': 'Chọn dòng', checked: sel.has(id), onchange: (e) => { e.target.checked ? sel.add(id) : sel.delete(id); tr.classList.toggle('sel', e.target.checked); syncAll(filtered()); if (opt.onSelect) opt.onSelect(); } })));
      }
      for (const c of cols) {
        const raw = c.get ? c.get(r) : r[c.k];
        const f = c.fmt ? c.fmt(raw, r) : raw === null || raw === undefined ? '' : raw;
        tr.append(h('td', { class: (c.num ? 'num ' : '') + (c.cls || ''), title: c.tip ? c.tip(r) : null }, f));
      }
      if (opt.onRow) tr.addEventListener('click', () => opt.onRow(r));
      if (!opt.expand || !open.has(id)) return [tr];
      const node = opt.expand(r);
      return node ? [tr, h('tr', { class: 'exp' }, h('td', { colspan: cols.length + extra }, node))] : [tr];
    }
    function syncAll(rs) {
      if (!allBox) return;
      const own = rs.filter(can);
      const n = own.filter((r) => sel.has(rowId(r))).length;
      allBox.checked = n > 0 && n === own.length;
      allBox.indeterminate = n > 0 && n < own.length;
    }

    /* keepHead: giữ nguyên phần đầu bảng để ô lọc không mất con trỏ khi đang gõ */
    function draw(keepHead) {
      const rs = filtered();
      const pages = Math.max(1, Math.ceil(rs.length / pageSize));
      if (page >= pages) page = pages - 1;
      Object.assign(st, { k: sortK, dir: sortDir, page });
      const slice = rs.slice(page * pageSize, page * pageSize + pageSize);
      info.textContent = rs.length.toLocaleString('vi-VN') + ' dòng';
      const tb = h('tbody', null, slice.flatMap(rowNodes));
      const fcells = opt.footer === false || !rs.length ? null : opt.footer ? opt.footer(rs) : autoFoot(rs);
      const tfoot = fcells ? h('tfoot', null, h('tr', null, opt.expand ? h('td') : null, sel ? h('td') : null, fcells.map((x, i) => h('td', { class: cols[i] && cols[i].num ? 'num' : '' }, x === null || x === undefined ? '' : x)))) : null;
      const old = body.querySelector('table');
      if (keepHead && old) {
        old.querySelectorAll(':scope > tbody, :scope > tfoot').forEach((el) => el.remove());
        old.append(...[tb, tfoot].filter(Boolean));
      } else {
        body.replaceChildren(h('div', { class: 'tw', style: opt.maxH ? { maxHeight: opt.maxH } : null }, h('table', { class: 't' }, head(), tb, tfoot)));
      }
      syncAll(rs);
      pager.replaceChildren(...(pages > 1 ? [
        h('button', { class: 'btn', disabled: page === 0, onclick: () => { page--; draw(); } }, '‹'),
        h('span', null, `Trang ${page + 1}/${pages}`),
        h('button', { class: 'btn', disabled: page >= pages - 1, onclick: () => { page++; draw(); } }, '›')] : []));
    }
    draw();
    return { el: wrap, setRows(r) { rows = r; page = 0; draw(); }, redraw: draw };
  };
})(typeof window !== 'undefined' ? window : globalThis);
