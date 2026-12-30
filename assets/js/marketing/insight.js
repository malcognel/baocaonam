/* Marketing: ngày nào đủ số, chấm tốt/xấu, gộp theo ngày và tuần, câu kết luận cho tab Cả tháng. Không đụng DOM. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const M = SD.marketing || (SD.marketing = {});

  /* giá một tin nhắn (đồng): đến good là rẻ, trên bad là đắt. Ngưỡng đề xuất, chốt lại với agency rồi sửa ở đây */
  const PRICE = { day: { good: 41000, bad: 64000 }, week: { good: 45000, bad: 63000 } };
  const ratio = (a, b) => (b ? a / b : null);
  const priceState = (v, kind) => (v === null || v === undefined ? null : v <= PRICE[kind].good ? 'ok' : v <= PRICE[kind].bad ? 'near' : 'miss');

  /* ngày cuối đã đủ cả đơn lẫn quảng cáo: hôm nay, ngày nhập đơn cuối và ngày kéo quảng cáo cuối mới có một phần */
  const fullDay = (today, ordersAt, adsAt) => SD.compare.fullEnd(SD.compare.fullEnd(today, today, ordersAt), today, adsAt);

  /* mỗi ngày từ from đến to một dòng. Giá tin nhắn chỉ tính chiến dịch không chạy cho Shopee (chiến dịch Shopee gần như không ra tin) */
  function daily({ days, lines, from, to, block }) {
    const sale = {};
    for (const l of lines) if (block === 'all' || M.saleBlock(l.ch) === block) sale[l.d] = (sale[l.d] || 0) + l.net;
    return SD.compare.daysOf(from, to).map((d) => {
      const x = { d, spend: 0, msgs: 0, chatSpend: 0, chatMsgs: 0, sale: sale[d] || 0, ads: !!days[d] };
      for (const [name, spend, , , msgs] of days[d] || []) {
        const b = M.campBlock(name);
        if (block !== 'all' && block !== b) continue;
        x.spend += spend; x.msgs += msgs;
        if (b === 'social') { x.chatSpend += spend; x.chatMsgs += msgs; }
      }
      return Object.assign(x, { price: x.chatSpend ? ratio(x.chatSpend, x.chatMsgs) : null }); // có tin mà không chi thì không có giá
    });
  }

  /* gộp các dòng ngày thành tuần bắt đầu thứ Hai; partial: tuần chưa đủ 7 ngày */
  function weeks(rows) {
    const out = [];
    for (const x of rows) {
      const monday = SD.compare.addDays(x.d, -((new Date(x.d + 'T00:00:00Z').getUTCDay() + 6) % 7));
      let w = out[out.length - 1];
      if (!w || w.key !== monday) { w = { key: monday, from: x.d, to: x.d, n: 0, spend: 0, sale: 0, chatSpend: 0, chatMsgs: 0 }; out.push(w); }
      w.to = x.d; w.n += 1; w.spend += x.spend; w.sale += x.sale; w.chatSpend += x.chatSpend; w.chatMsgs += x.chatMsgs;
    }
    return out.map((w) => Object.assign(w, { partial: w.n < 7, cir: ratio(w.spend, w.sale), price: ratio(w.chatSpend, w.chatMsgs) }));
  }

  /* doanh thu cộng dồn từng ngày của tháng, đến ngày số upto */
  function cumulative(lines, month, upto) {
    const by = new Array(upto).fill(0);
    for (const l of lines) {
      const day = Number(l.d.slice(8, 10));
      if (l.d.startsWith(month) && day <= upto) by[day - 1] += l.net;
    }
    let total = 0;
    return by.map((v) => (total += v));
  }

  const HEAD = { ok: 'Tốt', near: 'Cần để ý', miss: 'Đang xấu', unknown: 'Chưa kết luận được' };
  const RANK = { ok: 0, unknown: 1, near: 2, miss: 3 };
  const tr = (v) => (v / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' triệu';
  const dong = (v) => Math.round(v).toLocaleString('vi-VN') + 'đ';
  const of100 = (v) => (v * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + 'đ';

  /* kết luận một tháng. target: mục tiêu doanh thu cả tháng; upto/len: số ngày đã tính / số ngày trong tháng;
     cir: chi quảng cáo trên doanh thu; ceil: trần; missing: thiếu số Shopee Ads; price: giá tin nhắn 7 ngày cuối */
  function verdict({ sales, target, upto, len, cir, ceil, missing, price }) {
    const lines = [];
    let revenue = null, ads = null;
    if (target && upto) {
      const due = target * (upto / len);
      revenue = SD.hub.light('revenue', sales, target, upto / len);
      lines.push({ state: revenue, text: upto < len
        ? `Bán được ${tr(sales)} trên mục tiêu ${tr(target)}. Đến ngày ${upto} cần ${tr(due)}, đang đạt ${Math.round((sales / due) * 100)}%.`
        : `Bán được ${tr(sales)} trên mục tiêu ${tr(target)}, đạt ${Math.round((sales / target) * 100)}%.` });
    }
    if (cir !== null && cir !== undefined) {
      ads = SD.hub.light('cir', cir, ceil, 1, missing);
      lines.push({ state: ads, text: `Cứ 100đ bán được tốn ${of100(cir)} quảng cáo${ceil ? `, trần ${of100(ceil)}` : ''}.${missing ? ' Chưa có số Shopee Ads nên số thật cao hơn.' : ''}` });
    }
    if (price) lines.push({ state: priceState(price, 'week'), text: `7 ngày cuối: ${dong(price)} một tin nhắn.` });
    if (!lines.length) lines.push({ state: null, text: 'Chưa có số quảng cáo hay mục tiêu để chấm phần đang chọn.' });
    const state = [revenue, ads].filter(Boolean).sort((a, b) => RANK[b] - RANK[a])[0] || 'unknown';
    const short = revenue === 'near' || revenue === 'miss';
    const todo = ads === 'miss' || ads === 'near' ? 'Yêu cầu người chạy quảng cáo xem tab Theo ngày, cắt bài đắt trước khi tăng tiền.'
      : short ? (ads === 'ok' ? 'Quảng cáo chưa vượt trần: việc cần làm là tăng số bán, không phải cắt quảng cáo.' : 'Việc cần làm là tăng số bán.' + (ads === 'unknown' ? ' Nhập Shopee Ads rồi mới kết luận được về tiền quảng cáo.' : ''))
        : ads === 'unknown' ? 'Nhập số Shopee Ads ở nút "Mục tiêu tháng" rồi mới kết luận được về tiền quảng cáo.'
          : state === 'ok' ? 'Chưa cần làm gì thêm.' : '';
    return { state, head: HEAD[state], lines, todo };
  }

  Object.assign(M, { insight: { PRICE, priceState, fullDay, daily, weeks, cumulative, verdict } });
  if (typeof module !== 'undefined' && module.exports) module.exports = M.insight;
})(typeof window !== 'undefined' ? window : globalThis);
