/* Marketing Doanh số Online: gộp số quảng cáo Meta (marketing.json) với đơn hàng theo ngày. Không đụng DOM.
   days = { 'YYYY-MM-DD': [[tên chiến dịch, chi tiêu, lượt hiển thị, lượt bấm, tin nhắn]] } */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  const BLOCKS = [['all', 'Tất cả'], ['shopee', 'Shopee'], ['social', 'Social'], ['website', 'Website']];
  /* chiến dịch chạy cho Shopee nhận theo tên, còn lại là Social. Website chưa có quảng cáo riêng */
  const campBlock = (name) => (/shopee|cpas|(^|[_\s-])shp([_\s-]|$)/i.test(name) ? 'shopee' : 'social');
  /* kênh bán của đơn thuộc khối nào; kênh khác (Zalo, TikTok…) chỉ tính vào Tất cả, như báo cáo agency */
  const SALE_BLOCK = { Shopee: 'shopee', Facebook: 'social', Instagram: 'social', Website: 'website' };
  const saleBlock = (ch) => SALE_BLOCK[ch] || 'other';
  const inBlock = (block, b) => block === 'all' || block === b;
  const ratio = (a, b) => (b ? a / b : null);
  const latest = (list) => list.reduce((a, d) => (d > a ? d : a), '');

  function derive(x) {
    return Object.assign(x, {
      cir: x.spend ? ratio(x.spend, x.sale) : null, cpo: x.spend ? ratio(x.spend, x.orders) : null, aov: ratio(x.sale, x.orders),
      cpmsg: x.chatSpend ? ratio(x.chatSpend, x.chatMsgs) : null, cr: ratio(x.orders, x.msgs), ctr: ratio(x.clicks, x.impr),
    });
  }

  /* cộng các ngày trong want: số quảng cáo của khối và đơn (đã bỏ đơn hủy) */
  function add(days, lines, want, block, orderKeys) {
    /* chat*: chỉ chiến dịch không chạy cho Shopee, để giá tin nhắn không bị tiền Shopee (gần như không ra tin) đẩy lên */
    const x = { spend: 0, impr: 0, clicks: 0, msgs: 0, chatSpend: 0, chatMsgs: 0, sale: 0, units: 0 };
    let seen = false, unseen = false; // lượt hiển thị, lượt bấm: null là không có số (agency cũ)
    for (const d of want) {
      for (const [name, spend, impr, clicks, msgs] of days[d] || []) {
        if (!inBlock(block, campBlock(name))) continue;
        if (impr === null) unseen = true; else seen = true;
        x.spend += spend; x.impr += impr; x.clicks += clicks; x.msgs += msgs;
        if (campBlock(name) === 'social') { x.chatSpend += spend; x.chatMsgs += msgs; }
      }
    }
    if (unseen && !seen) x.impr = x.clicks = null;
    const set = new Set(want);
    const list = lines.filter((l) => set.has(l.d));
    for (const l of list) { x.sale += l.net; x.units += l.q; }
    x.orders = orderKeys(list).length;
    return derive(x);
  }

  /* tháng có số quảng cáo hoặc có đơn, mới nhất trước */
  const months = (days, lines) => [...new Set([...Object.keys(days), ...lines.map((l) => l.d)].map((d) => d.slice(0, 7)))].sort().reverse();

  /* MTD và tỷ lệ chỉ tính đến ngày cả hai nguồn đều có (end), để đơn nhập trễ không làm CIR phình lên */
  function build({ days, lines, month, block, orderKeys, full }) { // full: ngày đủ cuối cùng
    const mine = lines.filter((l) => inBlock(block, saleBlock(l.ch)));
    const adsEnd = latest(Object.keys(days)), salesEnd = latest(lines.map((l) => l.d));
    const natural = adsEnd && salesEnd ? (adsEnd < salesEnd ? adsEnd : salesEnd) : adsEnd || salesEnd;
    const end = full && full < natural && full >= month + '-01' ? full : natural;
    const all = [...new Set([...Object.keys(days), ...mine.map((l) => l.d)])].filter((d) => d.startsWith(month)).sort();
    const counted = all.filter((d) => d <= end);
    return {
      end, adsEnd, salesEnd,
      rows: all.map((d) => Object.assign({ d }, add(days, mine, [d], block, orderKeys))),
      total: add(days, mine, counted, block, orderKeys),
    };
  }

  /* tổng một khoảng ngày, cùng cách tính với dòng MTD; khoảng đó không có số quảng cáo thì null */
  function between({ days, lines, block, orderKeys }, from, to) {
    const inside = (d) => d >= from && d <= to;
    const ads = Object.keys(days).filter(inside);
    if (!ads.length) return null;
    const mine = lines.filter((l) => inBlock(block, saleBlock(l.ch)));
    return add(days, mine, [...new Set([...ads, ...mine.map((l) => l.d).filter(inside)])].sort(), block, orderKeys);
  }

  /* mỗi chiến dịch một dòng, cộng trong tháng đến ngày end */
  function campaigns({ days, month, block, end }) {
    const by = {};
    for (const [d, list] of Object.entries(days)) {
      if (!d.startsWith(month) || d > end) continue;
      for (const [name, spend, impr, clicks, msgs] of list) {
        if (!inBlock(block, campBlock(name))) continue;
        const c = by[name] || (by[name] = { name, block: campBlock(name), spend: 0, impr: null, clicks: null, msgs: 0 });
        c.spend += spend; c.msgs += msgs;
        if (impr !== null) { c.impr += impr; c.clicks += clicks; }
      }
    }
    return Object.values(by).map((c) => Object.assign(c, { cpmsg: ratio(c.spend, c.msgs), ctr: ratio(c.clicks, c.impr) }))
      .sort((a, b) => b.spend - a.spend);
  }

  SD.marketing = Object.assign(SD.marketing || {}, { BLOCKS, campBlock, saleBlock, months, build, between, campaigns });
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.marketing;
})(typeof window !== 'undefined' ? window : globalThis);
