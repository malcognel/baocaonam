/* Luật gợi ý cho màn "Việc hôm nay": nên tắt, tăng, giảm, làm content bài nào. Không đụng DOM.
   ads = { days: { 'YYYY-MM-DD': [[adId, chi tiêu, hiển thị, bấm, tin nhắn]] }, info: { adId: {name, campaign, objective, freq, active, budget, shared} } } */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  /* ngưỡng đề xuất, chốt lại với agency rồi sửa ở đây */
  const LIMITS = { days: 7, offSpend: 300000, offTimes: 2, upResults: 10, upTimes: 0.7, upStep: 0.2, freq: 3, ctrDrop: 0.8 };
  const TYPES = [['expired', 'Quá hạn'], ['off', 'Tắt hoặc sửa'], ['down', 'Giảm ngân sách'], ['up', 'Tăng ngân sách'], ['content', 'Làm content mới']];
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const money = (n) => Math.round(n).toLocaleString('vi-VN') + ' đ';
  const ratio = (a, b) => (b ? a / b : null);
  const vn = (n, digits) => n.toFixed(digits).replace('.', ',');
  const short = (n) => (n >= 1e6 ? vn(n / 1e6, 1) + ' tr' : Math.round(n / 1000) + 'k');

  /* bài chấm theo gì: tin nhắn, lượt bấm (chiến dịch kéo truy cập), hay không chấm giá (nhận biết, bán hàng) */
  const goalOf = (objective) => (/TRAFFIC|LINK_CLICKS/i.test(objective) ? 'clicks' : /AWARENESS|REACH|SALES|CONVERSIONS/i.test(objective) ? null : 'msgs');
  const UNIT = { msgs: 'tin nhắn', clicks: 'lượt bấm' };

  /* ngày cuối của khoảng ghi trong tên, ví dụ "(21 - 23/12)"; thiếu năm thì lấy năm gần today nhất */
  function endDate(text, today) {
    const m = /\d{1,2}(?:\/\d{1,2})?(?:\/\d{4})?\s*-\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/.exec(text);
    if (!m) return null;
    const gap = Number(m[2]) - Number(today.slice(5, 7));
    const year = m[3] || Number(today.slice(0, 4)) + (gap > 6 ? -1 : gap < -6 ? 1 : 0);
    return `${year}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }

  /* tên bài hoặc chiến dịch ghi một đợt đã qua: khoảng ngày đã hết, hoặc BlackFriday, tên tháng tiếng Anh trong 6 tháng trở lại */
  function expired(text, today) {
    const low = text.toLowerCase(), now = Number(today.slice(5, 7)) - 1;
    const end = endDate(low, today);
    if (end) return end < today;
    const past = (m) => { const gap = (now - m + 12) % 12; return gap >= 1 && gap <= 6; };
    if (/black\s*friday/.test(low)) return past(10);
    return MONTHS.some((name, m) => new RegExp('\\b' + name + '\\b').test(low.replace(/_/g, ' ')) && past(m));
  }

  function sum(ads, dates, id) {
    const x = { spend: 0, impr: 0, clicks: 0, msgs: 0 };
    for (const d of dates) {
      for (const [a, spend, impr, clicks, msgs] of ads.days[d] || []) {
        if (a !== id) continue;
        x.spend += spend; x.impr += impr; x.clicks += clicks; x.msgs += msgs;
      }
    }
    return x;
  }

  /* trạng thái một bài tại lần cập nhật gần nhất: 'on' đang chạy, 'idle' còn bật mà không tiêu, 'off' đã tắt.
     Meta vẫn báo ACTIVE cho bài đã hết lịch, nên "đang chạy" còn phải có tiêu tiền ngày trọn gần nhất hoặc hôm nay */
  const RUN = { on: 'Đang chạy', idle: 'Ngừng tiêu', off: 'Đã tắt' };
  function runState(ads, today) {
    const last = Object.keys(ads.days).filter((d) => d < today).sort().pop();
    const spent = new Set([last, today].flatMap((d) => (ads.days[d] || []).filter((r) => r[1] > 0).map((r) => r[0])));
    return (id) => (!ads.info[id] || !ads.info[id].active ? 'off' : spent.has(id) ? 'on' : 'idle');
  }

  /* một bài chỉ nhận một gợi ý, theo thứ tự ưu tiên của TYPES: [loại, lý do, đề nghị, nhãn ngắn, số kèm] */
  function judge(ads, dates, id, avg, today, L) {
    const i = ads.info[id], t = sum(ads, dates, id), goal = goalOf(i.objective);
    if (expired(i.name + ' ' + i.campaign, today) && t.spend > 0) return ['expired', `Tên bài là đợt đã qua mà vẫn chạy, ${L.days} ngày tiêu ${money(t.spend)}.`, 'Kiểm tra và tắt nếu chương trình đã hết.', 'đợt đã hết', 'tiêu ' + short(t.spend)];
    if (goal) {
      const unit = UNIT[goal], cost = ratio(t.spend, t[goal]), mean = avg[goal];
      if (t.spend >= L.offSpend && (!t[goal] || cost >= L.offTimes * mean)) {
        return ['off', t[goal] ? `${L.days} ngày tiêu ${money(t.spend)}, ${money(cost)} mỗi ${unit}, trung bình ${money(mean)}.` : `${L.days} ngày tiêu ${money(t.spend)} mà không có ${unit} nào.`, 'Tắt, hoặc đổi nội dung và tệp khách.',
          t[goal] ? `đắt gấp ${vn(cost / mean, 1)} lần` : `0 ${unit}`, 'tiêu ' + short(t.spend)];
      }
      const last = dates.slice(-3).map((d) => { const x = sum(ads, [d], id); return x[goal] && x.spend ? x.spend / x[goal] : null; });
      if (last.length === 3 && last.every((c) => c !== null) && last[0] < last[1] && last[1] < last[2] && last[2] > mean) {
        return ['down', `Giá mỗi ${unit} tăng 3 ngày liền: ${last.map(money).join(', ')}.`, 'Giảm ngân sách hoặc làm mới nội dung.', 'giá tăng 3 ngày', `${money(last[0])} → ${money(last[2])}`];
      }
      if (t[goal] >= L.upResults && cost <= L.upTimes * mean) {
        const budget = i.budget ? ` từ ${money(i.budget)} lên ${money(i.budget * (1 + L.upStep))} mỗi ngày${i.shared ? ' (ngân sách chung của chiến dịch)' : ''}` : '';
        return ['up', `${money(cost)} mỗi ${unit}, rẻ hơn trung bình ${money(mean)}; ${L.days} ngày được ${t[goal]} ${unit}.`, `Tăng ${L.upStep * 100}%${budget}.`,
          `rẻ hơn ${Math.round((1 - cost / mean) * 100)}%`, i.budget ? `${short(i.budget)} → ${short(i.budget * (1 + L.upStep))}/ngày` : `+${L.upStep * 100}%`];
      }
    }
    const a = sum(ads, dates.slice(-3), id), b = sum(ads, dates.slice(0, -3), id);
    if (i.freq >= L.freq && a.impr && b.impr && a.clicks / a.impr <= L.ctrDrop * (b.clicks / b.impr)) {
      return ['content', `Mỗi người đã thấy ${i.freq.toFixed(1)} lần, CTR 3 ngày gần nhất giảm còn ${(100 * a.clicks / a.impr).toFixed(2)}%.`, 'Làm content mới thay bài này.', `đã thấy ${vn(i.freq, 1)} lần`, `CTR ${vn(100 * a.clicks / a.impr, 2)}%`];
    }
    return null;
  }

  /* chỉ tính các ngày trọn vẹn trước today */
  function suggest(ads, today, limits) {
    const L = Object.assign({}, LIMITS, limits);
    const dates = Object.keys(ads.days).filter((d) => d < today).sort().slice(-L.days);
    const state = runState(ads, today);
    const live = Object.keys(ads.info).filter((id) => state(id) === 'on');
    const avg = {};
    for (const goal of ['msgs', 'clicks']) {
      let spend = 0, results = 0;
      for (const id of live) {
        if (goalOf(ads.info[id].objective) !== goal) continue;
        const t = sum(ads, dates, id);
        spend += t.spend; results += t[goal];
      }
      avg[goal] = ratio(spend, results) || 0;
    }
    const rank = TYPES.map((t) => t[0]);
    const items = [];
    for (const id of live) {
      const found = judge(ads, dates, id, avg, today, L);
      if (!found) continue;
      const [type, why, action, tag, num] = found, i = ads.info[id];
      items.push({ key: id + ':' + type, id, type, name: i.name, campaign: i.campaign, why, action, tag, num, spend: sum(ads, dates, id).spend,
        message: `Nhờ agency kiểm bài "${i.name}" (chiến dịch ${i.campaign}): ${why} Đề nghị: ${action}` });
    }
    items.sort((x, y) => rank.indexOf(x.type) - rank.indexOf(y.type) || y.spend - x.spend);
    return { until: dates[dates.length - 1] || null, live: live.length, items };
  }

  /* ngày trọn gần nhất so với trung bình 7 ngày trước nó, theo số chiến dịch */
  function pulse(days, today) {
    const dates = Object.keys(days).filter((d) => d < today).sort();
    if (!dates.length) return null;
    const last = dates[dates.length - 1], before = dates.slice(-8, -1);
    /* giá tin nhắn bỏ chiến dịch chạy cho Shopee, như mọi chỗ khác của trang */
    const chat = (name) => !SD.marketing.campBlock || SD.marketing.campBlock(name) === 'social';
    const total = (list) => list.reduce((acc, d) => (days[d] || []).reduce((a, r) => ({ spend: a.spend + r[1], msgs: a.msgs + r[4], cs: a.cs + (chat(r[0]) ? r[1] : 0), cm: a.cm + (chat(r[0]) ? r[4] : 0) }), acc), { spend: 0, msgs: 0, cs: 0, cm: 0 });
    const one = total([last]), many = total(before), n = before.length || 1;
    return { d: last, spend: one.spend, msgs: one.msgs, cpmsg: ratio(one.cs, one.cm), avgSpend: many.spend / n, avgMsgs: many.msgs / n, avgCpmsg: ratio(many.cs, many.cm) };
  }

  SD.marketing = Object.assign(SD.marketing || {}, { LIMITS, TYPES, RUN, goalOf, runState, suggest, pulse, expired });
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.marketing;
})(typeof window !== 'undefined' ? window : globalThis);
