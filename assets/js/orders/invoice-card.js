/* Thẻ xem trước khi kéo bảng kê hóa đơn vào trang Nhập đơn hàng */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const V = SD.vc;
  const Y = SD.daily;

  /* doanh thu từng tháng theo ngày đơn, trừ đơn hủy: giống trang báo cáo */
  function byMonth(orders, edits) {
    const out = {};
    for (const l of Y.flatten(orders, edits)) if (!Y.dropped(l)) out[l.d.slice(0, 7)] = (out[l.d.slice(0, 7)] || 0) + l.net;
    return out;
  }
  const change = (a, b) => h('span', { class: b > a ? 'up-t' : b < a ? 'down-t' : 'mute' }, (b > a ? '+' : '') + U.vnd(b - a));

  /* it: { name, list, include }; f: kết quả SD.invoiceList.plan trên orders, edits */
  function card(it, f, orders, edits, redraw) {
    const before = byMonth(orders, edits);
    const after = byMonth(orders, SD.invoiceList.apply(edits, f.changes));
    const months = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort().filter((m) => Math.round(before[m] || 0) !== Math.round(after[m] || 0));
    const issues = [];
    if (f.date) issues.push({ level: 'info', text: `${U.int(f.date)} đơn đổi sang ngày hóa đơn, trong đó ${U.int(f.moved)} đơn chuyển tháng (${U.vnd(f.movedSum)} đ).` });
    if (f.fee) issues.push({ level: 'info', text: `${U.int(f.fee)} đơn được điền phí giao vào "Thu khác": ${U.vnd(f.feeSum)} đ.` });
    if (!Object.keys(f.changes).length) issues.push({ level: 'info', text: 'Không có gì để điền thêm.' });
    if (f.missing.length) issues.push({ level: 'warn', text: `${U.int(f.missing.length)} hóa đơn không có đơn trên web, không điền: ${f.missing.slice(0, 10).join(', ')}${f.missing.length > 10 ? '…' : ''}` });
    if (f.cancelled) issues.push({ level: 'info', text: `Bỏ qua ${U.int(f.cancelled)} hóa đơn đã hủy.` });
    return V.fileCard({ title: 'Bảng kê hóa đơn', pill: 'điền thêm, không thay đơn', file: it.name, include: it.include, onToggle: () => { it.include = !it.include; redraw(); } },
      months.length ? V.diffTable('Sau khi ghi', months.map((m) => ['Doanh thu ' + U.monthVN(m), U.vnd(before[m] || 0), U.vnd(after[m] || 0), change(before[m] || 0, after[m] || 0)])) : null,
      V.issues(issues));
  }

  SD.invoiceList.card = card;
})();
