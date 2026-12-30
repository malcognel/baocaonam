/* Marketing, màn "Theo ngày": ghép bài quảng cáo với sản phẩm bán được. Không đụng DOM.
   Không biết đơn nào đến từ bài nào, chỉ so cùng sản phẩm trong cùng khoảng ngày. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const M = SD.marketing || (SD.marketing = {});

  const PREV_DAYS = 7;
  const NEW_DAYS = 3; // bài tạo trong ngần này ngày (tính cả hôm nay) là bài mới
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
    /* tên khác của cùng mã → tên chính, để sản phẩm gắn tay không lạc khi tên bán nhiều nhất đổi */
    const alias = Object.fromEntries(lines.map((l) => [norm(productName(l.name)), of(l)]));
    for (const l of lines) sold[of(l)] = (sold[of(l)] || 0) + l.q;
    return { of, label, alias, keys: Object.keys(sold).sort((a, b) => sold[b] - sold[a]) };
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

  /* bài cần người xem lại: chưa nhận ra sản phẩm nào, hoặc bài mới mà chưa ai lưu */
  const needsTag = (a) => !a.parts.length || (a.isNew && !a.manual);

  /* ads = doc.ads { days, info }; lines: đơn đã bỏ hủy; day: ngày cuối; len: số ngày gộp;
     tags: sản phẩm gắn tay { id bài: { parts: [{ key, name, pct }] } }, có thì thay cho việc đoán theo tên bài;
     base: mốc so các số tổng: 'avg7' 7 ngày trước đó, 'prev' khoảng liền trước, 'week' cùng thứ tuần trước */
  function report({ ads, lines, day, len, block, orderKeys, tags, today, base: mode = 'avg7' }) {
    /* ngày tạo bài lấy từ Meta; chưa có thì lấy ngày đầu tiên thấy bài chi tiền (bài chạy từ trước khi có số thì để trống) */
    const dates = Object.keys(ads.days).sort(), firstRun = {};
    for (const d of dates) for (const [id, spend] of ads.days[d]) if (spend > 0 && !firstRun[id]) firstRun[id] = d;
    const newFrom = today ? shiftDay(today, 1 - NEW_DAYS) : null;
    const inBlock = (b) => block === 'all' || block === b;
    const mine = lines.filter((l) => inBlock(M.saleBlock(l.ch)));
    const names = catalog(lines);
    const want = span(day, len), set = new Set(want);
    const before = span(shiftDay(day, -len), PREV_DAYS);
    const nowLines = mine.filter((l) => set.has(l.d));
    const shown = (id) => inBlock(M.campBlock(ads.info[id].campaign));
    const stateOf = M.runState(ads, today || '9999-12-31');
    const now = sumAds(ads.days, want), prev = sumAds(ads.days, before);

    const adRows = Object.keys(now).filter((id) => now[id].spend > 0 && shown(id)).map((id) => {
      const i = ads.info[id], x = now[id], p = prev[id];
      const found = match(i.name, names.keys);
      const goal = M.goalOf(i.objective);
      const cost = goal ? ratio(x.spend, x[goal]) : null;
      const prevCost = goal && p ? ratio(p.spend, p[goal]) : null;
      const tag = tags && tags[id] && tags[id].parts;
      const parts = (tag && tag.length ? tag.map((t) => ({ key: names.alias[t.key] || t.key, name: t.name, share: t.pct / 100 })) : found ? [{ key: found.key, name: names.label[found.key], share: 1 }] : [])
        .map((t) => Object.assign(t, { name: names.label[t.key] || t.name, sold: nowLines.filter((l) => names.of(l) === t.key).reduce((a, l) => a + l.q, 0) }));
      const one = parts.length === 1 ? parts[0] : null;
      /* màu ghi trong tên bài chỉ có nghĩa khi bài vẫn là đúng một sản phẩm đó */
      const color = one && found && one.key === found.key ? found.color : null;
      const colorSold = color ? nowLines.filter((l) => names.of(l) === one.key && norm(l.name).includes(norm(color))).reduce((a, l) => a + l.q, 0) : null;
      const made = !!i.created, born = i.created || (firstRun[id] > dates[0] ? firstRun[id] : null);
      return Object.assign({}, x, {
        run: stateOf(id), born, made, isNew: !!(born && newFrom && born >= newFrom),
        id, name: i.name, view: i.view || null, campaign: i.campaign, goal, parts, manual: !!(tag && tag.length), key: parts.length ? parts.map((t) => t.key).join('|') : null,
        product: parts.map((t) => t.name).join(', '), soldKinds: parts.filter((t) => t.sold).length, color, ctr: ratio(x.clicks, x.impr), cpmsg: ratio(x.spend, x.msgs), cpc: ratio(x.spend, x.clicks),
        change: cost && prevCost ? cost / prevCost - 1 : null, // giá mỗi kết quả so 7 ngày trước đó, âm là tốt lên
        qty: parts.length ? parts.reduce((a, t) => a + t.sold, 0) : null, colorSold,
      });
    });

    const byProduct = {};
    const row = (key, name) => byProduct[key] || (byProduct[key] = { key, name: key ? names.label[key] || name : 'Bài chưa gắn sản phẩm', ads: 0, running: 0, spend: 0, msgs: 0, clicks: 0, lines: [] });
    /* bài nhiều sản phẩm: chi, tin nhắn, lượt bấm chia theo tỷ trọng; đơn và doanh thu là của từng sản phẩm, không chia */
    for (const a of adRows) {
      for (const t of a.parts.length ? a.parts : [{ key: '', share: 1 }]) {
        const r = row(t.key, t.name);
        r.ads += 1; r.running += a.run === 'on' ? 1 : 0; r.spend += a.spend * t.share; r.msgs += a.msgs * t.share; r.clicks += a.clicks * t.share;
      }
    }
    for (const l of nowLines) row(names.of(l)).lines.push(l);
    const products = Object.values(byProduct).map((r) => {
      const qty = r.lines.reduce((a, l) => a + l.q, 0), sale = r.lines.reduce((a, l) => a + l.net, 0);
      const verdict = !r.key ? null : r.ads && !qty ? 'waste' : !r.ads && qty ? 'free' : 'ok';
      return { key: r.key, name: r.name, ads: r.ads, running: r.running, spend: r.spend, msgs: r.msgs, clicks: r.clicks, qty, sale, orders: orderKeys(r.lines).length, cir: r.key && r.spend ? ratio(r.spend, sale) : null, verdict };
    }).sort((a, b) => b.spend - a.spend || b.sale - a.sale);

    /* so với trung bình các ngày trước đó có số quảng cáo (ít nhất 3 ngày), quy cho cùng độ dài */
    const against = mode === 'prev' ? span(shiftDay(day, -len), len) : mode === 'week' ? span(shiftDay(day, -7), len) : before;
    const base = against.filter((d) => ads.days[d]);
    const baseSet = new Set(base);
    const totals = (dayList, ls) => ({
      spend: Object.entries(sumAds(ads.days, dayList)).filter(([id]) => shown(id)).reduce((a, [, x]) => a + x.spend, 0),
      orders: orderKeys(ls).length, sale: ls.reduce((a, l) => a + l.net, 0),
    });
    const total = Object.assign(totals(want, nowLines), { running: adRows.length, msgs: adRows.reduce((a, r) => a + r.msgs, 0) });
    const past = totals(base, mine.filter((l) => baseSet.has(l.d)));
    const delta = {};
    past.msgs = Object.entries(sumAds(ads.days, base)).filter(([id]) => shown(id)).reduce((a, [, x]) => a + x.msgs, 0);
    if (base.length >= (mode === 'avg7' ? 3 : len)) for (const k of ['spend', 'orders', 'sale', 'msgs']) if (past[k]) delta[k] = total[k] / ((past[k] / base.length) * len) - 1;

    const series = Object.keys(ads.days).sort().map((d) => {
      const live = (ads.days[d] || []).filter((r) => shown(r[0]));
      const ls = mine.filter((l) => l.d === d);
      return {
        d, running: live.filter((r) => r[1] > 0).length, spend: live.reduce((a, r) => a + r[1], 0), msgs: live.reduce((a, r) => a + r[4], 0),
        orders: orderKeys(ls).length, sale: ls.reduce((a, l) => a + l.net, 0), qty: ls.reduce((a, l) => a + l.q, 0),
      };
    });
    return { from: want[0], to: day, ads: adRows.sort((a, b) => b.spend - a.spend), products, total, delta, series };
  }

  M.day = { productName, norm, catalog, match, needsTag, report };
  if (typeof module !== 'undefined' && module.exports) module.exports = M.day;
})(typeof window !== 'undefined' ? window : globalThis);
