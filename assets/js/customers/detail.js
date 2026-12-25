/* Popup chi tiết khách (360°): bên trái là hồ sơ, bên phải là chỉ số và các tab. */
(function () {
  'use strict';
  const SD = window.SD;
  const C = SD.customers;
  const TABS = [['orders', 'Đơn hàng'], ['goods', 'Sản phẩm hay mua'], ['note', 'Ghi chú'], ['log', 'Nhật ký chăm sóc']];

  /* act: { canExport, onEdit, onRemove(đóng popup) }; thiếu hàm nào thì không có nút đó */
  C.detail = (c, act) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const p = c.profile || {};
    let tab = 'orders';
    let box = null;
    const row = (label, value) => [h('dt', null, label), h('dd', null, value || '—')];

    const info = h('div', { class: 'cinfo' },
      h('dl', null,
        row('Số điện thoại', c.phone), row('Email', c.email),
        row('Ngày sinh', p.birthday ? U.dateVN(p.birthday) : ''), row('Giới tính', p.gender),
        row('Nguồn', c.source), row('Tag', c.tags.length ? SD.orders.tags.cell(c.tags, null) : ''),
        (p.fields || []).map((f) => row(f.label, f.value)),
        c.names.length > 1 ? row('Tên trên đơn', c.names.join(', ')) : null),
      h('h4', null, 'Địa chỉ giao hàng'),
      c.addresses.length ? h('ul', null, c.addresses.map((a) => h('li', null, a))) : h('div', { class: 'mute' }, 'Chưa có địa chỉ.'));

    const money = (v) => (v === null ? '—' : U.vnd(Math.round(v)) + ' đ');
    const kpis = V.kpiGrid(null,
      V.kpi({ hero: true, title: 'Tổng chi tiêu', value: U.short(c.ltv), sub: money(c.ltv) }),
      V.kpi({ title: 'Đơn thành công', value: U.int(c.orders), sub: `${U.int(c.pending)} đang xử lý · ${U.int(c.cancelled)} hủy, hoàn` }),
      V.kpi({ title: 'Trung bình mỗi đơn', value: c.aov === null ? '—' : U.short(c.aov) }),
      V.kpi({ title: 'Lần mua cuối', value: c.recency === null ? '—' : c.recency === 0 ? 'Hôm nay' : `${c.recency} ngày trước`, sub: c.lastAt ? U.dateVN(c.lastAt) : C.STATUS[c.status] }),
      V.kpi({ title: 'Tần suất', value: U.int(c.freq), sub: 'đơn thành công trong 12 tháng' }));

    const panes = {
      orders: () => (c.history.length ? U.dataTable({
        id: 'kh-don', footer: false, rows: c.history, // lẫn đơn chưa giao, cộng lại sẽ lệch Tổng chi tiêu
        pageSize: 10, sort: { k: 'when', dir: 'desc' }, openKey: 'id', onRow: (r) => SD.orders.invoice(r, { canExport: act.canExport }),
        cols: [
          { k: 'when', label: 'Thời gian', get: (r) => r.t, fmt: (v, r) => `${U.dateVN(r.d)} ${r.time}` },
          { k: 'id', label: 'Hóa đơn', get: (r) => r.id },
          { k: 'st', label: 'Trạng thái', get: (r) => r.st },
          { k: 'goods', label: 'Sản phẩm', cls: 'wrap', get: (r) => r.lines.map((l) => `${l.name} × ${l.q}`).join('; ') },
          { k: 'net', label: 'Tổng thanh toán', num: true, get: (r) => Math.round(r.net), fmt: U.vnd },
        ],
      }).el : h('div', { class: 'mute' }, 'Khách chưa có đơn nào.')),
      goods: () => {
        const top = C.topGoods(c.history);
        return top.length ? U.dataTable({
          id: 'kh-hang', footer: false, rows: top, pageSize: 10,
          cols: [
            { k: 'sku', label: 'Mã SKU', get: (g) => g.sku },
            { k: 'name', label: 'Tên hàng hóa', cls: 'wrap', get: (g) => g.name },
            { k: 'times', label: 'Số lần mua', num: true, get: (g) => g.times, fmt: U.int },
            { k: 'q', label: 'Số lượng', num: true, get: (g) => g.q, fmt: U.int },
          ],
        }).el : h('div', { class: 'mute' }, 'Chưa có đơn thành công nào.');
      },
      note: () => h('div', { class: 'cnote-view' }, p.note || h('span', { class: 'mute' }, 'Chưa có ghi chú. Bấm Sửa để thêm.')),
      log: () => h('div', { class: 'mute' }, 'Nhật ký gọi điện, nhắn tin, khiếu nại sẽ làm ở giai đoạn 2.'),
    };
    const bar = h('div', { class: 'row' });
    const pane = h('div');
    const draw = () => {
      bar.replaceChildren(...TABS.map(([k, label]) => V.chip(label, { tag: 'button', on: tab === k, onClick: () => { tab = k; draw(); } })));
      pane.replaceChildren(panes[tab]());
    };
    draw();

    box = U.modal(c.name ? `Khách hàng · ${c.name}` : `Khách hàng · ${c.phone}`, h('div', null,
      h('div', { class: 'c360' }, info, h('div', { class: 'cmain' }, kpis, bar, pane)),
      h('div', { class: 'mfoot' },
        act.onEdit ? U.btn('edit', 'Sửa', () => { box.close(); act.onEdit(); }, 'pri') : null,
        act.onRemove ? U.btn('trash', 'Xóa hồ sơ', () => act.onRemove(() => box.close()), 'danger') : null,
        U.btn('close', 'Đóng', () => box.close()))), { width: '1100px' });
  };
})();
