/* Trang Khách hàng: danh sách khách gom theo số điện thoại từ đơn hàng, cộng hồ sơ nhập tay (lưu trên Drive). */
(function () {
  'use strict';
  const SD = window.SD;
  const C = SD.customers;
  const store = () => SD.cloudStore.store('customers');
  const selected = new Set();
  const table = { f: {} }; // giữ từ khóa, bộ lọc cột, thứ tự, trang khi vẽ lại
  const detail = { open: false, values: {} }; // bộ lọc chi tiết
  let undo = null; // { message, changes, sent }

  /* địa chỉ trong hồ sơ của một số điện thoại, cho phiếu đơn hàng; lần đầu mỗi phiên thì đọc Drive */
  C.savedAddresses = async (tel) => {
    const key = C.keyOf(tel);
    if (!key) return [];
    if (!SD.cloudStore.seen.customers) await store().pull().catch(() => {});
    return ((await store().cached()).items[C.PROFILE + key] || {}).addresses || [];
  };

  (SD.views = SD.views || {})['d-customers'] = (S) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const may = SD.perms.customersOf(S.perms);
    const readOnly = !may.edit;
    let doc = SD.cloudStore.empty();
    let data = { list: [], hidden: 0, noPhone: 0 };
    let shown = [];
    let grid = null, problem = null;
    let loading = true;
    const root = h('div'), box = h('div');
    const top = h('div'), alerts = h('div'); // alerts: lời nhắc; top: hàng thẻ số

    /* ghi thay đổi lên Drive; message = câu báo kèm nút Hoàn tác.
       Lần lưu sau xếp hàng chờ lần trước, không bỏ im lặng */
    let queue = Promise.resolve();
    const commit = (changes, message, opt) => {
      const base = SD.cloudStore.inverse(doc, changes); // gốc chụp ngay lúc bấm lưu, không đợi đến lượt
      return (queue = queue.then(() => send(changes, message, Object.assign({ base }, opt))));
    };
    async function send(changes, message, opt) {
      const back = SD.cloudStore.inverse(doc, changes);
      try {
        doc = await store().save(changes, Object.assign({ base: back }, opt));
        undo = message ? { message, changes: back, sent: changes } : null;
        draw();
        return true;
      } catch (e) {
        U.toast('Chưa lưu được: ' + e.message, 7000);
        return false;
      }
    }
    async function reload() {
      loading = true; problem = null; draw();
      try { doc = await store().pull(); } catch (e) { problem = e.message; }
      loading = false; draw();
    }

    const save = (key, form, message, seen = doc, was = null) => {
      const { changes, base } = C.change(key, form, seen, was, new Date().toISOString());
      return commit(changes, message, { base });
    };
    const tagApi = {
      list: () => SD.orders.tags.list(doc.items),
      pick: (ids, onDone, refresh) => SD.orders.tags.popup({
        row: { id: '', key: '' }, noun: 'khách', title: 'Tag khách hàng', edits: () => doc.items, draft: { ids, onDone },
        write: async (changes, message) => { const ok = await commit(changes.edits, message); if (ok) refresh(); return ok; },
      }),
    };
    const sources = () => [...new Set([...SD.daily.CHANNELS, 'Tại cửa hàng', ...data.list.map((c) => c.source)].filter(Boolean))];
    const labels = () => [...new Set(data.list.flatMap((c) => ((c.profile || {}).fields || []).map((f) => f.label)))];

    /* draft: nội dung đã gõ, mở lại khi lưu lỗi */
    function openForm(customer, draft, seen = doc) {
      C.form({
        customer, draft, sources: sources(), labels: labels(), tags: tagApi, taken: new Set(data.list.map((c) => c.key)),
        onSave: async (key, form) => {
          if (!(await save(key, form, `${customer ? 'Đã sửa' : 'Đã thêm'} khách ${form.name.trim() || form.phone}`, seen))) openForm(customer, form, seen);
        },
      });
    }
    const view = (c) => C.detail(c, {
      canExport: may.export,
      onEdit: readOnly ? null : () => openForm(c),
      onRemove: may.remove && c.profile ? (close) => removeProfiles([c], close) : null,
    });

    async function removeProfiles(list, beforeWrite) {
      const have = list.filter((c) => c.profile);
      if (!have.length) return U.toast('Khách này chỉ có trên đơn hàng, chưa có hồ sơ để xóa.');
      const what = have.length === 1 ? `hồ sơ khách ${have[0].name || have[0].phone}` : `${have.length} hồ sơ khách`;
      if (!confirm(`Xóa ${what}? Đơn hàng giữ nguyên. Ngay sau đó có thể Hoàn tác.`)) return undefined;
      if (beforeWrite) beforeWrite();
      if (await commit(SD.cloudStore.removal(have.map((c) => c.id), () => ({}), new Date().toISOString()), `Đã xóa ${what}`)) { selected.clear(); draw(); }
      return undefined;
    }

    /* đọc lại Drive trước khi ghi, để không đè hồ sơ máy khác vừa sửa */
    async function importPlan(parsed, choices, revive) {
      doc = await store().pull();
      draw();
      return C.importPlan(parsed, doc.items, data.list, new Date().toISOString(), choices, revive ? {} : doc.gone);
    }

    const picked = () => data.list.filter((c) => selected.has(c.key));
    const bar = U.toolbar({
      readOnly,
      add: () => openForm(null),
      edit: () => picked().length === 1 && (readOnly ? view(picked()[0]) : openForm(picked()[0])),
      remove: may.remove ? () => removeProfiles(picked()) : null,
      reload,
      // chỉ vai xóa được hồ sơ mới nhập: Hoàn tác một lần nhập là xóa hồ sơ vừa tạo
      import: may.edit && may.remove ? () => C.importDialog({ plan: importPlan, commit }) : null,
      export: may.export ? () => (grid ? grid.exportCsv() : U.toast('Chưa có dữ liệu để xuất.')) : null,
      columns: (at) => grid && grid.columns(at),
    });
    const onSelect = () => bar.set(picked().length);
    const panel = U.filterPanel({ fields: C.filterFields(), state: detail, onChange: () => drawList() });

    function drawList() {
      shown = panel.apply(data.list);
      const visible = new Set(shown.map((c) => c.key));
      [...selected].forEach((k) => { if (!visible.has(k)) selected.delete(k); }); // không xóa nhầm khách đang bị lọc ẩn
      onSelect();
      grid = null;
      const seen = doc;
      if (!data.list.length) return box.replaceChildren(h('div', { class: 'mute' }, loading ? 'Đang mở dữ liệu…' : 'Chưa có khách nào. Khách tự hiện khi đơn hàng có số điện thoại.'));
      const inline = (label, type, value, patch, options) => (readOnly ? null : {
        type, label, value, options,
        save: (c, v) => {
          const p = c.profile || {};
          const was = Object.assign({ phone: c.phone, addresses: [], fields: [], tags: [] }, p);
          const form = Object.assign({}, was, patch(v));
          const error = C.validate(form);
          if (error) return U.toast(error);
          return save(c.key, form, `Đã sửa ${label.toLowerCase()} của khách ${c.name || c.phone}`, seen, was);
        },
      });
      const num = (k, label, fmt, sum) => ({ k, label, sum, num: true, filter: 'num', get: (c) => (c[k] === null ? '' : Math.round(c[k])), fmt: (v) => (v === '' ? '—' : (fmt || U.int)(v)) });
      grid = U.dataTable({
        id: 'khach-hang', rows: shown, state: table, sheet: true, pageSize: 50, csv: may.export ? 'khach-hang' : null,
        selected, rowId: (c) => c.key, onSelect, onRow: view, openKey: 'name', sort: { k: 'ltv', dir: 'desc' },
        cols: [
          { k: 'name', label: 'Tên khách', filter: 'text', get: (c) => c.name || c.phone },
          { k: 'phone', label: 'SĐT', filter: 'text', get: (c) => c.phone },
          num('ltv', 'Tổng chi tiêu', U.vnd),
          num('orders', 'Đơn thành công'),
          { k: 'lastAt', label: 'Lần mua cuối', filter: 'date', get: (c) => c.lastAt, fmt: (v) => (v ? U.dateVN(v) : '—') },
          { k: 'status', label: 'Trạng thái', filter: Object.entries(C.STATUS), get: (c) => c.status, fmt: (v) => C.STATUS[v] },
          { k: 'tags', label: 'Tag', filter: 'text', get: (c) => c.tags.map((t) => t.name).join(', '), fmt: (v, c) => SD.orders.tags.cell(c.tags, null) },
          num('pending', 'Đang xử lý'),
          num('cancelled', 'Hủy, hoàn'),
          num('aov', 'Trung bình mỗi đơn', U.vnd, false), // cộng các số trung bình thì vô nghĩa
          num('recency', 'Số ngày chưa mua'),
          num('freq', 'Đơn trong 12 tháng'),
          ...C.trendCols(SD.periods.today()),
          { k: 'source', label: 'Nguồn', filter: 'text', get: (c) => c.source, edit: inline('Nguồn', 'select', (c) => c.source, (v) => ({ source: v }), () => sources().map((x) => [x, x])) },
          { k: 'email', label: 'Email', filter: 'text', get: (c) => c.email, edit: inline('Email', 'text', (c) => c.email, (v) => ({ email: v })) },
        ],
      });
      return box.replaceChildren(grid.el);
    }

    function draw() {
      const s = SD.daily.cached();
      const orders = s ? SD.daily.orderRows(SD.dailyEdits.apply(s.orders, s.edits)) : [];
      data = C.build(orders, doc.items, SD.periods.today());
      const note = SD.daily.syncNote();
      alerts.replaceChildren(...[
        note,
        problem ? V.banner('err', `Chưa đọc được hồ sơ khách: ${problem}. Số liệu từ đơn hàng vẫn đúng; chưa lưu được hồ sơ.`) : null,
        undo ? V.undoBanner([undo.message], () => { const u = undo; undo = null; commit(u.changes, '', { base: u.sent }); }) : null,
      ].filter(Boolean));
      top.replaceChildren(C.kpis(data, orders, doc.items, SD.periods.today()));
      drawList();
    }

    const lay = V.page(root);
    lay.filter(h('div', { class: 'card' }, bar.el, panel.el));
    lay.alert(alerts);
    lay.kpi(top);
    lay.table(h('div', { class: 'card' }, box));
    draw();
    store().cached().then((d) => { if (loading && d.updatedAt) doc = d; }).then(() => SD.daily.load()).then(() => {
      SD.daily.watch(root, () => root.isConnected && draw()); // đồng bộ đơn hàng
      SD.live.watch('customers', root, () => reload());
      reload();
    });
    return root;
  };

  C.filterFields = () => [
    { k: 'find', label: 'Tìm theo tên, SĐT', type: 'text', quick: true, get: (c) => [c.name, c.phone, ...c.names] },
    { k: 'tags', label: 'Tag', type: 'multi', get: (c) => c.tags.map((t) => t.name) },
    { k: 'status', label: 'Trạng thái', type: 'multi', get: (c) => C.STATUS[c.status] },
    { k: 'tier', label: 'Hạng (giai đoạn 2)', type: 'multi', get: () => 'Chưa phân hạng' },
    { k: 'ltv', label: 'Tổng chi tiêu (đ)', type: 'range', get: (c) => Math.round(c.ltv) },
    { k: 'orders', label: 'Đơn thành công', type: 'range', get: (c) => c.orders },
  ];
})();
