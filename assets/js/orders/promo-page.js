/* Trang Doanh số Online · Khuyến mãi: khai kỳ sale từng tháng, các chương trình của mỗi kỳ và số đơn, doanh thu. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const S = NS.sales;
  let month = null;

  (SD.views = SD.views || {})['d-promo'] = (state) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const root = h('div');
    const may = state.perms.orders;
    const canEdit = may.add || may.edit;
    const gap = { marginTop: '14px' };
    let undo = null;
    const edits = () => SD.daily.cached().edits;

    async function write(changes, message) {
      let back;
      try { back = await NS.actions.commit(SD.daily, changes); } catch (e) { U.toast('Không lưu được trên máy này: ' + e.message, 6000); return false; }
      undo = message ? Object.assign({ message }, back) : null;
      draw();
      return true;
    }
    const addSale = () => S.editSale({ date: month === SD.periods.today().slice(0, 7) ? null : month + '-01', edits, write, onSaved: (id, form) => { month = form.from.slice(0, 7); draw(); } });
    const open = (title, keys) => {
      const want = new Set(keys);
      const store = SD.daily.cached();
      NS.listPopup({ title, may, rows: SD.daily.orderRows(SD.dailyEdits.apply(store.orders, store.edits)).filter((o) => want.has(o.key)) });
    };

    function saleCard(sale, lines) {
      const report = S.promoReport(lines, edits(), sale.id);
      const num = (k, label, fmt) => ({ k, label, num: true, sum: false, get: (r) => r[k], fmt: (v) => (v === null || v === undefined || v === '' ? '–' : fmt(v)) });
      const name = (v, r) => [v, canEdit && r && r.id ? [' ', h('button', {
        class: 'btn', type: 'button', title: 'Sửa chương trình ' + r.name, 'aria-label': 'Sửa chương trình ' + r.name,
        onclick: (e) => { e.stopPropagation(); S.editPromo({ sale, promo: { id: r.id, name: r.name, kind: r.kind, value: r.value, note: r.note }, edits, write }); },
      }, U.ico('edit'))] : null];
      const table = report.rows.length ? U.dataTable({
        rows: report.rows, onRow: (r) => (r.keys.length ? open(`Đơn · ${r.name}`, r.keys) : U.toast('Chưa có đơn nào chọn chương trình này.')),
        cols: [
          { k: 'name', label: 'Chương trình', get: (r) => r.name, cls: 'wrap', fmt: name },
          { k: 'kind', label: 'Loại', get: (r) => NS.discount.KINDS[r.kind] || '' },
          { k: 'value', label: 'Mức', get: (r) => r.value },
          { k: 'note', label: 'Điều kiện', get: (r) => r.note, cls: 'wrap' },
          num('orders', 'Số đơn', U.int), num('net', 'Doanh thu', U.vnd), num('disc', 'Giảm giá', U.vnd),
        ],
      }).el : h('div', { class: 'mute' }, 'Kỳ này chưa có chương trình nào.');
      const total = `${U.int(sale.orders)} đơn · doanh thu ${U.vnd(sale.net)} đ · giảm ${U.vnd(sale.disc)} đ` + (report.none ? ` · ${U.int(report.none)} đơn chưa chọn chương trình` : '');
      const act = canEdit ? h('div', { class: 'promochips' },
        U.btn('plus', 'Thêm chương trình', () => S.editPromo({ sale, edits, write }), 'pri'),
        U.btn('edit', 'Sửa kỳ', () => S.editSale({ sale, edits, write }))) : null;
      return V.card(sale.name, `${S.span(sale)} · ${total}`, h('div', null, act, table));
    }

    function draw() {
      if (!SD.daily.cached()) { root.replaceChildren(V.banner('info', 'Đang mở dữ liệu đã nhập…')); return; }
      root.replaceChildren();
      const note = SD.daily.syncNote();
      if (note) root.append(note);
      if (undo) root.append(V.undoBanner([undo.message], () => { const u = undo; write({ orders: u.orders, edits: u.edits }).then((ok) => ok && U.toast('Đã hoàn tác.')); }));
      const store = SD.daily.cached();
      const lines = SD.daily.flatten(store.orders, store.edits).filter((l) => !SD.daily.dropped(l));
      const last = lines.reduce((a, l) => (l.d > a ? l.d : a), '');
      const all = S.report(lines, store.edits, last);
      const now = SD.periods.today().slice(0, 7);
      const months = [...new Set([now, ...all.map((s) => s.from.slice(0, 7))])].sort().reverse();
      if (!months.includes(month)) month = now;
      root.append(V.card(null, null, h('div', null,
        h('div', { class: 'promochips' },
          V.select(months.map((m) => [m, U.monthVN(m)]), month, (v) => { month = v; draw(); }),
          canEdit ? U.btn('calendar', 'Thêm kỳ sale', addSale, 'pri') : null),
        h('div', { class: 'hint' }, 'Số liệu tính trên đơn chưa hủy, mọi kênh. Chọn kỳ và chương trình cho đơn ở trang Đơn hàng. Một đơn chọn nhiều chương trình thì tính ở mỗi chương trình, nên cộng các dòng có thể lớn hơn tổng của kỳ.'))));
      const shown = all.filter((s) => S.inMonth(s, month)).reverse();
      if (!shown.length) root.append(h('div', { style: gap }, V.banner('info', 'Tháng này chưa khai kỳ sale nào.')));
      shown.forEach((s) => root.append(h('div', { style: gap }, saleCard(s, lines))));
    }

    draw();
    if (!SD.daily.cached()) SD.daily.load().then(() => { if (root.isConnected) draw(); });
    SD.daily.watch(root, (remote) => { if (remote) undo = null; if (root.isConnected) draw(); });
    return root;
  };
})();
