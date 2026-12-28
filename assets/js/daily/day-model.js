/* Số theo ngày của Doanh số Online (không dùng DOM, có test). lines: dòng hàng từ SD.daily.flatten đã lọc kênh, trạng thái.
   v = doanh thu sau giảm giá; n = số đơn (phiếu chuyển hoàn số âm không phải một đơn); hours: { 'HH': [đơn, doanh thu] } */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const DAY = 86400000;
  const next = (d) => new Date(Date.parse(d + 'T00:00:00Z') + DAY).toISOString().slice(0, 10);

  function build(lines, today) {
    const map = new Map();
    const blank = (d) => ({ d, partial: d >= today, v: 0, q: 0, gross: 0, disc: 0, n: 0, keys: new Set(), ch: {}, hours: {}, items: new Map() });
    const timed = new Set();
    for (const l of lines) {
      if (!map.has(l.d)) map.set(l.d, blank(l.d));
      const x = map.get(l.d);
      x.v += l.net;
      x.q += l.q;
      x.gross += l.gross;
      x.disc += l.disc + l.voucher;
      x.ch[l.ch] = (x.ch[l.ch] || 0) + l.net;
      const order = !(l.q < 0);
      if (order) x.keys.add(l.key);
      const hh = (l.time || '').slice(0, 2);
      if (hh) {
        const t = x.hours[hh] || (x.hours[hh] = [0, 0]);
        t[1] += l.net;
        if (order && !timed.has(l.key)) { t[0]++; timed.add(l.key); }
      }
      const it = x.items.get(l.sku) || { name: l.name, q: 0, r: 0, km: 0 };
      it.q += l.q;
      it.r += l.net;
      it.km += l.disc + l.voucher;
      x.items.set(l.sku, it);
    }
    /* ngày không có đơn trong tháng đã có đơn là bán 0 đồng; tháng không có đơn nào là chưa nhập, không điền */
    const all = [...map.keys()].sort();
    const months = new Set(all.map((d) => d.slice(0, 7)));
    for (let d = all[0]; d && d < all[all.length - 1]; d = next(d)) if (!map.has(d) && months.has(d.slice(0, 7))) map.set(d, blank(d));
    return [...map.values()].sort((a, b) => (a.d < b.d ? -1 : 1)).map((x) => Object.assign(x, { n: x.keys.size }));
  }

  SD.onlineDay = { build };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.onlineDay;
})(typeof window !== 'undefined' ? window : globalThis);
