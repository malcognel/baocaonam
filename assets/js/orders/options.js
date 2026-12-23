/* Danh sách gợi ý cho form đơn hàng, lấy từ hàng hóa đã khai báo và đơn đã có. Không đụng giao diện. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const NS = (SD.orders = SD.orders || {});

  const byName = (a, b) => a.localeCompare(b, 'vi');
  const distinct = (orders, key) => [...new Set(orders.map((o) => o[key]).filter(Boolean))].sort(byName);

  /* mã SKU → { name, price, unitName }: từ danh sách hàng hóa, thiếu thì lấy từ đơn đã bán.
     variantName: hàm ghép tên biến thể của SD.products */
  function skuMap(catalog, orders, variantName) {
    const map = new Map();
    for (const o of orders) for (const l of o.lines) map.set(l.sku, { name: l.name, price: l.price, unitName: l.unitName });
    for (const p of Object.values((catalog && catalog.items) || {})) {
      if (!p.variants.length) map.set(p.sku, { name: p.name, price: p.price, unitName: p.unit });
      for (const v of p.variants) map.set(v.sku, { name: variantName(p, v), price: v.price, unitName: p.unit });
    }
    return map;
  }

  /* khách đã mua, đơn mới nhất trước; chọn một khách thì có luôn SĐT và địa chỉ lần gần nhất */
  function customers(orders) {
    const seen = new Map();
    for (const o of orders.slice().sort((a, b) => String(b.t).localeCompare(String(a.t)))) {
      if (!o.cust) continue;
      const key = o.cust + '|' + (o.tel || '');
      const c = seen.get(key);
      if (!c) seen.set(key, { value: o.cust, tel: o.tel || '', addr: o.addr || '' });
      else if (!c.addr && o.addr) c.addr = o.addr;
    }
    return [...seen.values()].map((c) => Object.assign(c, { sub: [c.tel, c.addr].filter(Boolean).join(' · ') }));
  }
  /* cùng danh sách khách, tìm theo số điện thoại */
  const phones = (list) => list.filter((c) => c.tel).map((c) => ({ value: c.tel, sub: c.value, cust: c.value, addr: c.addr }));

  NS.options = { distinct, skuMap, customers, phones };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.options;
})(typeof window !== 'undefined' ? window : globalThis);
