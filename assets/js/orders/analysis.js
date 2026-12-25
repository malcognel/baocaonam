/* Số liệu phân tích đơn cho trang Doanh số Online (không đụng giao diện; test ở tests/analysis.test.mjs).
   list: dòng hàng từ SD.daily.flatten đã lọc; kindOf(khóa đơn) → phân loại khách. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const NS = (SD.orders = SD.orders || {});
  const NEW = 'Khách mới';
  const OLD = 'Khách cũ';
  const DAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

  const sum = (list, k) => list.reduce((a, x) => a + x[k], 0);
  /* khóa các đơn; phiếu chuyển hoàn (số âm) không phải một đơn */
  const orderKeys = (list) => [...new Set(list.filter((l) => !(l.q < 0)).map((l) => l.key))];
  const ratio = (a, b) => (b ? a / b : null);

  function measure(list, kindOf) {
    const keys = orderKeys(list);
    const net = sum(list, 'net'), gross = sum(list, 'gross'), disc = sum(list, 'disc') + sum(list, 'voucher');
    const kinds = kindOf ? keys.map(kindOf) : [];
    const fresh = kinds.filter((k) => k === NEW).length, back = kinds.filter((k) => k === OLD).length;
    /* % khách mới, cũ tính trên đơn nhận ra được khách: đơn bị sàn che số hoặc không có số không tính */
    return { orders: keys.length, q: sum(list, 'q'), gross, disc, net, off: ratio(disc, gross), aov: ratio(net, keys.length), newPct: ratio(fresh, fresh + back), oldPct: ratio(back, fresh + back) };
  }

  /* gom theo keyFn(dòng); khóa null hoặc '' thì bỏ dòng đó. Trả [{ key, ls, ...số liệu }] */
  function group(list, keyFn, kindOf) {
    const map = new Map();
    for (const l of list) {
      const k = keyFn(l);
      if (k === null || k === undefined || k === '') continue;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(l);
    }
    return [...map].map(([key, ls]) => Object.assign({ key, ls }, measure(ls, kindOf)));
  }

  const top = (rows, n) => [...rows].sort((a, b) => b.net - a.net).slice(0, n);
  /* 0 = Thứ 2 … 6 = Chủ nhật */
  const weekday = (d) => (new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7;
  /* theo thứ trong tuần, thêm số ngày có bán và doanh thu trung bình một ngày */
  const byWeekday = (list, kindOf) => group(list, (l) => weekday(l.d), kindOf)
    .map((r) => { const days = new Set(r.ls.map((l) => l.d)).size; return Object.assign(r, { label: DAYS[r.key], days, perDay: ratio(r.net, days) }); })
    .sort((a, b) => a.key - b.key);

  NS.analysis = { DAYS, orderKeys, measure, group, top, byWeekday };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.analysis;
})(typeof window !== 'undefined' ? window : globalThis);
