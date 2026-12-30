/* Executive Ads Hub: doanh thu thuần Online, chi quảng cáo, CIR, MER theo tháng, so kỳ, đèn theo mục tiêu. Không đụng DOM.
   days: số Meta theo ngày (marketing.json); history: { 'YYYY-MM': { fb, fee, shopee } } số cả tháng;
   lines: dòng đơn đã bỏ đơn hủy (tính cả đơn tạm); targets: { 'YYYY-MM': { revenue, budget, cir, shopee, feePct } } */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  const SHOPEE_SINCE = '2024-06'; // từ tháng này có Shopee Ads, trống là thiếu số
  const CHANNELS = [['shopee', 'Shopee', ['Shopee']], ['social', 'Facebook, Instagram', ['Facebook', 'Instagram']], ['website', 'Website', ['Website']]];

  const isDouble = (d) => Number(d.slice(5, 7)) === Number(d.slice(8, 10));
  const dim = (m) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate();
  const shift = (m, n) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 + n, 1)).toISOString().slice(0, 7);
  const ratio = (a, b) => (b ? a / b : null);
  const latest = (list) => list.reduce((a, d) => (d > a ? d : a), '');
  const has = (v) => v !== undefined && v !== null;

  /* ngày cả quảng cáo và đơn đều đã có, như trang Marketing */
  function endOf(days, lines) {
    const ads = latest(Object.keys(days)), sales = latest(lines.map((l) => l.d));
    return ads && sales ? (ads < sales ? ads : sales) : ads || sales;
  }
  const months = (days, history, lines) => [...new Set([...Object.keys(history), ...Object.keys(days), ...lines.map((l) => l.d)].map((d) => d.slice(0, 7)))].sort().reverse();

  /* số của tháng m đến ngày số upto. Tiền Meta đã cộng thuế, phí khi fee bật và biết tỷ lệ */
  function month(o, m, upto) {
    const { days, history, lines, targets, noDouble, fee, orderKeys, campBlock } = o;
    const want = (d) => d.startsWith(m) && Number(d.slice(8, 10)) <= upto && !(noDouble && isDouble(d));
    const whole = upto >= dim(m);
    const past = history[m] || {};
    const input = targets[m] || {};
    const daily = Object.keys(days).some((d) => d.startsWith(m));
    const monthly = !daily && has(past.fb) && whole && !noDouble; // số cả tháng không cắt theo ngày được
    const rate = has(input.feePct) ? input.feePct / 100 : past.fee && past.fb ? past.fee / past.fb : null; // tháng có số theo ngày từ Excel vẫn biết tỷ lệ
    const up = fee && rate !== null ? 1 + rate : 1;
    const meta = { shopee: { spend: 0, impr: 0, clicks: 0 }, social: { spend: 0, impr: 0, clicks: 0 } };
    for (const d of Object.keys(days).filter(want)) {
      for (const [name, spend, impr, clicks] of days[d]) {
        const b = meta[campBlock(name)];
        b.spend += spend * up; b.impr += impr; b.clicks += clicks;
      }
    }
    if (monthly) meta.social.spend = past.fb * up;
    const known = daily || monthly;
    const shopeeAds = has(input.shopee) ? input.shopee : has(past.shopee) ? past.shopee : null;
    const mine = lines.filter((l) => want(l.d));
    const sum = (list) => list.reduce((a, l) => a + l.net, 0);
    const sales = sum(mine);
    const metaSpend = known ? meta.shopee.spend + meta.social.spend : null;
    return {
      m, sales, orders: orderKeys(mine).length, metaSpend, shopeeAds, known, meta, mine,
      spend: known ? metaSpend + (shopeeAds || 0) : null,
      missingShopee: m >= SHOPEE_SINCE && shopeeAds === null,
      feeMissing: fee && known && rate === null,
      monthly,
    };
  }

  /* mỗi kênh một dòng; kênh không có quảng cáo riêng thì không có chi, CIR */
  function channels(cur, orderKeys) {
    const named = CHANNELS.flatMap((c) => c[2]);
    const rows = [...CHANNELS, ['other', 'Kênh khác', null]].map(([id, name, chs]) => {
      const list = cur.mine.filter((l) => (chs ? chs.includes(l.ch) : !named.includes(l.ch)));
      const ads = cur.meta[id];
      const sales = list.reduce((a, l) => a + l.net, 0);
      const meta = !ads || !cur.known ? null : ads.spend; // tiền trả Meta, gồm cả bài dẫn về Shopee
      const shopeeAds = id === 'shopee' ? cur.shopeeAds : null;
      const spend = meta === null ? null : meta + (shopeeAds || 0);
      return {
        id, name, sales, orders: orderKeys(list).length, meta, shopeeAds, spend,
        missing: id === 'shopee' && cur.missingShopee,
        cir: spend ? ratio(spend, sales) : null,
        cpm: ads && ads.impr ? (ads.spend / ads.impr) * 1000 : null,
        cpc: ads && ads.clicks ? ads.spend / ads.clicks : null,
      };
    });
    return rows.filter((r) => r.sales || r.spend || r.shopeeAds);
  }

  /* 'ok' | 'near' | 'miss' | 'unknown' | null (chưa đặt mục tiêu). Lệch đến 10% là gần đạt.
     partial: số chi còn thiếu, nên chỉ kết luận được khi đã vượt */
  function light(kind, actual, target, elapsed, partial) {
    if (!target || actual === null) return null;
    const r = actual / (kind === 'cir' ? target : target * elapsed);
    const res = kind === 'revenue'
      ? (r >= 1 ? 'ok' : r >= 0.9 ? 'near' : 'miss')
      : (r <= 1 ? 'ok' : r <= 1.1 ? 'near' : 'miss');
    return partial && res !== 'miss' ? 'unknown' : res;
  }

  const change = (a, b) => (a === null || b === null || !b ? undefined : (a - b) / b);

  /* mode: 'prev' tháng trước | 'yoy' cùng kỳ năm trước. Tháng chưa hết thì so cùng số ngày, chi chỉ so phần Meta */
  function report(o) {
    const { days, lines, targets, m, mode, noDouble, orderKeys } = o;
    const natural = endOf(days, lines);
    // o.full: ngày đủ cuối cùng (hôm nay và ngày kéo quảng cáo mới có một phần); chỉ cắt khi tháng đang xem còn ngày đủ
    const end = o.full && o.full < natural && o.full >= m + '-01' ? o.full : natural;
    // tháng sau ngày đủ cuối cùng: tính đến ngày đơn mới nhất của tháng đó, chưa có đơn thì 0 ngày
    const upto = !end || m < end.slice(0, 7) ? dim(m) : m === end.slice(0, 7) ? Number(end.slice(8, 10)) : Number(latest(lines.filter((l) => l.d.startsWith(m)).map((l) => l.d)).slice(8));
    const whole = upto >= dim(m);
    const cur = month(o, m, upto);
    const cm = shift(m, mode === 'yoy' ? -12 : -1);
    const prev = month(o, cm, whole ? dim(cm) : Math.min(upto, dim(cm)));
    const uneven = cur.feeMissing || prev.feeMissing; // một tháng cộng thuế phí, một tháng không thì so sẽ lệch
    const spendOf = (x) => (uneven ? null : whole ? x.spend : x.metaSpend);
    const cirOf = (x) => (spendOf(x) === null ? null : ratio(spendOf(x), x.sales));
    const cir = cur.spend === null ? null : ratio(cur.spend, cur.sales);
    const goal = targets[m] || {};
    const elapsed = upto / dim(m);
    const pace = noDouble || !upto ? null : elapsed; // mục tiêu tính cả ngày đôi, đang loại thì không so tiến độ
    return {
      end, upto, whole, cur, prev, goal, cir,
      mer: cur.spend ? ratio(cur.sales, cur.spend) : null,
      delta: { sales: change(cur.sales, prev.sales || null), spend: change(spendOf(cur), spendOf(prev)), cir: change(cirOf(cur), cirOf(prev)) },
      lights: {
        revenue: pace === null ? null : light('revenue', cur.sales, goal.revenue, pace),
        budget: pace === null ? null : light('budget', cur.spend, goal.budget, pace, cur.missingShopee),
        cir: light('cir', cir, goal.cir && goal.cir / 100, 1, cur.missingShopee),
      },
      channels: channels(cur, orderKeys),
    };
  }

  SD.hub = Object.assign(SD.hub || {}, { isDouble, dim, shift, endOf, months, light, report });
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.hub;
})(typeof window !== 'undefined' ? window : globalThis);
