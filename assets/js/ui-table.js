/* U.dataTable: sắp xếp, tìm, phân trang, xuất CSV, dòng tổng; tùy chọn lọc theo cột và ô chọn dòng.
   opt: rows, cols, sort, pageSize, search, csv, onRow, expand, footer, state,
        selected (Set id) + rowId (hiện ô chọn) + onSelect() + canSelect(dòng), cols[].filter: 'text' | 'num' | 'date' | [[giá trị, nhãn]],
        toolbar (ô chọn đặt trên bảng), sheet (bảng quản lý: kẻ ô, phân trang đủ nút, không có nút CSV riêng vì thanh công cụ gọi exportCsv),
        openKey (cột mang link mở chi tiết; có nó thì bấm dòng không mở), cols[].edit (sửa trong ô, xem common/cell-edit.js), id (tên để nhớ cách xếp cột). Cột nhận diện dòng (openKey, không có thì cột chữ đầu tiên, bỏ qua #, hạng, tình trạng, mức) ghim mép trái khi kéo ngang. */
(function (root) {
  'use strict';
  const U = root.SD.u;
  const { h, ico, toCsv, download } = U;

  const kept = {}; // bảng báo cáo nhớ từ khóa, ô lọc, thứ tự, chỗ cuộn khi trang vẽ lại (đổi ngày, đổi nguồn)
  /* tên bảng để nhớ; bỏ ngày tháng trong tên file CSV để đổi ngày vẫn là bảng đó */
  const nameOf = (opt) => opt.id || [root.SD.state && root.SD.state.route, opt.cols[0].k, opt.cols[1] && opt.cols[1].k,
    opt.csv && String(opt.csv).replace(/\d{4}-\d{2}(-\d{2})?/g, '')].join('|');

  U.dataTable = function dataTable(opt) {
    let rows = opt.rows || [];
    const name = nameOf(opt);
    // truyền cùng một object (opt.state) để tự giữ trạng thái; bảng báo cáo không truyền thì nhớ theo tên
    const st = opt.state || (opt.sheet ? {} : (kept[name] = kept[name] || {}));
    if (!opt.state) st.page = 0;
    let sortK = st.k !== undefined ? st.k : opt.sort ? opt.sort.k : null;
    let sortDir = st.dir || (opt.sort ? opt.sort.dir : 'desc');
    let q = (st.text || '').trim().toLowerCase();
    let page = st.page || 0;
    /* bảng báo cáo (không phải sheet): cuộn trong khung, quá 50 dòng mới sang trang */
    let pageSize = st.size || (opt.sheet ? opt.pageSize || 25 : Math.max(opt.pageSize || 0, 50));
    const quick = U.quickTable(opt, rows, st); // bảng báo cáo: thêm ô tìm, ô lọc theo cột và nút ẩn hiện
    const cols = quick ? quick.cols : opt.cols,
      pinK = opt.openKey || (cols.find((c) => !c.num && c.label && !/^(#|stt|hạng|tình trạng|trạng thái|mức)$/i.test(c.label)) || {}).k, pin = (c) => (c && c.k === pinK ? ' stick' : ''); // cột ghim
    const find = opt.search || (quick && quick.search);
    const sel = opt.selected || null;
    const extra = (opt.expand ? 1 : 0) + (sel ? 1 : 0);
    const colF = (st.f = st.f || {});
    const hasFilter = cols.some((c) => c.filter);
    const quickOn = () => st.showF !== false; // ô lọc dưới tiêu đề hiện sẵn, bấm Lọc cột để ẩn
    const filterShown = () => hasFilter && (!quick || quickOn());
    const open = new Set();
    const wrap = h('div');
    const view = U.columns({ id: name, cols, keep: opt.openKey,
      onChange: (hidden) => { if (hidden) delete colF[hidden]; page = 0; draw(); } }); // cột ẩn thì bỏ luôn ô lọc của nó
    const info = h('span', { class: 'mute' });
    const search = find
      ? h('input', { class: 'inp', placeholder: opt.searchPh || 'Tìm…', value: st.text || '', style: { minWidth: '220px' }, oninput: (e) => { st.text = e.target.value; q = st.text.trim().toLowerCase(); page = 0; draw(true); } })
      : null;
    const colBtn = h('button', { class: 'btn', onclick: () => view.panel(colBtn) }, ico('sliders'), ' Cột');
    const filterBtn = quick ? h('button', { class: 'btn' + (quickOn() ? ' pri' : ''), 'aria-pressed': String(quickOn()), onclick: () => {
      st.showF = !quickOn();
      if (!st.showF) Object.keys(colF).forEach((k) => delete colF[k]); // ẩn ô lọc thì bỏ lọc, khỏi lọc ngầm
      filterBtn.classList.toggle('pri', st.showF);
      filterBtn.setAttribute('aria-pressed', String(st.showF));
      page = 0; draw();
    } }, ico('search'), ' Lọc cột') : null;
    const tbar = h('div', { class: 'tb' }, search, h('span', { class: 'sp' }), info, opt.toolbar, filterBtn, colBtn, opt.csv ? h('button', { class: 'btn', onclick: exportCsv }, ico('down'), ' CSV') : null);
    const body = h('div');
    const pager = h('div', { class: 'pg' });
    wrap.append(...[opt.sheet ? null : tbar, body, pager].filter(Boolean));

    const val = (c, r) => (c.val ? c.val(r) : c.get ? c.get(r) : r[c.k]);
    /* cột tiền thu về: đậm, màu của chuỗi đang xem (SUNDAY xanh dương, moments cam) */
    const moments = root.SD.state && /^(moments$|m-)/.test(root.SD.state.route);
    const tone = (c) => (c && c.num && /^(Doanh thu|Tổng thanh toán)/.test(c.label || '') ? (moments ? ' rev c-mo' : ' rev c-sd') : '');
    function match(r) {
      return cols.every((c) => !c.filter || U.sheet.match(c.filter, c.fval ? c.fval(r) : val(c, r), colF[c.k]));
    }
    function filtered() {
      let rs = hasFilter ? rows.filter(match) : rows;
      if (q && find) rs = rs.filter((r) => String(find(r)).toLowerCase().includes(q));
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
    function autoFoot(rs, list) {
      const first = list.findIndex((c) => !c.num);
      return list.map((c, i) => {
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

    const sortBy = (c) => { if (c.nosort || view.dragged()) return; if (sortK === c.k) sortDir = sortDir === 'asc' ? 'desc' : 'asc'; else { sortK = c.k; sortDir = c.num ? 'desc' : 'asc'; } draw(); };
    const refilter = () => { page = 0; draw(true); };
    const rowId = (r) => (opt.rowId ? opt.rowId(r) : r);
    const can = (r) => !opt.canSelect || opt.canSelect(r);
    let allBox = null; // ô "chọn tất cả dòng đang lọc"
    function head() {
      const list = view.list();
      allBox = sel ? h('input', { type: 'checkbox', 'aria-label': 'Chọn tất cả', onchange: (e) => { filtered().filter(can).forEach((r) => (e.target.checked ? sel.add(rowId(r)) : sel.delete(rowId(r)))); draw(true); if (opt.onSelect) opt.onSelect(); } }) : null;
      const top = h('tr', null, opt.expand ? h('th', { style: { width: '34px' } }) : null, sel ? h('th', { class: 'pick' }, allBox) : null,
        list.map((c) => {
          const th = h('th', Object.assign({ class: (c.num ? 'num' : '') + pin(c), title: c.title || '', 'aria-sort': sortK === c.k ? (sortDir === 'asc' ? 'ascending' : 'descending') : null, onclick: () => sortBy(c) }, SD.press), c.label, sortK === c.k ? h('span', { class: 'ar' }, sortDir === 'asc' ? '▲' : '▼') : null);
          view.wire(th, c);
          return th;
        }));
      return h('thead', null, top, filterShown() ? h('tr', { class: 'flt' }, opt.expand ? h('th') : null, sel ? h('th') : null, list.map((c) => { const td = U.sheet.filterCell(c, colF, refilter); if (pin(c)) td.classList.add('stick'); return td; })) : null);
    }

    function rowNodes(r) {
      const tr = h('tr', Object.assign({ class: (opt.onRow && !opt.openKey ? 'click ' : '') + (sel && sel.has(rowId(r)) ? 'sel ' : '') + (opt.rowClass ? opt.rowClass(r) || '' : '') }, opt.onRow && !opt.openKey ? SD.press : null));
      const id = rowId(r);
      if (opt.expand) {
        const can = opt.canExpand ? opt.canExpand(r) : true;
        tr.append(h('td', null, can ? h('span', Object.assign({ class: 'exp-btn', role: 'button', 'aria-expanded': String(open.has(id)), onclick: (e) => { e.stopPropagation(); open.has(id) ? open.delete(id) : open.add(id); draw(); } }, SD.press), open.has(id) ? '–' : '+') : null));
      }
      if (sel && !can(r)) tr.append(h('td', { class: 'pick' }));
      else if (sel) {
        tr.append(h('td', { class: 'pick', onclick: (e) => { e.stopPropagation(); if (e.target.tagName !== 'INPUT') e.currentTarget.firstChild.click(); } },
          h('input', { type: 'checkbox', 'aria-label': 'Chọn dòng', checked: sel.has(id), onchange: (e) => { e.target.checked ? sel.add(id) : sel.delete(id); tr.classList.toggle('sel', e.target.checked); syncAll(filtered()); if (opt.onSelect) opt.onSelect(); } })));
      }
      for (const c of view.list()) {
        const raw = c.get ? c.get(r) : r[c.k];
        let f = c.fmt ? c.fmt(raw, r) : raw === null || raw === undefined ? '' : raw;
        /* trình duyệt không giữ max-width của ô trong bảng: chữ dài phải cắt ở phần tử bên trong */
        const long = typeof f === 'string' && f.length > 30 && !/\bwrap\b/.test(c.cls || '');
        const tip = long && !c.tip ? f : null;
        if (c.k === opt.openKey) f = h('button', { type: 'button', class: long ? 'linkbtn clip' : 'linkbtn', title: tip, onclick: (e) => { e.stopPropagation(); opt.onRow(r); } }, f);
        else if (long) f = h('span', { class: 'clip', title: tip }, f);
        const can = c.edit && (!c.edit.can || c.edit.can(r));
        const td = h('td', { class: (c.num ? 'num ' : '') + (can ? 'ed ' : '') + (c.cls || '') + tone(c) + pin(c), title: c.tip ? c.tip(r) : null }, f);
        if (can) td.addEventListener('click', (e) => { if (!e.target.closest('button,a')) U.editCell(td, r, c.edit); });
        tr.append(td);
      }
      if (opt.onRow && !opt.openKey) tr.addEventListener('click', () => opt.onRow(r));
      if (!opt.expand || !open.has(id)) return [tr];
      const node = opt.expand(r);
      return node ? [tr, h('tr', { class: 'exp' }, h('td', { colspan: view.list().length + extra }, node))] : [tr];
    }
    function syncAll(rs) {
      if (!allBox) return;
      const own = rs.filter(can);
      const n = own.filter((r) => sel.has(rowId(r))).length;
      allBox.checked = n > 0 && n === own.length;
      allBox.indeterminate = n > 0 && n < own.length;
    }

    /* độ rộng cột đã chỉnh, và chỗ đang cuộn (lưu trong state để vẽ lại sau khi sửa không nhảy về đầu) */
    function keepScroll() {
      const box = body.querySelector('.tw');
      view.size(box.firstChild);
      const at = st.scroll;
      box.addEventListener('scroll', () => { st.scroll = [box.scrollLeft, box.scrollTop]; box.classList.toggle('scx', box.scrollLeft > 0); }); // kéo ngang: cột ghim cần nền đặc
      if (at) requestAnimationFrame(() => { box.scrollLeft = at[0]; box.scrollTop = at[1]; }); // đặt scrollLeft tự bắn sự kiện scroll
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
      const shownCols = view.list();
      /* dòng tổng tự viết theo thứ tự cột gốc: xếp lại theo cột đang hiện */
      const own = opt.footer && rs.length ? opt.footer(rs) : null;
      const fcells = opt.footer === false || !rs.length ? null : own ? shownCols.map((c, i) => own[cols.indexOf(c)] || (i === 0 && !shownCols.includes(cols[0]) ? own[0] : '')) : autoFoot(rs, shownCols);
      const tfoot = fcells ? h('tfoot', null, h('tr', null, opt.expand ? h('td') : null, sel ? h('td') : null, fcells.map((x, i) => h('td', { class: (shownCols[i] && shownCols[i].num ? 'num' : '') + tone(shownCols[i]) + pin(shownCols[i]) }, x === null || x === undefined ? '' : x)))) : null;
      const old = body.querySelector('table');
      if (keepHead && old) {
        old.querySelectorAll(':scope > tbody, :scope > tfoot').forEach((el) => el.remove());
        old.append(...[tb, tfoot].filter(Boolean));
      } else {
        body.replaceChildren(h('div', { class: 'tw', style: opt.maxH ? { maxHeight: opt.maxH } : null }, h('table', { class: opt.sheet ? 't sheet' : 't' }, head(), tb, tfoot)));
      }
      syncAll(rs);
      keepScroll();
      if (opt.sheet) {
        pager.replaceChildren(...U.sheet.pager({ page, pages, size: pageSize, total: rs.length, go: (n) => { page = n; draw(); }, resize: (n) => { pageSize = st.size = n; page = 0; draw(); } }));
        return;
      }
      pager.replaceChildren(...(pages > 1 ? [
        h('button', { class: 'btn', disabled: page === 0, onclick: () => { page--; draw(); } }, '‹'),
        h('span', null, `Trang ${page + 1}/${pages}`),
        h('button', { class: 'btn', disabled: page >= pages - 1, onclick: () => { page++; draw(); } }, '›')] : []));
    }
    draw();
    return { el: wrap, setRows(r) { rows = r; page = 0; draw(); }, redraw: draw, exportCsv, columns: view.panel };
  };
})(typeof window !== 'undefined' ? window : globalThis);
