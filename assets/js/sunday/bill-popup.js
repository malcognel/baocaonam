/* Danh sách hóa đơn SUNDAY đứng sau một số doanh thu (một ngày, vài kênh, có thể một mã); bấm một dòng để xem phiếu. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = (SD.bills = SD.bills || {});

  const gross = (b) => b.rev + b.tax; // khách trả, gồm VAT

  /* phiếu một hóa đơn. S: để lấy tên hàng, đơn vị tính */
  function bill(S, day, b) {
    const U = SD.u;
    const money = (v) => U.vnd(Math.round(v));
    const sku = (code) => S.sales.products[code] || [code, '', ''];
    const cols = [['STT'], ['Mã SKU'], ['Tên hàng hóa'], ['ĐVT'], ['Số lượng', 1], ['Đơn giá', 1], ['Tiền hàng', 1], ['Tiền KM', 1], ['Thành tiền', 1]];
    const amount = b.rev + b.km;
    let box = null;
    const body = SD.vc.bill({
      sub: SD.parse.CHANNELS[b.ch].name,
      info: [['Số', b.no], ['Ngày', `${U.dateVN(day)} ${b.time}`], ['Thu ngân', b.by], ['Cửa hàng', SD.parse.CHANNELS[b.ch].name]],
      cols,
      rows: b.lines.map(([code, q, price, km, rev], i) => [i + 1, code.startsWith('FEE:') ? '' : code, sku(code)[0], sku(code)[2], U.int(q), money(price), money(rev + km), money(km), money(rev)]),
      foot: ['', '', '', '', U.int(b.q), '', money(amount), money(b.km), money(b.rev)],
      sums: [[['Tổng thanh toán', money(gross(b)), true], ['Tiền hàng', money(amount)], ['Khuyến mại', money(b.km)]], [['Doanh thu chưa VAT', money(b.rev), true], ['Thuế VAT', money(b.tax)]]],
      actions: [U.btn('close', 'Đóng', () => box.close())],
    });
    box = U.modal('Chi tiết hóa đơn', body, { width: '1100px' });
  }

  /* bảng danh sách. codes: chỉ hóa đơn có mã đó, thêm hai cột phần của mã */
  function table(S, day, list, codes) {
    const U = SD.u;
    const h = U.h;
    const num = (k, label, get, fmt) => ({ k, label, num: true, get, fmt: fmt || ((v) => U.vnd(Math.round(v))) });
    const sum = (rs, get) => U.vnd(Math.round(rs.reduce((a, b) => a + get(b), 0)));
    const mine = codes ? [num('hq', 'SL mã này', (b) => b.hitQ, U.int), num('hit', 'Doanh thu mã này', (b) => b.hit)] : [];
    return U.dataTable({
      rows: list, sort: { k: 'time', dir: 'desc' }, pageSize: 20, csv: 'hoa-don-' + day, onRow: (b) => bill(S, day, b),
      search: (b) => [b.no, b.by, ...b.lines.map((l) => l[0] + ' ' + (S.sales.products[l[0]] || [''])[0])].join(' '), searchPh: 'Tìm số hóa đơn, mã, tên…',
      cols: [
        { k: 'time', label: 'Giờ', get: (b) => b.time },
        { k: 'no', label: 'Hóa đơn', get: (b) => b.no, fmt: (v) => h('span', { class: 'link' }, v) },
        { k: 'ch', label: 'Cửa hàng', get: (b) => SD.parse.CHANNELS[b.ch].name },
        { k: 'by', label: 'Thu ngân', get: (b) => b.by },
        ...mine,
        num('q', 'SL', (b) => b.q, U.int),
        num('km', 'Khuyến mãi', (b) => b.km),
        num('rev', 'Doanh thu chưa VAT', (b) => b.rev),
        num('g', 'Gồm VAT', gross),
      ],
      footer: (rs) => ['Tổng', `${U.int(rs.length)} hóa đơn`, '', '', ...(codes ? [U.int(rs.reduce((a, b) => a + b.hitQ, 0)), sum(rs, (b) => b.hit)] : []), U.int(rs.reduce((a, b) => a + b.q, 0)), sum(rs, (b) => b.km), sum(rs, (b) => b.rev), sum(rs, gross)],
    });
  }

  /* day 'YYYY-MM-DD'; chans: Set chỉ số cửa hàng; codes: Set mã hoặc null là mọi hóa đơn */
  NS.open = async ({ S, day, chans, codes, title }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const box = h('div', null, V.banner('info', 'Đang mở hóa đơn…'));
    U.modal(title + ' · ' + U.dateVN(day), box, { width: '1100px' });
    const m = day.slice(0, 7);
    const { doc, error, stale } = await NS.load(S, m);
    const list = NS.of(doc, day, chans, codes);
    const again = `Vào Dữ liệu & Import, thả lại file chi tiết doanh thu theo hóa đơn của ${U.monthVN(m)}.`;
    box.replaceChildren(...[
      error ? V.banner('warn', 'Chưa tải được hóa đơn từ Drive: ' + error) : null,
      stale ? V.banner('warn', 'Hóa đơn này của lần nhập khác, có thể lệch số đang xem. ' + again) : null,
      !doc ? V.banner('info', `${U.monthVN(m)} chưa có hóa đơn. ` + again) : list.length ? table(S, day, list, codes).el : V.banner('info', 'Không có hóa đơn nào.'),
    ].filter(Boolean));
  };
})();
