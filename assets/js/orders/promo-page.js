/* Trang Doanh số Online · Khuyến mãi, ba tab: "Kỳ sale" (danh sách có bộ lọc như trang Đơn hàng, bấm một kỳ mở popup),
   "Chương trình" (orders/promo-programs.js) và "Thẻ voucher" (orders/promo-voucher.js). Popup khai ở sale-form.js, promo-form.js. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const S = NS.sales;
  const flt = { preset: 'all', from: null, to: null };
  const detail = { open: false, values: {} };
  const table = {};
  const selected = new Set();
  const EDGE = { from: '0000-01-01', to: '9999-12-31' };
  const TABS = [['sale', 'Kỳ sale'], ['program', 'Chương trình'], ['voucher', 'Thẻ voucher']];
  let tab = 'sale';

  (SD.views = SD.views || {})['d-promo'] = (state) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const may = state.perms.orders;
    const canEdit = may.add || may.edit;
    let undo = null;
    let rows = []; // theo ô Kỳ ở đầu trang
    let all = [];
    let lines = [];
    let grid = null;
    let popup = null; // vẽ lại popup đang mở
    const edits = () => SD.daily.cached().edits;

    async function write(changes, message) {
      let back;
      try { back = await NS.actions.commit(SD.daily, changes); } catch (e) { U.toast('Không lưu được trên máy này: ' + e.message, 6000); return false; }
      undo = message ? Object.assign({ message }, back) : null;
      draw();
      return true;
    }
    const undoBar = () => (undo ? V.undoBanner([undo.message], () => { const u = undo; write({ orders: u.orders, edits: u.edits }).then((ok) => ok && U.toast('Đã hoàn tác.')); }) : null);
    const open = (title, keys) => {
      const want = new Set(keys);
      const store = SD.daily.cached();
      NS.listPopup({ title, may, rows: SD.daily.orderRows(SD.dailyEdits.apply(store.orders, store.edits)).filter((o) => want.has(o.key)) });
    };
    const addSale = () => S.editSale({ edits, write });

    async function removeSales(list) {
      if (!list.length) return;
      const what = list.length === 1 ? `kỳ sale "${list[0].name}"` : `${list.length} kỳ sale`;
      if (!confirm(`Xóa ${what}? Đơn đang chọn thành chưa chọn, trên mọi máy. Chương trình vẫn còn trong danh mục. Ngay sau đó có thể Hoàn tác.`)) return;
      selected.clear();
      await write({ edits: Object.assign({}, ...list.map((s) => S.removeChanges(s.id).edits)) }, `Đã xóa ${what}`);
    }

    /* popup một kỳ sale: từng chương trình kèm số đơn, doanh thu */
    function view(sale) {
      const body = h('div');
      let box = null;
      const fill = () => {
        const s = all.find((x) => x.id === sale.id);
        if (!s) { box.close(); popup = null; return; }
        const report = S.promoReport(lines, edits(), s.id);
        const item = (p) => h('div', null,
          h('div', null, h('b', null, S.promoLabel(p)),
            h('div', { class: 'mute' }, [S.typeName(p), p.note].filter(Boolean).join(' · ')),
            h('div', null, `${U.int(p.orders)} đơn · doanh thu ${U.vnd(p.net)} đ · giảm ${U.vnd(p.disc)} đ`)),
          p.keys.length ? h('button', { class: 'btn', type: 'button', onclick: () => open(`Đơn · ${p.name}`, p.keys) }, 'Xem đơn') : null,
          canEdit ? h('button', { class: 'btn', type: 'button', title: 'Sửa chương trình ' + p.name, 'aria-label': 'Sửa chương trình ' + p.name,
            onclick: () => S.editPromo({ promo: S.promos(edits()).find((x) => x.id === p.id), edits, write }) }, U.ico('edit')) : null);
        const choose = () => S.promoPicker({
          edits, picked: s.p, write,
          onPick: (ids) => {
            if (!confirm(`Lưu chương trình của kỳ "${s.name}"? Đơn đang chọn chương trình bị bỏ thì không tính nữa.`)) return;
            write(S.saveChanges(s.id, Object.assign({}, s, { p: ids })), `Đã lưu chương trình của kỳ ${s.name}`);
          },
        });
        body.replaceChildren(...[
          undoBar(),
          h('h3', null, s.name),
          h('div', { class: 'mute' }, `${U.monthVN(s.month)} · ${S.span(s)} · ${U.int(s.orders)} đơn · doanh thu ${U.vnd(s.net)} đ · giảm ${U.vnd(s.disc)} đ` + (report.none ? ` · ${U.int(report.none)} đơn chưa chọn chương trình` : '')),
          h('div', { class: 'salelist' }, report.rows.length ? report.rows.map(item) : h('div', { class: 'mute' }, 'Kỳ này chưa có chương trình nào.')),
          report.rows.length > 1 ? h('div', { class: 'hint' }, 'Một đơn chọn nhiều chương trình thì tính ở mỗi chương trình, nên cộng lại có thể lớn hơn tổng của kỳ.') : null,
          h('div', { class: 'mfoot' },
            canEdit ? [U.btn('plus', 'Chọn chương trình', choose, 'pri'), U.btn('edit', 'Sửa kỳ', () => S.editSale({ sale: s, edits, write }))] : null,
            s.keys.length ? U.btn('search', 'Đơn của kỳ', () => open(`Đơn kỳ ${s.name}`, s.keys)) : null,
            U.btn('close', 'Đóng', () => box.close())),
        ].filter(Boolean));
      };
      box = U.modal('Chi tiết kỳ sale', body, { width: '640px' });
      popup = () => { if (body.isConnected) fill(); };
      fill();
    }

    const bar = U.toolbar({
      readOnly: !canEdit,
      add: addSale,
      edit: () => { const s = rows.find((r) => selected.has(r.id)); if (!s) return; if (canEdit) S.editSale({ sale: s, edits, write }); else view(s); },
      remove: () => removeSales(rows.filter((r) => selected.has(r.id))),
      reload: async () => { await SD.daily.reload(); draw(); },
      export: may.export ? () => (grid ? grid.exportCsv() : U.toast('Chưa có dữ liệu để xuất.')) : null,
      columns: (at) => grid && grid.columns(at),
    });
    const fields = [
      { k: 'find', label: 'Tìm kỳ sale, chương trình', type: 'text', quick: true, get: (r) => [r.name, ...r.promos] },
      { k: 'month', label: 'Tháng', type: 'multi', get: (r) => U.monthVN(r.month) },
      { k: 'promos', label: 'Chương trình khuyến mãi', type: 'multi', get: (r) => r.promos },
      { k: 'kinds', label: 'Hình thức khuyến mại', type: 'multi', get: (r) => r.kinds },
      { k: 'orders', label: 'Số đơn', type: 'range', get: (r) => r.orders },
      { k: 'net', label: `Doanh thu (đ, ${SD.vat.word()})`, type: 'range', get: (r) => Math.round(r.net) },
    ];
    const panel = U.filterPanel({ fields, state: detail, onChange: () => drawList() });
    const notice = h('div');
    const top = h('div');
    const box = h('div');
    const tabs = h('div', { class: 'promotabs' });
    const saleCard = h('div', { class: 'card' }, bar.el, panel.el, box);
    const body = h('div');
    const root = h('div', null, notice, tabs, top, body);

    function list(shown) {
      const show = (fmt) => (v) => (v === null || v === undefined || v === '' ? '–' : fmt(v));
      const num = (k, label, fmt, more) => Object.assign({ k, label, num: true, filter: 'num', get: (r) => r[k], fmt: show(fmt) }, more);
      const day = (k, label) => ({ k, label, filter: 'date', get: (r) => r[k], fmt: (v) => (v ? U.dateVN(v) : '') });
      grid = U.dataTable({
        rows: shown, state: table, sheet: true, pageSize: 50, csv: 'ky-sale', selected, rowId: (r) => r.id, onSelect: () => bar.set(selected.size),
        sort: { k: 'from', dir: 'desc' }, onRow: view, openKey: 'name',
        cols: [
          { k: 'name', label: 'Kỳ sale', filter: 'text', get: (r) => r.name },
          { k: 'month', label: 'Tháng', filter: [...new Set(shown.map((r) => r.month))].sort().map((v) => [v, U.monthVN(v)]), get: (r) => r.month, fmt: (v) => (v ? U.monthVN(v) : '') },
          day('from', 'Từ ngày'), day('to', 'Đến ngày'),
          { k: 'promos', label: 'Chương trình', filter: 'text', get: (r) => r.promos.join(', ') },
          num('orders', 'Số đơn', U.int), num('q', 'Sản phẩm', U.int), num('net', 'Doanh thu', U.vnd),
          num('aov', 'TB mỗi đơn', U.vnd, { sum: false }), num('perDay', 'Doanh thu mỗi ngày', U.vnd, { sum: false }),
          num('delta', 'Δ mỗi ngày so kỳ trước', (v) => U.delta(v), { sum: false, filter: undefined }),
          num('off', '% Giảm giá', (v) => U.pct0(v), { sum: false, filter: undefined }),
          num('loose', 'Đơn chưa chọn kỳ', U.int, { sum: false }),
        ],
      });
      return grid.el;
    }
    function drawList() {
      const shown = panel.apply(rows);
      const visible = new Set(shown.map((r) => r.id));
      [...selected].forEach((id) => { if (!visible.has(id)) selected.delete(id); }); // không xóa nhầm kỳ đang bị lọc ẩn
      bar.set(selected.size);
      grid = null;
      box.replaceChildren(shown.length ? list(shown) : h('div', { class: 'mute' }, all.length ? 'Không có kỳ sale nào khớp bộ lọc.' : 'Chưa khai kỳ sale nào. Bấm "Thêm mới" để khai kỳ đầu tiên.'));
    }

    function draw() {
      if (!SD.daily.cached()) { notice.replaceChildren(V.banner('info', 'Đang mở dữ liệu đã nhập…')); return; }
      const store = SD.daily.cached();
      lines = SD.daily.reportLines(store.orders, store.edits).filter((l) => !SD.daily.dropped(l));
      const last = lines.reduce((a, l) => (l.d > a ? l.d : a), '');
      all = S.report(lines, store.edits, last).map((s) => {
        const promos = S.promos(store.edits, s.id);
        return Object.assign(s, { promos: promos.map((p) => p.name), kinds: [...new Set(promos.map(S.typeName).filter(Boolean))] });
      });
      const quick = SD.periods.range(flt.preset);
      if (quick) { flt.from = quick.from; flt.to = quick.to; }
      if (flt.preset === 'all') { flt.from = null; flt.to = null; }
      rows = all.filter((s) => s.to >= (flt.from || EDGE.from) && s.from <= (flt.to || EDGE.to));

      const dateInput = (key) => V.dateInput(flt[key], (v) => { flt.preset = 'custom'; flt[key] = v; if (flt.from && flt.to && flt.from > flt.to) flt[key === 'from' ? 'to' : 'from'] = v; draw(); });
      top.replaceChildren(V.filterCard(V.fields(
        V.field('Kỳ', V.periodSelect(['all', ...SD.periods.LIST.map(([k]) => k), 'custom'], flt.preset, (v) => { flt.preset = v; draw(); })),
        V.field('Từ ngày', dateInput('from'), { tag: 'div' }),
        V.field('Đến ngày', dateInput('to'), { tag: 'div' }))));
      notice.replaceChildren(...[SD.daily.syncNote(), undoBar()].filter(Boolean));
      tabs.replaceChildren(...TABS.map(([k, label]) => V.chip(label, { on: tab === k, onClick: () => { tab = k; draw(); } })));
      top.hidden = tab === 'voucher'; // voucher không tính theo kỳ
      if (tab === 'sale') { body.replaceChildren(saleCard); drawList(); }
      else if (tab === 'program') body.replaceChildren(S.programList({ lines, edits, sales: rows, write, open, may, redraw: draw }));
      else body.replaceChildren(S.voucherList({ edits, write, may, redraw: draw }));
      if (popup) popup();
    }

    draw();
    if (!SD.daily.cached()) SD.daily.load().then(() => { if (root.isConnected) draw(); });
    SD.daily.watch(root, (remote) => { if (remote) undo = null; if (root.isConnected) draw(); });
    return root;
  };
})();
