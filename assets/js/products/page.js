/* Danh sách hàng hóa kèm số bán (trang Doanh số Online · Sản phẩm).
   Danh sách dùng chung mọi cửa hàng; thêm, sửa, nhân bản, xóa, hoàn tác; lưu trên Drive. */
(function () {
  'use strict';
  const M = SD.products;
  const store = () => SD.cloudStore.store('products');
  const selected = new Set();
  /* giữ từ khóa, bộ lọc cột, thứ tự, trang khi vẽ lại. Mặc định ẩn hàng ngừng kinh doanh như mshopkeeper */
  const table = { f: { state: 'on|new' } };
  let undo = null; // { message, changes, sent }: hoàn tác lấy bản vừa ghi (sent) làm gốc để giữ ô máy khác đã sửa
  const detail = { open: false, values: {} }; // bộ lọc chi tiết
  let doneBy = null; // mốc Drive ngay sau thay đổi của máy này

  const NONE = { orders: 0, q: 0, gross: 0, disc: 0, net: 0 };

  /* host: khung trang (rời trang thì thôi theo dõi). Trả { el, setSales(dòng đơn đã lọc, kỳ trước { lines, cur: phần của kỳ đang xem đem so, vs } hoặc null) } */
  SD.products.section = ({ host, may }) => {
    const readOnly = !may.edit;
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    let rows = []; // toàn bộ hàng hóa kèm số bán
    let shown = []; // sau bộ lọc chi tiết
    let doc = SD.cloudStore.empty();
    let lines = [], prev = null;
    let problem = null;
    let loading = true;
    let busy = false;

    async function reload() {
      loading = true; problem = null; draw();
      try { doc = await store().pull(); } catch (e) { problem = e.message; }
      loading = false; draw();
    }

    /* ghi thay đổi lên Drive; message = câu báo kèm nút Hoàn tác.
       Lần lưu sau xếp hàng chờ lần trước, không bỏ im lặng */
    let queue = Promise.resolve();
    const commit = (changes, message, opt) => {
      const base = SD.cloudStore.inverse(doc, changes); // gốc chụp ngay lúc bấm lưu, không đợi đến lượt: lần lưu trước không bị trả về cũ
      return (queue = queue.then(() => send(changes, message, Object.assign({ base }, opt))));
    };
    async function send(changes, message, opt) {
      busy = true;
      const back = SD.cloudStore.inverse(doc, changes);
      try {
        doc = await store().save(changes, Object.assign({ base: back }, opt));
        undo = message ? { message, changes: back, sent: changes } : null;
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

    function openForm(product, title, seen = doc) { // seen: danh sách lúc mở popup, để không đè ô máy khác vừa sửa
      M.form({
        title, product, items: doc.items, readOnly, hideCost: !may.cost,
        onRemove: !readOnly && doc.items[product.id] ? (close) => removeItems([doc.items[product.id]], close) : null,
        onSave: async (p, mode) => {
          const existed = !!doc.items[p.id];
          const record = Object.assign({}, p, { updatedAt: new Date().toISOString() });
          const changes = { [p.id]: record };
          const ok = await commit(changes, `${existed ? 'Đã sửa' : 'Đã thêm'} hàng hóa ${p.sku}`, { base: SD.cloudStore.inverse(seen, changes) });
          if (!ok) return openForm(p, title, seen); // lỗi mạng: mở lại form, không mất nội dung đã gõ
          if (mode === 'new') openForm(M.blank(), 'Thêm hàng hóa');
          if (mode === 'copy') openForm(M.duplicate(record, doc.items), 'Nhân bản hàng hóa');
          return undefined;
        },
      });
    }
    const editTitle = readOnly ? 'Hàng hóa' : 'Sửa hàng hóa';
    const openRow = (r) => (r.unlisted ? openForm(r.draft, readOnly ? editTitle : 'Thêm vào danh sách') : openForm(doc.items[r.id], editTitle));

    const picked = () => [...selected].map((id) => doc.items[id]).filter(Boolean);
    let grid = null; // bảng đang hiện, dùng cho Xuất khẩu

    const one = () => (picked().length === 1 ? picked()[0] : null);
    const bar = U.toolbar({
      readOnly,
      add: () => openForm(M.blank(), 'Thêm hàng hóa'),
      copy: () => one() && openForm(M.duplicate(one(), doc.items), 'Nhân bản hàng hóa'),
      edit: () => one() && openForm(one(), editTitle),
      remove,
      reload,
      import: () => M.importDialog({ items: () => doc.items, gone: () => doc.gone || {}, commit }),
      export: may.export ? () => (grid ? grid.exportCsv() : U.toast('Chưa có dữ liệu để xuất.')) : null,
      columns: (at) => grid && grid.columns(at),
    });
    const onSelect = () => bar.set(picked().length);

    async function removeItems(list, beforeWrite) {
      if (!list.length) return undefined;
      const what = list.length === 1 ? `hàng hóa ${list[0].sku}` : `${list.length} hàng hóa`;
      if (!confirm(`Xóa ${what}? Ngay sau đó có thể Hoàn tác.`)) return undefined;
      if (beforeWrite) beforeWrite();
      const byId = new Map(list.map((p) => [p.id, p]));
      const ok = await commit(SD.cloudStore.removal([...byId.keys()], (id) => ({ skus: M.skusOf(byId.get(id)), sku: '', name: '', variants: [] }), new Date().toISOString()), `Đã xóa ${what}`);
      if (ok) { list.forEach((p) => selected.delete(p.id)); draw(); notice.scrollIntoView({ block: 'center' }); } // cho thấy nút Hoàn tác
      return undefined;
    }
    function remove() { return removeItems(picked()); }

    const price = (p, key) => {
      const list = p.variants.length ? p.variants.map((v) => v[key]) : [p[key]];
      return list.reduce((a, b) => a + b, 0) / list.length;
    };

    /* thứ tự cột theo danh sách hàng hóa của mshopkeeper, số bán xếp sau */
    function list() {
      const word = (k, label) => ({ k, label, filter: 'text' });
      const money = (k, label) => ({ k, label, num: true, sum: false, filter: 'num', get: (r) => price(r, k), fmt: U.vnd });
      const sold = (k, label, fmt) => ({ k, label, num: true, filter: 'num', get: (r) => r.sale[k], fmt: (v) => (v ? fmt(v) : '') });
      const yes = (r) => (r.unlisted ? '' : r.show ? 'Có' : 'Không');
      const cells = readOnly ? {} : M.cells({ cost: may.cost, items: () => doc.items, commit });
      grid = U.dataTable({
        rows: shown, state: table, sheet: true, pageSize: 50, csv: 'san-pham', selected, rowId: (r) => r.id, canSelect: (r) => !r.unlisted, onSelect,
        sort: { k: 'name', dir: 'asc' }, onRow: openRow, openKey: 'name',
        cols: [
          word('sku', 'Mã SKU'),
          word('barcode', 'Mã vạch'),
          { k: 'name', label: 'Tên hàng hóa', filter: 'text', cls: 'wrap', fmt: (v) => h('span', { class: 'link' }, v), csv: (r) => r.name },
          word('group', 'Nhóm hàng hóa'),
          word('unit', 'Đơn vị tính'),
          word('brand', 'Thương hiệu'),
          ...(may.cost ? [money('cost', 'Giá mua TB')] : []),
          money('price', 'Giá bán TB'),
          { k: 'show', label: 'Hiển thị trên MH bán hàng', filter: [['Có', 'Có'], ['Không', 'Không']], get: yes },
          { k: 'type', label: 'Loại hàng hóa', filter: M.TYPES.map((t) => [t, t]), get: (r) => (r.unlisted ? '' : r.type) },
          { k: 'state', label: 'Trạng thái', filter: [['on|new', 'Chưa ngừng bán'], ...M.STATES], get: M.stateOf, fmt: (v) => (v === 'new' ? h('span', { class: 'pill' }, M.stateName(v)) : M.stateName(v)), csv: (r) => M.stateName(M.stateOf(r)) },
          sold('q', 'SL bán', U.int),
          sold('net', `Doanh thu (${SD.vat.word()})`, U.vnd),
          ...(prev ? [SD.compare.deltaCol('chg', 'Δ DT', (r) => (r && r.sale ? SD.compare.change(r.now || 0, r.was || 0) : undefined), { title: 'Doanh thu so ' + prev.vs })] : []),
          sold('orders', 'Số đơn', U.int),
          sold('gross', 'Tiền hàng', U.vnd),
          sold('disc', 'Giảm giá', U.vnd),
        ].map((c) => Object.assign(c, { edit: cells[c.k] })),
      });
      return grid.el;
    }

    /* khung dựng một lần: vẽ lại chỉ thay bảng, ô đang gõ trong bộ lọc không mất */
    const panel = U.filterPanel({ fields: M.filterFields({ cost: may.cost }), state: detail, onChange: () => drawList() });
    const notice = h('div');
    const box = h('div');
    const el = h('div', null, notice, h('div', { class: 'card' }, bar.el, panel.el, box,
      h('div', { class: 'mute', style: { marginTop: '8px' } }, `Số bán tính theo kỳ và bộ lọc ở trên. ${SD.daily.vatNote()} ` + 'Dòng "Chưa có trong danh sách" là mã đã bán nhưng chưa khai báo, bấm vào để ' + (readOnly ? 'xem.' : 'thêm.'))));

    function drawList() {
      shown = panel.apply(rows);
      const visible = new Set(shown.map((r) => r.id));
      [...selected].forEach((id) => { if (!visible.has(id) || !doc.items[id]) selected.delete(id); }); // không xóa nhầm hàng đang bị lọc ẩn
      onSelect();
      grid = null;
      const none = loading ? 'Đang tải danh sách hàng hóa…' : rows.length ? 'Không có hàng hóa nào khớp bộ lọc.' : readOnly ? 'Chưa có hàng hóa nào.' : 'Chưa có hàng hóa nào. Bấm "Thêm mới" để tạo, hoặc "Nhập khẩu" từ file Excel.';
      box.replaceChildren(shown.length ? list() : h('div', { class: 'mute' }, none));
    }
    function draw() {
      const { stats, unlisted } = M.salesRows(doc.items, lines);
      const netById = (ls) => { const r = M.salesRows(doc.items, ls); return new Map([...[...r.stats].map(([id, sale]) => [id, sale.net]), ...r.unlisted.map((u) => [u.key, u.sale.net])]); };
      const was = netById(prev ? prev.lines : []), now = netById(prev ? prev.cur : []);
      rows = [
        ...Object.values(doc.items).map((p) => Object.assign({}, p, { sale: stats.get(p.id) || NONE, was: was.get(p.id), now: now.get(p.id) })),
        ...unlisted.map((u) => Object.assign({}, u.draft, { id: u.key, unlisted: true, draft: u.draft, sale: u.sale, was: was.get(u.key), now: now.get(u.key) })),
      ];
      notice.replaceChildren(...[
        problem ? V.banner('err', 'Không đọc được danh sách trên Drive: ' + problem + '. Đang hiện bản lưu trên máy này.') : null,
        undo ? V.undoBanner([undo.message], async () => { const u = undo; if (await commit(u.changes, undefined, { base: u.sent })) U.toast('Đã hoàn tác.'); }) : null,
      ].filter(Boolean));
      drawList();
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
    return { el, setSales(next, before) { lines = next; prev = before || null; draw(); } };
  };
})();
