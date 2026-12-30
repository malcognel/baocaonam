/* Nội dung popup chi tiết cho thẻ số Doanh số Online (tab Theo kỳ và Theo ngày).
   ctx: lines (dòng hàng của con số), cmpLines (phần của lines đem so, khi kỳ có ngày chưa đủ đơn), base (dòng hàng kỳ mốc hoặc null), div (số ngày mốc để lấy trung bình),
   baseName, partial, note (kỳ, bộ lọc), hours, open(tiêu đề, Set khóa đơn) mở danh sách đơn */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const D = SD.drill;
  const M = SD.drillModel;
  const NS = (SD.dailyDrill = {});

  const METRIC = {
    net: { label: 'Doanh thu', fmt: U.vnd, how: 'Tiền hàng trừ giảm giá và voucher, cộng thu khác' },
    orders: { label: 'Số đơn', fmt: U.int, how: 'Đếm đơn, không tính phiếu chuyển hoàn số âm' },
    aov: { label: 'TB/đơn', fmt: U.vnd, how: 'Doanh thu sau giảm giá chia số đơn', ratio: true },
    q: { label: 'Số lượng', fmt: U.int, how: 'Cộng số lượng các dòng hàng' },
    disc: { label: 'Giảm giá', fmt: U.vnd, how: 'Giảm giá dòng hàng cộng voucher', invert: true },
  };

  NS.build = (ctx, key) => {
    const A = SD.orders.analysis, m = METRIC[key], lines = ctx.lines;
    const div = m.ratio ? 1 : ctx.div || 1;
    const cur = A.measure(lines);
    const cmp = ctx.cmpLines || lines; // bảng tách theo kênh là bảng so: chỉ lấy những ngày đem so
    const cmpCur = A.measure(cmp);
    const before = new Map((ctx.base ? A.group(ctx.base, (l) => l.ch) : []).map((r) => [r.key, r]));
    const by = (keyFn) => A.group(lines, keyFn).sort((a, b) => (b[key] || 0) - (a[key] || 0));
    const opener = (title, ls) => (ctx.open ? () => ctx.open(title, new Set(ls.map((l) => l.key))) : null);
    const line = (r, name) => ({ name, value: m.fmt(r[key]), sub: key === 'net' ? U.int(r.orders) + ' đơn' : U.vnd(r.net) + ' đ', open: opener(name, r.ls) });

    /* TB/đơn: thẻ lấy trung bình của TB/đơn từng ngày, mốc theo kênh tính đúng như thế */
    const daily = key === 'aov' && ctx.base && ctx.div > 1 ? new Map() : null;
    if (daily) for (const r of A.group(ctx.base, (l) => l.ch)) daily.set(r.key, A.group(r.ls, (l) => l.d).reduce((a, x) => a + (x.aov || 0), 0) / ctx.div);
    const names = [...new Set([...cmp, ...(ctx.base || [])].map((l) => l.ch))];
    const now = new Map(A.group(cmp, (l) => l.ch).map((r) => [r.key, r]));
    const parts = names.map((ch) => {
      const r = now.get(ch), b = before.get(ch);
      return { name: ch || 'Không rõ kênh', v: r ? r[key] : 0, base: ctx.base ? (b ? (daily ? daily.get(ch) : b[key] / div) : 0) : null, open: r ? opener(ch, r.ls) : null };
    }).sort((a, b) => (b.v || 0) - (a.v || 0));
    const sections = [D.split('Theo kênh', M.split(cmpCur[key], parts, { partial: ctx.partial, additive: !m.ratio }), { name: 'Kênh', label: m.label, fmt: m.fmt, baseName: ctx.baseName, curName: ctx.curName, invert: m.invert })];

    const dates = [...new Set(lines.map((l) => l.d))];
    if (dates.length > 62) {
      sections.push(D.list('Theo tháng', A.group(lines, (l) => l.d.slice(0, 7)).sort((a, b) => (a.key < b.key ? 1 : -1)).map((r) => line(r, U.monthVN(r.key))), { name: 'Tháng', label: m.label }));
    } else if (dates.length > 1) {
      sections.push(D.list('Theo ngày', A.group(lines, (l) => l.d).sort((a, b) => (a.key < b.key ? 1 : -1)).map((r) => line(r, U.dateS(r.key))), { name: 'Ngày', label: m.label }));
    }
    if (ctx.hours) sections.push(D.hours(ctx.hours, { unit: 'đơn', hint: 'Giờ ghi trên đơn, sau giảm giá.' }));
    const goods = by((l) => l.sku).slice(0, 10);
    sections.push(D.list('Sản phẩm đứng đầu', goods.map((r) => line(r, r.ls[0].name || r.key)), { name: 'Sản phẩm', label: m.label, hint: 'Bấm một dòng để xem các đơn.' }));

    const open = opener('Đơn hàng', lines);
    return {
      full: m.fmt(cur[key]),
      note: `${m.how}. Đơn hàng đã nhập (Doanh số Online). ${ctx.note || ''}`,
      sections,
      actions: open && cur.orders ? [[`Xem ${U.int(cur.orders)} đơn`, open]] : [],
    };
  };
})();
