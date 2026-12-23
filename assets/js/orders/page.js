/* Danh sách Đơn hàng: mỗi đơn một dòng; thêm, nhân bản, sửa, xóa, hoàn tác. Đồng bộ qua Drive.
   Đơn từ file: sửa và xóa ghi vào store.edits (nhập lại file không mất). Đơn nhập tay: nằm thẳng trong store.orders. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = (SD.orders = SD.orders || {});
  const selected = new Set();
  const table = {}; // giữ bộ lọc cột, thứ tự, trang khi vẽ lại
  let undo = null; // { message, orders: {khóa: đơn|null}, edits: {khóa: sửa|null} }

  const uniq = (list) => [...new Set(list.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
  const nowStamp = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  const newId = () => 'T' + nowStamp().slice(2, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();

  NS.section = ({ readOnly, redraw }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const Y = SD.daily;
    const el = h('div');
    let keys = new Set();
    let rows = [];
    let grid = null;

    const store = () => Y.cached();
    const applied = () => Object.values(SD.dailyEdits.apply(store().orders, store().edits));
    const lists = () => {
      const all = applied();
      return { channels: uniq([...Y.CHANNELS, ...all.map((o) => o.ch)]), statuses: uniq([...Y.STATUSES, ...all.map((o) => o.st)]) };
    };

    async function write(changes, message) {
      let back;
      try { back = await NS.actions.commit(Y, changes); } catch (e) { U.toast('Không lưu được trên máy này: ' + e.message, 6000); return false; }
      undo = message ? Object.assign({ message }, back) : null;
      redraw();
      return true;
    }

    const blank = () => ({ t: nowStamp(), ch: 'Facebook', st: 'Lưu tạm', voucher: 0, lines: [] });
    const copyOf = (row) => {
      const out = Object.assign(blank(), { ch: row.ch, voucher: row.voucher || 0, cust: row.cust, tel: row.tel, addr: row.addr, note: row.note, cod: row.cod });
      out.lines = row.lines.map((l) => ({ sku: l.sku, name: l.name, unitName: l.unitName, q: l.q, price: l.price, disc: l.disc }));
      return out;
    };

    /* key = null: đơn mới nhập tay */
    function openForm(order, key, title) {
      SD.cloudStore.store('products').cached().then((catalog) => NS.form(Object.assign({
        title, order, catalog, sold: applied(),
        onSave: async (form, mode) => {
          const { id, changes } = NS.actions.saveChanges(store(), key, form, newId());
          if (!(await write(changes, `${key ? 'Đã sửa' : 'Đã thêm'} đơn ${id}`))) return openForm(form, key, title);
          if (mode === 'new') openForm(blank(), null, 'Thêm đơn hàng');
          if (mode === 'copy') openForm(copyOf(form), null, 'Nhân bản đơn hàng');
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
      return write(changes, `Đã xóa ${what}`);
    }

    function view(row) {
      const edited = row.src !== Y.MANUAL && !!(store().edits && store().edits[row.key]);
      NS.invoice(row, {
        readOnly,
        onEdit: () => editRow(row),
        onCopy: () => openForm(copyOf(row), null, 'Nhân bản đơn hàng'),
        onRemove: (close) => removeRows([row], close),
        onRevert: edited ? () => write({ edits: { [row.key]: null } }, `Đã bỏ chỉnh sửa đơn ${row.id}`) : null,
      });
    }

    const picked = () => rows.filter((r) => selected.has(r.key));
    const one = () => (picked().length === 1 ? picked()[0] : null);
    const bar = U.toolbar({
      readOnly,
      add: () => openForm(blank(), null, 'Thêm đơn hàng'),
      copy: () => one() && openForm(copyOf(one()), null, 'Nhân bản đơn hàng'),
      edit: () => one() && (readOnly ? view(one()) : editRow(one())),
      remove: () => removeRows(picked()),
      reload: async () => { await Y.sync(); redraw(); },
      export: () => (grid ? grid.exportCsv() : U.toast('Chưa có dữ liệu để xuất.')),
    });
    const onSelect = () => bar.set(picked().length);

    function list() {
      const word = (k, label) => ({ k, label, filter: 'text', get: (r) => r[k] || '' });
      const pickOf = (k, label) => ({ k, label, filter: uniq(rows.map((r) => r[k])).map((v) => [v, v]), get: (r) => r[k] || '' });
      const date = (k, label, get) => ({ k, label, filter: 'date', get, fmt: (v) => (v ? U.dateVN(v) + (v.length > 10 ? ' ' + v.slice(11) : '') : '') });
      grid = U.dataTable({
        rows, state: table, sheet: true, pageSize: 50, csv: 'don-hang', selected, rowId: (r) => r.key, onSelect,
        sort: { k: 'when', dir: 'desc' }, onRow: view,
        cols: [
          date('when', 'Ngày tạo đơn', (r) => r.d + ' ' + r.time),
          date('ship', 'Ngày giao hàng', (r) => r.ship || ''),
          Object.assign(pickOf('st', 'Trạng thái'), { fmt: (v) => h('span', { class: 'link' }, v) }),
          pickOf('type', 'Loại đơn'),
          { k: 'id', label: 'Hóa đơn', filter: 'text', get: (r) => r.id, fmt: (v, r) => [h('span', { class: 'link' }, v), r.edited ? [' ', h('span', { class: 'pill' }, 'đã sửa')] : null] },
          word('cust', 'Người nhận'),
          word('tel', 'SĐT người nhận'),
          Object.assign(word('addr', 'Địa chỉ'), { tip: (r) => r.addr || '' }),
          pickOf('ch', 'Kênh bán hàng'),
          word('seller', 'NV bán hàng'),
          word('by', 'Thu ngân'),
          { k: 'q', label: 'SL', num: true, filter: 'num', get: (r) => r.q, fmt: U.int },
          { k: 'net', label: 'Tổng thanh toán', num: true, filter: 'num', get: (r) => Math.round(r.net), fmt: U.vnd },
          pickOf('src', 'Nguồn'),
        ],
      });
      return grid.el;
    }

    function draw() {
      rows = Y.orderRows(SD.dailyEdits.apply(store().orders, store().edits)).filter((r) => keys.has(r.key));
      [...selected].forEach((k) => { if (!keys.has(k)) selected.delete(k); });
      onSelect();
      grid = null;
      el.replaceChildren(...[
        undo ? V.undoBanner([undo.message], () => { const u = undo; write({ orders: u.orders, edits: u.edits }).then((ok) => ok && U.toast('Đã hoàn tác.')); }) : null,
        h('div', { class: 'card' }, bar.el, rows.length ? list() : h('div', { class: 'mute' }, 'Không có đơn nào trong kỳ và bộ lọc đang chọn.'))].filter(Boolean));
    }

    return { el, setKeys(next) { keys = next; draw(); }, reset() { undo = null; } };
  };
})();
