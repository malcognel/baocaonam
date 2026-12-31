/* Nội dung popup chi tiết cho thẻ số moments (tab Theo kỳ và Theo ngày).
   ctx: j (dữ liệu CukCuk), dates (ngày của con số), base (ngày mốc hoặc null), baseName, partial, onDay(ngày) */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const D = SD.drill;
  const M = SD.drillModel;
  const NS = (SD.momDrill = {});

  /* r = số đang chọn xem, x = số còn lại (common/vat.js) */
  const HOW = { 'gồm VAT': 'gồm VAT, là tổng thanh toán trên CukCuk', 'chưa VAT': 'chưa VAT, là tiền hàng trừ giảm giá' };
  const metrics = () => ({
    r: { label: 'Doanh thu', fmt: U.vnd, how: 'Cộng doanh thu ' + HOW[SD.vat.word()] },
    x: { label: SD.vat.Alt(), fmt: U.vnd, how: 'Cộng doanh thu ' + HOW[SD.vat.alt()] },
    perDay: { label: 'DT/ngày', fmt: U.vnd, how: 'Doanh thu ' + HOW[SD.vat.word()] + ', chia số ngày có dữ liệu' },
    n: { label: 'Hóa đơn', fmt: U.int, how: 'Đếm hóa đơn' },
    bill: { label: 'TB/hóa đơn', fmt: U.vnd, how: 'Doanh thu ' + HOW[SD.vat.word()] + ', chia số hóa đơn', ratio: true },
    q: { label: 'Số món', fmt: U.int, how: 'Cộng số lượng món (chỉ ngày có chi tiết món)' },
    disc: { label: 'Giảm giá', fmt: U.vnd, how: 'Cộng giảm giá, khuyến mại trên hóa đơn', invert: true },
    items: { label: 'Mặt hàng', fmt: U.int, how: 'Đếm mã món có bán (chỉ ngày có chi tiết món)', ratio: true },
  });

  NS.build = (ctx, key) => {
    const { j, dates, base } = ctx, m = metrics()[key];
    const of = (list, id) => M.momValue(M.momSum(j.days, list, id), key);
    const cur = M.momSum(j.days, dates);
    const total = M.momValue(cur, key);
    /* bảng so chỉ lấy các ngày đã cắt cùng số ngày (ctx.cmpDates), các mục khác vẫn là cả kỳ */
    const at = ctx.cmpDates || dates, atDays = M.momSum(j.days, at).days;
    /* DT/ngày của chi nhánh chia chung số ngày để cộng lại đúng tổng */
    const branch = (list, id, days) => (key === 'perDay' ? (days ? M.momSum(j.days, list, id).r / days : 0) : of(list, id));
    const parts = M.momBranches(j.days).map((id, i) => ({ name: 'Chi nhánh ' + (i + 1), v: branch(at, id, atDays), base: base ? branch(base, id, base.length) : null }));
    const sections = [D.split('Theo chi nhánh', M.split(ctx.cmpDates ? of(at) : total, parts, { partial: ctx.partial, additive: !m.ratio }),
      { name: 'Chi nhánh', label: m.label, fmt: m.fmt, baseName: ctx.baseName, curName: ctx.curName, hint: ctx.note, invert: m.invert })];

    if (dates.length > 1) {
      const dayKey = key === 'perDay' ? 'r' : key;
      sections.push(D.list('Theo ngày', dates.slice().reverse().map((d) => ({
        name: U.dateS(d), value: m.fmt(M.momValue(M.momSum(j.days, [d]), dayKey)), open: ctx.onDay ? () => ctx.onDay(d) : null,
      })), { name: 'Ngày', label: m.label, hint: ctx.onDay ? 'Bấm một ngày để xem.' : '' }));
    }
    sections.push(D.hours(cur.hours, { hint: SD.vat.Word() + ', cộng các ngày có giờ bán.' }));
    const byQty = key === 'q';
    sections.push(D.list('Món bán nhiều nhất', M.top(cur.items, (x) => (byQty ? x.q : x.v)).map((x) => ({
      name: x.name, value: byQty ? U.int(x.q) : U.vnd(x.v), sub: byQty ? U.vnd(x.v) + ' đ' : U.int(x.q) + ' món',
    })), { name: 'Món', label: byQty ? 'Số món' : 'Doanh thu', hint: SD.vat.Word() + ', thành tiền trừ khuyến mại.' }));
    return { full: m.fmt(total), note: `${m.how}. Nguồn CukCuk (moments), ${dates.length > 1 ? U.dateVN(dates[0]) + ' → ' + U.dateVN(dates[dates.length - 1]) : U.dateVN(dates[0])}.`, sections };
  };

  /* dự báo cả tháng */
  NS.forecast = (perDay, days, dim) => ({
    note: 'Ước tính: doanh thu bình quân mỗi ngày đã bán × số ngày của tháng (' + SD.vat.word() + '). Không tính mùa vụ, thứ trong tuần.',
    sections: [D.list('Cách tính', [{ name: 'Bình quân/ngày', value: U.vnd(perDay), sub: days + ' ngày có dữ liệu' }, { name: 'Số ngày trong tháng', value: U.int(dim) }, { name: 'Dự báo', value: U.vnd(perDay * dim) }], { label: 'Số' })],
  });

  /* bình quân cùng thứ, lũy kế: danh sách ngày được cộng */
  NS.days = (j, dates, note, onDay) => ({
    note: note + ` Doanh thu ${SD.vat.word()}, nguồn CukCuk (moments).`,
    sections: [D.list('Các ngày được tính', dates.slice().reverse().map((d) => {
      const s = M.momSum(j.days, [d]);
      return { name: U.dateVN(d), value: U.vnd(s.r), sub: U.int(s.n) + ' hóa đơn', open: onDay ? () => onDay(d) : null };
    }), { name: 'Ngày' })],
  });
})();
