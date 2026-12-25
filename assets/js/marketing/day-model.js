/* Marketing, màn "Theo ngày": ghép bài quảng cáo với sản phẩm bán được. Không đụng DOM.
   Không biết đơn nào đến từ bài nào, chỉ so cùng sản phẩm trong cùng khoảng ngày. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const M = SD.marketing || (SD.marketing = {});

  const PREV_DAYS = 7;
  const NOT_COLOR = /^(all|dark|light|boost|img|vid|car|mul|product focus|\d+)$/i;
  const ratio = (a, b) => (b ? a / b : null);
  const shiftDay = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const span = (to, n) => Array.from({ length: n }, (_, i) => shiftDay(to, i - n + 1));

  /* tên dòng đơn → tên sản phẩm: bỏ cỡ, màu, "May yêu cầu", "Bộ 2", "có viền" */
  const productName = (name) => {
    const s = String(name || '').replace(/^may yêu cầu\s*-\s*/i, '').replace(/^bộ 2\s+/i, '')
      .split(/\s-\s|\s*\(|\s\d+([.,]\d+)?\s*c?m(?![\p{L}])|\ssize\s/iu)[0].replace(/\s+có viền/i, '').trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  const norm = (s) => String(s || '').toLowerCase().replace(/hữu cơ/g, 'tự nhiên').replace(/\s+/g, ' ').trim();
  const family = (line) => String(line.sku || '').split('-')[0];

  /* cùng mã sản phẩm (phần trước dấu -) thì dùng tên bán nhiều nhất, để tên đăng sàn khác vẫn gộp chung */
  function catalog(lines) {
    const label = {}, sold = {}, byFamily = {};
    for (const l of lines) {
      const name = productName(l.name), key = norm(name), f = family(l);
      if (!label[key]) label[key] = name;
      if (f) { const t = byFamily[f] || (byFamily[f] = {}); t[key] = (t[key] || 0) + l.q; }
    }
    const main = Object.fromEntries(Object.entries(byFamily).map(([f, t]) => [f, Object.keys(t).sort((a, b) => t[b] - t[a])[0]]));
    const of = (l) => main[family(l)] || norm(productName(l.name));
    for (const l of lines) sold[of(l)] = (sold[of(l)] || 0) + l.q;
    return { of, label, keys: Object.keys(sold).sort((a, b) => sold[b] - sold[a]) };
  }

  /* tên bài dạng "Sản phẩm_Màu_…": đoạn đầu tiên khớp tên sản phẩm (khớp đúng, rồi khớp đầu tên, ưu tiên món bán nhiều) */
  function match(adName, keys) {
    const parts = String(adName || '').split('_').map((p) => p.trim());
    for (let i = 0; i < parts.length; i++) {
      const s = norm(parts[i]);
      if (s.split(' ').length < 2) continue;
      const key = keys.includes(s) ? s : keys.find((k) => k.startsWith(s + ' '));
      if (!key) continue;
      const next = parts[i + 1];
      return { key, color: next && !NOT_COLOR.test(next) ? next : null };
    }
    return null;
  }

  /* cộng số từng bài trong các ngày: { adId: { spend, impr, clicks, msgs } } */
  function sumAds(days, want) {
    const by = {};
    for (const d of want) {
      for (const [id, spend, impr, clicks, msgs] of days[d] || []) {
        const x = by[id] || (by[id] = { spend: 0, impr: 0, clicks: 0, msgs: 0 });
        x.spend += spend; x.impr += impr; x.clicks += clicks; x.msgs += msgs;
      }
    }
    return by;
  }

  /* ads = doc.ads { days, info }; lines: đơn đã bỏ hủy; day: ngày cuối; len: số ngày gộp */
  function report({ ads, lines, day, len, block, orderKeys }) {
    const inBlock = (b) => block === 'all' || block === b;
    const mine = lines.filter((l) => inBlock(M.saleBlock(l.ch)));
    const names = catalog(lines);
    const want = span(day, len), set = new Set(want);
    const before = span(shiftDay(day, -len), PREV_DAYS);
    const nowLines = mine.filter((l) => set.has(l.d));
    const shown = (id) => inBlock(M.campBlock(ads.info[id].campaign));
    const now = sumAds(ads.days, want), prev = sumAds(ads.days, before);

    const adRows = Object.keys(now).filter((id) => now[id].spend > 0 && shown(id)).map((id) => {
      const i = ads.info[id], x = now[id], p = prev[id];
      const found = match(i.name, names.keys);
      const goal = M.goalOf(i.objective);
      const cost = goal ? ratio(x.spend, x[goal]) : null;
      const prevCost = goal && p ? ratio(p.spend, p[goal]) : null;
      const sold = found ? nowLines.filter((l) => names.of(l) === found.key) : [];
      const colorSold = found && found.color ? sold.filter((l) => norm(l.name).includes(norm(found.color))).reduce((a, l) => a + l.q, 0) : null;
      return Object.assign({}, x, {
        id, name: i.name, campaign: i.campaign, goal, key: found && found.key, product: found ? names.label[found.key] : '',
        color: found && found.color, ctr: ratio(x.clicks, x.impr), cpmsg: ratio(x.spend, x.msgs), cpc: ratio(x.spend, x.clicks),
        change: cost && prevCost ? cost / prevCost - 1 : null, // giá mỗi kết quả so 7 ngày trước đó, âm là tốt lên
        qty: found ? sold.reduce((a, l) => a + l.q, 0) : null, colorSold,
      });
    });

    const byProduct = {};
    const row = (key) => byProduct[key] || (byProduct[key] = { key, name: key ? names.label[key] : 'Bài chưa gắn sản phẩm', ads: 0, spend: 0, msgs: 0, clicks: 0, lines: [] });
    for (const a of adRows) {
      const r = row(a.key || '');
      r.ads += 1; r.spend += a.spend; r.msgs += a.msgs; r.clicks += a.clicks;
    }
    for (const l of nowLines) row(names.of(l)).lines.push(l);
    const products = Object.values(byProduct).map((r) => {
      const qty = r.lines.reduce((a, l) => a + l.q, 0), sale = r.lines.reduce((a, l) => a + l.net, 0);
      const verdict = !r.key ? null : r.ads && !qty ? 'waste' : !r.ads && qty ? 'free' : 'ok';
      return { key: r.key, name: r.name, ads: r.ads, spend: r.spend, msgs: r.msgs, clicks: r.clicks, qty, sale, orders: orderKeys(r.lines).length, cir: r.key && r.spend ? ratio(r.spend, sale) : null, verdict };
    }).sort((a, b) => b.spend - a.spend || b.sale - a.sale);

    /* so với trung bình các ngày trước đó có số quảng cáo (ít nhất 3 ngày), quy cho cùng độ dài */
    const base = before.filter((d) => ads.days[d]);
    const baseSet = new Set(base);
    const totals = (dayList, ls) => ({
      spend: Object.entries(sumAds(ads.days, dayList)).filter(([id]) => shown(id)).reduce((a, [, x]) => a + x.spend, 0),
      orders: orderKeys(ls).length, sale: ls.reduce((a, l) => a + l.net, 0),
    });
    const total = Object.assign(totals(want, nowLines), { running: adRows.length, msgs: adRows.reduce((a, r) => a + r.msgs, 0) });
    const past = totals(base, mine.filter((l) => baseSet.has(l.d)));
    const delta = {};
    if (base.length >= 3) for (const k of ['spend', 'orders', 'sale']) if (past[k]) delta[k] = total[k] / ((past[k] / base.length) * len) - 1;

    const series = Object.keys(ads.days).sort().map((d) => ({
      d, running: (ads.days[d] || []).filter((r) => r[1] > 0 && shown(r[0])).length,
      qty: mine.filter((l) => l.d === d).reduce((a, l) => a + l.q, 0),
    }));
    return { from: want[0], to: day, ads: adRows.sort((a, b) => b.spend - a.spend), products, total, delta, series };
  }

  M.day = { productName, catalog, match, report };
  if (typeof module !== 'undefined' && module.exports) module.exports = M.day;
})(typeof window !== 'undefined' ? window : globalThis);
