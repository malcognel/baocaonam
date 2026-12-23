/* Danh sách hàng hóa kèm số bán (trang Doanh số Online · Sản phẩm).
   Danh sách dùng chung mọi cửa hàng; thêm, sửa, nhân bản, xóa, hoàn tác; lưu trên Drive. */
(function () {
  'use strict';
  const M = SD.products;
  const store = () => SD.cloudStore.store('products');
  const selected = new Set();
  const table = {}; // giữ từ khóa, bộ lọc cột, thứ tự, trang khi vẽ lại
  let undo = null; // { message, changes }
  let doneBy = null; // mốc Drive ngay sau thay đổi của máy này

  const NONE = { orders: 0, q: 0, gross: 0, disc: 0, net: 0 };
  const STATE = [['on', 'Đang kinh doanh'], ['off', 'Ngừng kinh doanh'], ['new', 'Chưa có trong danh sách']];
  const stateOf = (r) => (r.unlisted ? 'new' : r.active ? 'on' : 'off');
  const stateName = (v) => STATE.find((s) => s[0] === v)[1];

  /* host: khung trang (rời trang thì thôi theo dõi). Trả { el, setSales(dòng đơn đã lọc) } */
  SD.products.section = ({ host, readOnly }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const el = h('div');
    let doc = SD.cloudStore.empty();
    let lines = [];
    let problem = null;
    let loading = true;
    let busy = false;

    async function reload() {
      loading = true; problem = null; draw();
      try { doc = await store().pull(); } catch (e) { problem = e.message; }
      loading = false; draw();
    }

    /* ghi thay đổi lên Drive; message = câu báo kèm nút Hoàn tác */
    async function commit(changes, message) {
      if (busy) return false;
      busy = true;
      const back = SD.cloudStore.inverse(doc, changes);
      try {
        doc = await store().save(changes);
        undo = message ? { message, changes: back } : null;
        doneBy = doc.updatedAt;
        problem = null;
        busy = false; draw();
        return true;
      } catch (e) {
        busy = false;
        U.toast('Chưa lưu được: ' + e.message, 7000);
        return false;
      }
    }

    function openForm(product, title) {
      M.form({
        title, product, items: doc.items, readOnly,
        onSave: async (p, mode) => {
          const existed = !!doc.items[p.id];
          const record = Object.assign({}, p, { updatedAt: new Date().toISOString() });
          const ok = await commit({ [p.id]: record }, `${existed ? 'Đã sửa' : 'Đã thêm'} hàng hóa ${p.sku}`);
          if (!ok) return openForm(p, title); // lỗi mạng: mở lại form, không mất nội dung đã gõ
          if (mode === 'new') openForm(M.blank(), 'Thêm hàng hóa');
          if (mode === 'copy') openForm(M.duplicate(record, doc.items), 'Nhân bản hàng hóa');
          return undefined;
        },
      });
    }
    const editTitle = readOnly ? 'Hàng hóa' : 'Sửa hàng hóa';
    const openRow = (r) => (r.unlisted ? openForm(r.draft, readOnly ? editTitle : 'Thêm vào danh sách') : openForm(doc.items[r.id], editTitle));

    const picked = () => [...selected].map((id) => doc.items[id]).filter(Boolean);

    /* thanh công cụ theo ngữ cảnh: Sửa, Nhân bản khi chọn đúng một; Xóa khi có chọn */
    const actions = h('div', { class: 'actions' });
    const act = (icon, label, onclick, cls, title) => h('button', { class: 'btn ' + (cls || ''), title: title || label, 'aria-label': title || label, onclick }, U.ico(icon), label ? h('span', null, label) : null);
    function drawActions() {
      const list = picked();
      const one = list.length === 1 ? list[0] : null;
      actions.replaceChildren(...[
        list.length ? h('span', { class: 'mute' }, `Đã chọn ${list.length}`) : null,
        one ? act(readOnly ? 'search' : 'edit', readOnly ? 'Xem' : 'Sửa', () => openForm(one, editTitle)) : null,
        one && !readOnly ? act('copy', 'Nhân bản', () => openForm(M.duplicate(one, doc.items), 'Nhân bản hàng hóa')) : null,
        list.length && !readOnly ? act('trash', 'Xóa', remove, 'danger') : null,
        readOnly ? null : act('plus', 'Thêm mới', () => openForm(M.blank(), 'Thêm hàng hóa'), 'pri'),
        act('refresh', null, reload, '', 'Tải lại từ Drive')].filter(Boolean));
    }

    async function remove() {
      const list = picked();
      if (!list.length) return undefined;
      if (!confirm(`Xóa ${list.length} hàng hóa đã chọn? Ngay sau đó có thể Hoàn tác.`)) return undefined;
      const ok = await commit(Object.fromEntries(list.map((p) => [p.id, null])), `Đã xóa ${list.length} hàng hóa`);
      if (ok) { selected.clear(); draw(); }
      return undefined;
    }

    const price = (p, key) => {
      const list = p.variants.length ? p.variants.map((v) => v[key]) : [p[key]];
      return list.reduce((a, b) => a + b, 0) / list.length;
    };

    function list(rows) {
      const num = (k, label, fmt) => ({ k, label, num: true, get: (r) => r.sale[k], fmt: (v) => (v ? fmt(v) : '') });
      return U.dataTable({
        rows, state: table, pageSize: 50, csv: 'san-pham', selected, rowId: (r) => r.id, canSelect: (r) => !r.unlisted, onSelect: drawActions, toolbar: actions,
        sort: { k: 'net', dir: 'desc' },
        search: (r) => [r.sku, r.name, r.barcode, ...r.variants.map((v) => v.sku)].join(' '), searchPh: 'Tìm mã hoặc tên…',
        onRow: openRow,
        cols: [
          { k: 'sku', label: 'Mã SKU', filter: 'text' },
          { k: 'name', label: 'Tên sản phẩm', filter: 'text', cls: 'wrap' },
          num('q', 'SL bán', U.int),
          num('net', 'Doanh thu', U.vnd),
          { k: 'state', label: 'Trạng thái', filter: STATE, get: stateOf, fmt: (v) => (v === 'new' ? h('span', { class: 'pill' }, stateName(v)) : stateName(v)), csv: (r) => stateName(stateOf(r)) },
          { k: 'group', label: 'Nhóm hàng hóa', filter: 'text' },
          { k: 'cost', label: 'Giá mua TB', num: true, sum: false, filter: 'max', get: (r) => price(r, 'cost'), fmt: U.vnd },
          { k: 'price', label: 'Giá bán TB', num: true, sum: false, filter: 'max', get: (r) => price(r, 'price'), fmt: U.vnd },
          { k: 'nv', label: 'Biến thể', num: true, sum: false, get: (r) => r.variants.length, fmt: (v) => v || '' },
          num('orders', 'Số đơn', U.int),
          num('gross', 'Tiền hàng', U.vnd),
          num('disc', 'Giảm giá', U.vnd),
          { k: 'barcode', label: 'Mã vạch', filter: 'text' },
          { k: 'unit', label: 'Đơn vị tính', filter: 'text' },
          { k: 'brand', label: 'Thương hiệu', filter: 'text' },
          { k: 'show', label: 'Hiển thị trên MH', filter: [['1', 'Có'], ['0', 'Không']], get: (r) => (r.show ? '1' : '0'), fmt: (v) => (v === '1' ? 'Có' : 'Không'), csv: (r) => (r.show ? 'Có' : 'Không') },
          { k: 'type', label: 'Loại hàng hóa', filter: M.TYPES.map((t) => [t, t]) },
        ],
      }).el;
    }

    function draw() {
      const { stats, unlisted } = M.salesRows(doc.items, lines);
      const rows = [
        ...Object.values(doc.items).map((p) => Object.assign({}, p, { sale: stats.get(p.id) || NONE })),
        ...unlisted.map((u) => Object.assign({}, u.draft, { id: u.key, unlisted: true, draft: u.draft, sale: u.sale })),
      ];
      [...selected].forEach((id) => { if (!doc.items[id]) selected.delete(id); });
      drawActions();
      el.replaceChildren(...[
        problem ? V.banner('err', 'Không đọc được danh sách trên Drive: ' + problem + '. Đang hiện bản lưu trên máy này.') : null,
        undo ? V.doneBanner([undo.message], h('button', { class: 'btn', style: { marginTop: '8px' }, onclick: async () => { const u = undo; if (await commit(u.changes)) U.toast('Đã hoàn tác.'); } }, 'Hoàn tác')) : null,
        V.card('Sản phẩm', 'Số bán theo kỳ và bộ lọc đang chọn. Dòng "Chưa có trong danh sách" là mã đã bán nhưng chưa khai báo, bấm vào để thêm.',
          rows.length ? list(rows) : h('div', null, actions, h('div', { class: 'mute', style: { marginTop: '12px' } }, loading ? 'Đang tải danh sách hàng hóa…' : 'Chưa có hàng hóa nào. Bấm "Thêm mới" để tạo.')))].filter(Boolean));
    }

    /* máy khác vừa đổi: lấy bản mới, không hiện màn chờ */
    async function follow() {
      if (busy) return;
      doc = await store().pull();
      if (doc.updatedAt !== doneBy) undo = null; // hoàn tác cũ sẽ đè lên thay đổi của máy khác
      problem = null; draw();
    }
    SD.live.watch('products', host, follow);

    store().cached().then((c) => { doc = c; draw(); reload(); });
    return { el, setSales(next) { lines = next; draw(); } };
  };
})();
