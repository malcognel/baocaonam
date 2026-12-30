/* Danh sách Đơn hàng: mỗi đơn một dòng; thêm, nhân bản, sửa, xóa, hoàn tác. Đồng bộ qua Drive.
   Đơn từ file: sửa và xóa ghi vào store.edits (nhập lại file không mất). Đơn nhập tay: nằm thẳng trong store.orders. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = (SD.orders = SD.orders || {});
  const selected = new Set();
  const table = {}; // giữ bộ lọc cột, thứ tự, trang khi vẽ lại
  const detail = { open: false, values: {} }; // bộ lọc chi tiết
  let undo = null; // { message, orders: {khóa: đơn|null}, edits: {khóa: sửa|null} }

  const uniq = (list) => [...new Set(list.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));

  /* may: quyền trên đơn hàng { add, edit, remove, export } */
  NS.section = ({ may, redraw }) => {
    const readOnly = !may.edit;
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const Y = SD.daily;
    let keys = new Set();
    let rows = []; // theo kỳ và bộ lọc ở đầu trang
    let shown = []; // sau bộ lọc chi tiết
    let grid = null;
    let groups = new Map(); // mã SKU → { group } để lọc theo nhóm hàng

    const store = () => Y.cached();
    const applied = () => Object.values(SD.dailyEdits.apply(store().orders, store().edits));
    const lists = () => {
      const all = applied();
      return { channels: uniq([...Y.CHANNELS, ...all.map((o) => o.ch)]), statuses: uniq([...Y.STATUSES, ...all.map((o) => o.st)]) };
    };

    let drawn = null; // bản đang hiện trên bảng: gốc để biết người dùng đã đổi ô nào
    async function write(changes, message, seen) {
      let back;
      try { back = await NS.actions.commit(Y, changes, seen); } catch (e) { U.toast('Không lưu được trên máy này: ' + e.message, 6000); return false; }
      undo = message ? Object.assign({ message }, back) : null;
      redraw();
      return true;
    }

    const { blank, copyOf, newId } = NS.actions;
    const addSale = () => NS.sales.editSale({ edits: () => store().edits, write });

    /* key = null: đơn mới nhập tay */
    function openForm(order, key, title, tagIds = key ? NS.tags.idsOf(store().edits, key) : [], sale = key ? NS.sales.pickOf(store().edits, key) : { id: '', p: [] }) {
      const listTags = () => NS.tags.list(store().edits);
      const seen = drawn || store(); // chụp lúc mở popup
      const pickTags = (ids, onDone, refresh) => NS.tags.popup({ row: { id: key ? store().orders[key].id : '', key }, edits: () => store().edits, write: after(refresh), draft: { ids, onDone } });
      // vai không xóa được thì đơn mới không có Hoàn tác (Hoàn tác = xóa), nói rõ ngay ở hộp xác nhận
      const keep = !key && !may.remove;
      SD.cloudStore.store('products').cached().then((catalog) => NS.form(Object.assign({
        title, key, order, catalog, sold: applied(), warn: keep ? 'Chỉ Quản lý xóa được đơn đã lưu.' : '',
        tags: { ids: tagIds, list: listTags, pick: pickTags },
        sale: Object.assign({ options: (date, current) => NS.sales.options(store().edits, date, current), chips: (id, picked, changed) => NS.sales.chips(store().edits, id, picked, changed), warn: (id, date) => NS.sales.warnDate(store().edits, id, date) }, sale),
        onSave: async (form, mode, ids, camp) => {
          const { id, key: at, changes } = NS.actions.saveChanges(store(), key, form, newId());
          const had = listTags().filter((t) => NS.tags.idsOf(store().edits, at).includes(t.id)).map((t) => t.id);
          if (String(had) !== String(ids)) changes.edits = Object.assign({}, changes.edits, NS.tags.assignChanges(at, ids).edits);
          const was = NS.sales.pickOf(store().edits, at);
          if (camp.id !== was.id || camp.p.join() !== was.p.join()) changes.edits = Object.assign({}, changes.edits, NS.sales.assignChanges(at, camp.id, camp.p).edits);
          if (!(await write(changes, keep ? null : `${key ? 'Đã sửa' : 'Đã thêm'} đơn ${id}`, seen))) return openForm(form, key, title, ids, camp);
          if (keep) U.toast(`Đã thêm đơn ${id}`);
          NS.warnMaster(store(), key, order, form);
          if (mode === 'new') openForm(blank(), null, 'Thêm đơn hàng');
          if (mode === 'copy') openForm(copyOf(form), null, 'Nhân bản đơn hàng', ids, camp);
          return undefined;
        },
      }, lists())));
    }
    const editRow = (row) => openForm(Object.assign({}, row, { lines: row.lines.map((l) => Object.assign({}, l)) }), row.key, `Sửa đơn ${row.id}`);

    async function removeRows(list, beforeWrite) {
      if (!list.length) return false;
      const what = list.length === 1 ? `đơn ${list[0].id}` : `${list.length} đơn`;
      if (!confirm(`Xóa ${what}? Đơn cũng bị xóa trên mọi máy. Ngay sau đó có thể Hoàn tác.`)) return false;
      const changes = NS.actions.removeChanges(store(), list);
      selected.clear();
      if (beforeWrite) beforeWrite(); // đóng phiếu trước, để đồng bộ chạy ngay
      const ok = await write(changes, `Đã xóa ${what}`);
      if (ok) notice.scrollIntoView({ block: 'center' }); // cho thấy nút Hoàn tác
      return ok;
    }

    function view(row) {
      const edited = row.src !== Y.MANUAL && !!(store().edits && store().edits[row.key]);
      NS.invoice(row, {
        onEdit: may.edit ? () => editRow(row) : null,
        onCopy: may.add ? () => copyRow(row) : null,
        onTag: canTag ? (refresh) => tagRow(row, after(refresh)) : null,
        onRemove: may.remove ? (close) => removeRows([row], close) : null,
        onRevert: may.edit && edited ? () => write({ edits: { [row.key]: null } }, `Đã bỏ chỉnh sửa đơn ${row.id}`) : null,
        canExport: may.export,
      });
    }

    const tagRow = (row, save = write) => NS.tags.popup({ row, edits: () => store().edits, write: save });
    const copyRow = (row) => openForm(copyOf(row), null, 'Nhân bản đơn hàng', NS.tags.idsOf(store().edits, row.key), NS.sales.pickOf(store().edits, row.key));
    /* ghi xong thì vẽ lại chỗ đang mở (phiếu, popup sửa) */
    const after = (refresh) => async (changes, message) => { const ok = await write(changes, message); if (ok) refresh(); return ok; };

    const canTag = may.add || may.edit;
    const picked = () => shown.filter((r) => selected.has(r.key));
    const one = () => (picked().length === 1 ? picked()[0] : null);
    const bar = U.toolbar({
      readOnly,
      add: may.add ? () => openForm(blank(), null, 'Thêm đơn hàng') : null,
      copy: may.add ? () => one() && copyRow(one()) : null,
      edit: () => one() && (readOnly ? view(one()) : editRow(one())),
      remove: may.remove ? () => removeRows(picked()) : null,
      reload: async () => { await Y.reload(); redraw(); },
      export: may.export ? () => (grid ? grid.exportCsv() : U.toast('Chưa có dữ liệu để xuất.')) : null,
      columns: (at) => grid && grid.columns(at),
      extra: canTag ? [['calendar', 'Thêm kỳ sale', addSale]] : [],
    });
    const onSelect = () => bar.set(picked().length);

    /* sửa trong ô: cùng cách lưu với popup sửa đơn */
    const saveCell = (r, patch, label) => {
      const form = Object.assign({}, r, { lines: r.lines.map((l) => Object.assign({}, l)) }, patch);
      return write(NS.actions.saveChanges(store(), r.key, form, newId()).changes, `Đã sửa ${label.toLowerCase()} của đơn ${r.id}`, drawn)
        .then((ok) => { if (ok) NS.warnMaster(store(), r.key, r, form); return ok; });
    };

    function list() {
      drawn = store();
      const cells = may.edit ? NS.cells({ pii: may.pii, channels: () => lists().channels, statuses: () => lists().statuses, save: saveCell }) : {};
      const word = (k, label) => ({ k, label, filter: 'text', get: (r) => r[k] || '' });
      const pickOf = (k, label) => ({ k, label, filter: uniq(rows.map((r) => r[k])).map((v) => [v, v]), get: (r) => r[k] || '' });
      const date = (k, label, get) => ({ k, label, filter: 'date', get, fmt: (v) => (v ? U.dateVN(v) + (v.length > 10 ? ' ' + v.slice(11) : '') : '') });
      grid = U.dataTable({
        rows: shown, state: table, sheet: true, pageSize: 50, csv: 'don-hang', selected, rowId: (r) => r.key, onSelect,
        sort: { k: 'when', dir: 'desc' }, onRow: view, openKey: 'id',
        cols: [
          date('when', 'Ngày tạo đơn', (r) => r.d + ' ' + r.time),
          date('ship', 'Ngày giao hàng', (r) => r.ship || ''),
          pickOf('st', 'Trạng thái'),
          pickOf('type', 'Loại đơn'),
          { k: 'id', label: 'Hóa đơn', filter: 'text', get: (r) => r.id, fmt: (v, r) => [h('span', { class: 'link' }, v), r.edited ? [' ', h('span', { class: 'pill' }, 'đã sửa')] : null] },
          { k: 'tags', label: 'Tag', filter: 'text', get: (r) => r.tags.map((t) => t.name).join(', '), fmt: (v, r) => NS.tags.cell(r.tags, canTag ? () => tagRow(r) : null) },
          ...NS.sales.columns({ edits: () => store().edits, write, canTag }),
          word('cust', 'Người nhận'),
          word('tel', 'SĐT người nhận'),
          { k: 'ckind', label: 'Phân loại khách', filter: NS.customer.KINDS.map((v) => [v, v]), get: (r) => r.ckind },
          Object.assign(word('addr', 'Địa chỉ'), { tip: (r) => r.addr || '' }),
          pickOf('ch', 'Kênh bán hàng'),
          word('seller', 'NV bán hàng'),
          word('by', 'Thu ngân'),
          { k: 'q', label: 'SL', num: true, filter: 'num', get: (r) => r.q, fmt: U.int },
          { k: 'kinds', label: 'Loại giảm giá', filter: 'text', get: (r) => r.kinds.join(', ') },
          { k: 'other', label: 'Thu khác', num: true, filter: 'num', get: (r) => Math.round(r.other || 0), fmt: U.vnd },
          { k: 'net', label: 'Tổng thanh toán', num: true, filter: 'num', get: (r) => Math.round(r.net), fmt: U.vnd },
          pickOf('src', 'Nguồn'),
        ].map((c) => Object.assign(c, { edit: cells[c.k] || c.edit })),
      });
      return grid.el;
    }

    /* khung dựng một lần: vẽ lại chỉ thay bảng, ô đang gõ trong bộ lọc không mất */
    const panel = U.filterPanel({ fields: NS.filterFields({ pii: may.pii, goods: () => groups }), state: detail, onChange: () => drawList() });
    const notice = h('div');
    const box = h('div');
    const el = h('div', null, notice, h('div', { class: 'card' }, bar.el, panel.el, box));

    function drawList() {
      shown = panel.apply(rows);
      const visible = new Set(shown.map((r) => r.key));
      [...selected].forEach((k) => { if (!visible.has(k)) selected.delete(k); }); // không xóa nhầm đơn đang bị lọc ẩn
      onSelect();
      grid = null;
      box.replaceChildren(shown.length ? list() : h('div', { class: 'mute' }, rows.length ? 'Không có đơn nào khớp bộ lọc.' : 'Không có đơn nào trong kỳ và bộ lọc đang chọn.'));
    }
    function draw() {
      const allTags = NS.tags.list(store().edits), allSales = NS.sales.list(store().edits), allPromos = NS.sales.promos(store().edits);
      const all = NS.customer.allRows(); // phân loại khách xét trên mọi đơn, không theo kỳ đang lọc
      const kindOf = NS.customer.classifier(all);
      rows = all.filter((r) => keys.has(r.key))
        .map((r) => { const sale = NS.sales.of(store().edits, r.key, allSales); return Object.assign(r, { tags: NS.tags.of(store().edits, r.key, allTags), kinds: NS.discount.names(r), ckind: kindOf(r), camp: sale ? sale.label : '', campId: sale ? sale.id : '', promos: NS.sales.promosOf(store().edits, r.key, allPromos).map((p) => p.name) }); });
      notice.replaceChildren(...(undo ? [V.undoBanner([undo.message], () => { const u = undo; write({ orders: u.orders, edits: u.edits }).then((ok) => ok && U.toast('Đã hoàn tác.')); })] : []));
      drawList();
    }

    const useCatalog = (doc) => {
      groups = new Map(Object.values(doc.items || {}).flatMap((p) => [p.sku, ...p.variants.map((v) => v.sku)].map((sku) => [sku, p])));
      drawList();
    };
    const catalog = SD.cloudStore.store('products');
    catalog.cached().then((doc) => (Object.keys(doc.items).length ? doc : catalog.pull())).then(useCatalog).catch(() => {});

    return { el, setKeys(next) { keys = next; draw(); }, reset() { undo = null; } };
  };
})();
