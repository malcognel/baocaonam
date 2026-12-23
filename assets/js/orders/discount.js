/* Phân loại giảm giá của đơn hàng (không đụng giao diện).
   Dòng hàng: l.dk; giảm trên phiếu: o.vk; giảm phí giao: o.shipOff. Bỏ trống thì đoán từ số tiền
   (đơn từ file KiotViet, mshopkeeper không ghi loại). */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const NS = (SD.orders = SD.orders || {});

  const KINDS = { pct: 'Giảm %', amt: 'Giảm tiền', multi: 'Mua nhiều ưu đãi', gift: 'Tặng kèm', ship: 'Giảm phí giao' };
  const LINE = ['pct', 'amt', 'multi', 'gift'];
  const VOUCHER = ['pct', 'amt'];

  /* phần giảm có phải số phần trăm tròn của số gốc */
  const wholePct = (part, base) => base > 0 && Math.abs((part * 100) / base - Math.round((part * 100) / base)) < 1e-6;
  const fromPct = (base, pct) => Math.round((base * pct) / 100);
  const pctOf = (part, base) => (base > 0 ? Math.round((part * 10000) / base) / 100 : 0);

  const guessLine = (l) => {
    const gross = l.price * l.q;
    if (!(l.disc > 0)) return '';
    if (l.disc >= gross) return 'gift';
    return wholePct(l.disc, gross) ? 'pct' : 'amt';
  };
  /* quà giá 0đ vẫn là tặng kèm; không giảm đồng nào thì không có loại */
  const lineKind = (l) => (l.dk === 'gift' ? 'gift' : l.disc > 0 ? l.dk || guessLine(l) : '');
  const guessVoucher = (voucher, sum) => (voucher > 0 ? (wholePct(voucher, sum) ? 'pct' : 'amt') : '');
  const voucherKind = (o) => (o.voucher > 0 ? o.vk || guessVoucher(o.voucher, o.lines.reduce((a, l) => a + l.total, 0)) : '');

  /* tên các loại giảm giá có trong đơn, không lặp, theo thứ tự KINDS */
  const names = (o) => {
    const has = new Set([...o.lines.map(lineKind), voucherKind(o), o.shipOff > 0 ? 'ship' : '']);
    return Object.keys(KINDS).filter((k) => has.has(k)).map((k) => KINDS[k]);
  };

  NS.discount = { KINDS, LINE, VOUCHER, fromPct, pctOf, guessLine, lineKind, guessVoucher, voucherKind, names };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.discount;
})(typeof window !== 'undefined' ? window : globalThis);
