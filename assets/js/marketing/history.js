/* Lịch sử quảng cáo theo tháng: số cũ (marketing-history.json, nhập từ file báo cáo) nối với số Meta theo ngày. Không đụng DOM, trừ thẻ bảng ở cuối.
   history = { 'YYYY-MM': { fb, shopee, fee } }: fb, shopee là tiền quảng cáo chưa gồm thuế và phí; fee là thuế, phí quản lý của Facebook */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  /* Shopee Ads (chạy trong Shopee) có số từ tháng này; tháng sau đó mà trống là thiếu số, không phải bằng 0 */
  const SHOPEE_SINCE = '2024-06';
  const inSale = { shopee: ['Shopee'], social: ['Facebook', 'Instagram'], website: ['Website'] };

  /* mỗi tháng một dòng, mới nhất trước. block như bộ lọc của trang; end: ngày tính MTD của trang */
  function monthly({ history, days, lines, block, orderKeys, campBlock, end }) {
    const meta = {};
    for (const [d, list] of Object.entries(days || {})) {
      if (end && d > end) continue;
      const m = d.slice(0, 7);
      meta[m] = (meta[m] || 0) + list.reduce((a, r) => a + (block === 'all' || campBlock(r[0]) === block ? r[1] : 0), 0);
    }
    const sales = {};
    for (const l of lines) {
      if ((end && l.d > end) || (block !== 'all' && !inSale[block].includes(l.ch))) continue;
      (sales[l.d.slice(0, 7)] || (sales[l.d.slice(0, 7)] = [])).push(l);
    }
    const past = history || {};
    return [...new Set([...Object.keys(past), ...Object.keys(meta)])].sort().reverse().map((m) => {
      const old = past[m] || {};
      const list = sales[m] || [];
      const sale = list.reduce((a, l) => a + l.net, 0);
      const fb = m in meta ? meta[m] : block === 'all' || block === 'social' ? old.fb || 0 : 0;
      const usesShopee = block === 'all' || block === 'shopee';
      const shopee = usesShopee && old.shopee ? old.shopee : null;
      const spend = fb + (shopee || 0);
      const orders = orderKeys(list).length;
      return {
        m, sale, orders, fb, shopee, spend, fee: m in meta || block === 'shopee' || block === 'website' ? null : old.fee || null,
        cir: spend && sale ? spend / sale : null, cpo: spend && orders ? spend / orders : null,
        missing: usesShopee && m >= SHOPEE_SINCE && !old.shopee, daily: m in meta,
      };
    });
  }

  /* ceiling(tháng) trả trần CIR hoặc null; có thì cột CIR được tô màu */
  function card(rows, ceiling) {
    const U = SD.u, V = SD.vc;
    const money = (v) => (v === null ? '–' : U.vnd(v));
    return V.card('Lịch sử theo tháng', 'Chi phí chưa gồm thuế và phí quản lý. Dấu * là tháng thiếu số Shopee Ads nên CIR thấp hơn thực tế', U.dataTable({
      rows, state: tableState, sort: { k: 'm', dir: 'desc' }, file: 'lich-su-quang-cao', cols: [
        { k: 'm', label: 'Tháng', get: (r) => r.m, fmt: U.monthVN },
        { k: 'sale', label: 'Doanh thu', num: true, get: (r) => r.sale, fmt: U.vnd },
        { k: 'orders', label: 'Số đơn', num: true, get: (r) => r.orders, fmt: U.int },
        { k: 'fb', label: 'Meta (FB, IG)', num: true, get: (r) => r.fb, fmt: U.vnd },
        { k: 'shopee', label: 'Shopee Ads', num: true, get: (r) => r.shopee, fmt: money },
        { k: 'spend', label: 'Tổng chi', num: true, get: (r) => r.spend, fmt: U.vnd },
        { k: 'cir', label: 'CIR%', num: true, sum: false, get: (r) => r.cir, fmt: (v, r) => { const text = U.pct0(v, 2) + (r && r.missing ? ' *' : ''); return r && r.m && ceiling ? U.tip(text, SD.marketing.advice.cir(v, ceiling(r.m), 'month', r.missing)) : text; } },
        { k: 'fee', label: 'Thuế, phí FB', num: true, get: (r) => r.fee, fmt: money },
      ] }).el);
  }
  const tableState = {}; // giữ thứ tự bảng khi vẽ lại

  SD.marketing = Object.assign(SD.marketing || {}, { monthly, historyCard: card });
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.marketing;
})(typeof window !== 'undefined' ? window : globalThis);
