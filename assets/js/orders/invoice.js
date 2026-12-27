/* Popup "Chi tiết hóa đơn" theo mẫu mshopkeeper. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = (SD.orders = SD.orders || {});

  /* row: một dòng từ SD.daily.orderRows; act: { onEdit, onCopy, onRemove, onRevert, canExport }; onTag(vẽ lại) mở popup gắn tag; thiếu hàm nào thì không có nút đó */
  NS.invoice = (row, act) => {
    const U = SD.u;
    const h = U.h;
    let box = null;
    const info = (label, value) => h('div', null, h('b', null, label + ': '), value || '—');
    const money = (v) => U.vnd(Math.round(v));
    const sum = (label, value, big) => [h('dt', { class: big ? 'big' : '' }, label), h('dd', { class: big ? 'big' : '' }, value)];

    const COLS = [['STT'], ['Mã SKU'], ['Tên hàng hóa'], ['ĐVT'], ['Số lượng', 1], ['Đơn giá', 1], ['Tiền hàng', 1], ['Tiền KM', 1], ['Thành tiền', 1]];
    const D = NS.discount;
    const tagBox = h('span');
    const drawTags = () => {
      const list = NS.tags.of(SD.daily.cached().edits, row.key);
      tagBox.replaceChildren(act.onTag || list.length ? NS.tags.cell(list, act.onTag ? () => act.onTag(drawTags) : null) : '—');
    };
    drawTags();
    /* đơn không ghi địa chỉ thì hiện địa chỉ trong hồ sơ khách, nói rõ nguồn; không ghi vào đơn */
    const see = act.pii !== false; // tài khoản không được xem người nhận thì ẩn tên, điện thoại, địa chỉ
    const address = h('span', null, (see && row.addr) || '—');
    if (see && !row.addr && SD.customers.savedAddresses) {
      SD.customers.savedAddresses(row.tel).then((list) => { if (list.length) address.textContent = `${list.join(' · ')} (theo hồ sơ khách)`; }).catch(() => {});
    }
    const kind = NS.customer.classifier(NS.customer.allRows())(row);
    const kindName = (k) => D.KINDS[k] || '';
    const off = (l) => [money(l.disc), D.lineKind(l) ? h('small', { class: 'dk' }, kindName(D.lineKind(l))) : null];
    const cells = (l, i) => [i + 1, l.sku, l.name, l.unitName || '', U.int(l.q), money(l.price), money(l.gross), off(l), money(l.total)];
    const lines = U.sheet.table(COLS,
      row.lines.map((l, i) => h('tr', null, cells(l, i).map((v, c) => h('td', { class: COLS[c][1] ? 'num' : c === 2 ? 'wrap' : '' }, v)))),
      h('tr', null, COLS.map((_, c) => h('td', { class: c === 4 ? 'num' : '' }, c === 4 ? U.int(row.q) : ''))));

    const exportCsv = () => confirm(`Tải đơn ${row.id} thành file CSV về máy này?`) && U.download(`hoa-don-${row.id}.csv`, U.toCsv([...COLS.map((c) => c[0]), 'Loại KM'], row.lines.map((l, i) => [i + 1, l.sku, l.name, l.unitName || '', l.q, l.price, l.gross, l.disc, l.total, kindName(D.lineKind(l))])), 'text/csv;charset=utf-8');
    const then = (fn) => () => { box.close(); fn(); };
    const action = U.btn;

    const body = h('div', { class: 'bill' },
      h('h3', { class: 'bt' }, 'HÓA ĐƠN THANH TOÁN'),
      h('div', { class: 'bsub' }, `(${row.type.replace(', thu hộ', ' - Thu hộ')})`),
      h('div', { class: 'binfo' },
        info('Số', row.id), info('Ngày', `${U.dateVN(row.d)} ${row.time}`),
        info('Thu ngân', row.by), info('Điện thoại', see ? row.tel : ''),
        info('Phân loại khách', !see ? '' : kind && row.ck ? kind + ' (chọn tay)' : kind), info('NV bán hàng', row.seller),
        info('Khách hàng', see ? row.cust : ''), info('Ngày giao hàng', row.ship ? U.dateVN(row.ship) : ''),
        info('Địa chỉ', address), info('Kênh bán hàng', row.ch),
        info('Ghi chú', row.note), info('Trạng thái', `${row.st} · ${row.src}`),
        info('Tag', tagBox), info('Kỳ sale', (NS.sales.of(SD.daily.cached().edits, row.key) || {}).label), info('Chương trình KM', NS.sales.promosOf(SD.daily.cached().edits, row.key).map(NS.sales.promoLabel).join(', '))),
      lines,
      h('div', { class: 'bsum' },
        h('dl', null,
          sum('Tổng thanh toán', money(row.net), true),
          sum('Tiền hàng', money(row.gross)),
          sum('Khuyến mại theo mặt hàng', money(row.disc)),
          row.voucher ? sum(`Giảm giá trên phiếu (${kindName(D.voucherKind(row))})`, money(row.voucher)) : null,
          row.other ? sum('Thu khác', money(row.other)) : null,
          row.shipOff ? sum('Giảm phí giao hàng cho khách', money(row.shipOff)) : null,
          row.fee ? sum('Phí giao hàng trả đối tác', money(row.fee)) : null),
        h('dl', null,
          row.paid ? sum('Khách trả', money(row.paid), true) : null,
          sum('Thu hộ', row.cod ? 'Có' : 'Không', true),
          row.partner ? sum('Đối tác giao hàng', row.partner) : null)),
      h('div', { class: 'mfoot' },
        act.onEdit ? action('edit', 'Sửa', then(act.onEdit), 'pri') : null,
        act.onCopy ? action('copy', 'Nhân bản', then(act.onCopy)) : null,
        act.onRemove ? action('trash', 'Xóa', () => act.onRemove(() => box.close()), 'danger') : null,
        act.onRevert ? action('refresh', 'Bỏ chỉnh sửa', () => { if (confirm(`Bỏ mọi chỉnh sửa của đơn ${row.id} và lấy lại số trong file?`)) then(act.onRevert)(); }) : null,
        act.canExport ? action('down', 'Xuất khẩu', exportCsv) : null,
        action('close', 'Đóng', () => box.close())));
    box = U.modal('Chi tiết hóa đơn', body, { width: '1100px' });
  };
})();
