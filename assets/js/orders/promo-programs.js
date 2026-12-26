/* Tab "Chương trình" của trang Khuyến mãi: danh mục chương trình, kèm số đơn và doanh thu (báo cáo theo chương trình). */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const S = NS.sales;
  const table = {};
  const selected = new Set();

  /* sales: các kỳ theo ô Kỳ ở đầu trang. open(tiêu đề, khóa đơn). redraw(): vẽ lại trang sau khi nạp */
  S.programList = ({ lines, edits, sales, write, open, may, redraw }) => {
    const U = SD.u;
    const h = U.h;
    const canEdit = may.add || may.edit;
    const rows = S.programReport(lines, edits(), sales, true);
    const known = new Set(rows.map((r) => r.id));
    [...selected].forEach((id) => { if (!known.has(id)) selected.delete(id); });
    const picked = () => rows.filter((r) => selected.has(r.id));
    const see = (r) => open(`Đơn · ${r.name}`, r.keys);
    function view(r) {
      if (canEdit) return S.editPromo({ promo: S.promos(edits()).find((p) => p.id === r.id), edits, write, orders: r.keys.length ? () => see(r) : null });
      return r.keys.length ? see(r) : U.toast('Chương trình này chưa có đơn nào.');
    }
    async function remove() {
      const list = picked();
      if (!list.length) return;
      const what = list.length === 1 ? `chương trình "${list[0].name}"` : `${list.length} chương trình`;
      if (!confirm(`Xóa ${what}? Kỳ sale và đơn đang chọn bỏ chương trình này, trên mọi máy. Ngay sau đó có thể Hoàn tác.`)) return;
      selected.clear();
      await write({ edits: Object.assign({}, ...list.map((r) => S.removePromo(r.id).edits)) }, `Đã xóa ${what}`);
    }
    let grid = null;
    const bar = U.toolbar({
      readOnly: !canEdit,
      add: () => S.editPromo({ edits, write }),
      edit: () => { const r = picked()[0]; if (r) view(r); },
      remove,
      reload: async () => { await SD.daily.sync(); redraw(); },
      export: may.export ? () => (grid ? grid.exportCsv() : U.toast('Chưa có dữ liệu để xuất.')) : null,
      columns: (at) => grid && grid.columns(at),
    });
    const num = (k, label, fmt, more) => Object.assign({ k, label, num: true, filter: 'num', get: (r) => r[k], fmt: (v) => (v === null || v === undefined || v === '' ? '–' : fmt(v)) }, more);
    const text = (k, label, get) => ({ k, label, filter: 'text', get, cls: 'wrap' });
    if (rows.length) {
      grid = U.dataTable({
        rows, state: table, sheet: true, pageSize: 50, csv: 'chuong-trinh', selected, rowId: (r) => r.id, onSelect: () => bar.set(selected.size),
        onRow: view, openKey: 'name',
        cols: [
          text('name', 'Chương trình', (r) => r.name),
          text('kind', 'Loại', (r) => NS.discount.KINDS[r.kind] || ''),
          text('value', 'Mức', (r) => r.value),
          text('note', 'Điều kiện', (r) => r.note),
          text('sales', 'Kỳ sale', (r) => r.sales.join(', ')),
          num('orders', 'Số đơn', U.int, { sum: false }), num('q', 'Sản phẩm', U.int, { sum: false }), num('net', 'Doanh thu', U.vnd, { sum: false }),
          num('aov', 'TB mỗi đơn', U.vnd, { sum: false }), num('off', '% Giảm giá', (v) => U.pct0(v), { sum: false, filter: undefined }),
        ],
      });
    }
    bar.set(selected.size);
    return h('div', { class: 'card' }, bar.el,
      grid ? grid.el : h('div', { class: 'mute' }, 'Chưa có chương trình nào. Bấm "Thêm mới" để tạo.'),
      grid ? h('div', { class: 'hint' }, 'Số đơn, doanh thu tính trên đơn đã chọn chương trình, theo ô Kỳ ở đầu trang. Đơn nhiều chương trình thì tính ở mỗi chương trình.') : null);
  };
})();
