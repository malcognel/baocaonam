/* calc.js — dựng mô hình phân tích từ bộ dữ liệu: tổng hợp, so sánh kỳ, ABC, cảnh báo nhập hàng. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});

  const OTHER_GROUP = 'Nhóm khác';
  const ALL_CH = 7;
  /* file doanh thu SUNDAY: trước NET_FROM là số đã gồm VAT, từ đó là chưa VAT. Mô hình quy hết về chưa VAT */
  const VAT = 1.08;
  const NET_FROM = '2026-01';

  /* ---------- tiện ích tháng ---------- */
  const addMonths = (key, n) => {
    const y = +key.slice(0, 4), m = +key.slice(5, 7) - 1 + n;
    const yy = y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12;
    return yy + '-' + String(mm + 1).padStart(2, '0');
  };
  const monthsBetween = (a, b) => {
    const out = [];
    for (let k = a; k <= b; k = addMonths(k, 1)) out.push(k);
    return out;
  };
  const diffMonths = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
  const dIM = (key) => new Date(Date.UTC(+key.slice(0, 4), +key.slice(5, 7), 0)).getUTCDate();
  const addDays = (iso, n) => {
    const d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };

  /* ---------- tên mã cha: phần chung của tên các biến thể ---------- */
  function deriveParentName(names) {
    const clean = names.map((n) => n.replace(/\s*\([^()]*\)\s*$/, '').trim());
    if (clean.length === 1) return clean[0];
    const toks = clean.map((n) => n.split(/\s+/));
    let k = 0;
    while (toks.every((t) => t[k] !== undefined && t[k] === toks[0][k])) k++;
    let pre = toks[0].slice(0, k).join(' ').replace(/[\s\-–,/(]+$/, '');
    if (pre.split(/\s+/).length >= 2 || pre.length >= 8) return pre;
    return clean[0];
  }

  /* ---------- dựng mô hình ---------- */
  function buildModel(sales, inv) {
    const months = Object.keys(sales.months).sort();
    const prod = {};
    const getProd = (sku) => {
      let p = prod[sku];
      if (!p) {
        const raw = sales.products[sku] || ['(không rõ) ' + sku, OTHER_GROUP, '', SD.parse.parentOf(sku)];
        p = prod[sku] = { sku, name: raw[0], group: raw[1], unit: raw[2], parent: raw[3] || sku, isOther: raw[1] === OTHER_GROUP };
      }
      return p;
    };
    const info = {};
    const byMonth = {};
    const facts = [];
    const k = SD.vat ? SD.vat.k() : 1; // công tắc Gồm VAT (common/vat.js)
    for (const m of months) {
      const mo = sales.months[m];
      const cover = mo.cover;
      const days = Number(cover.to.slice(8, 10)) - Number(cover.from.slice(8, 10)) + 1;
      const partial = cover.to < m + '-' + String(dIM(m)).padStart(2, '0');
      let rev = 0, qty = 0;
      const net = (m < NET_FROM ? 1 / VAT : 1) * k;
      const arr = (byMonth[m] = []);
      for (const r of mo.rows) {
        const p = getProd(r[0]);
        const F = { m, sku: r[0], parent: p.parent, group: p.group, isOther: p.isOther, q: r[1], r: r[2] * net, c: [r[3], r[4] * net, r[5], r[6] * net, r[7], r[8] * net] };
        arr.push(F);
        facts.push(F);
        rev += F.r;
        qty += r[1];
      }
      info[m] = { m, cover, days, dim: dIM(m), partial, rev, qty, rows: mo.rows.length, src: mo.src, at: mo.at };
    }
    // mã cha
    const parents = {};
    for (const sku of Object.keys(prod)) {
      const p = prod[sku];
      (parents[p.parent] = parents[p.parent] || { code: p.parent, skus: [] }).skus.push(sku);
    }
    // doanh thu mỗi SKU (để chọn nhóm / tên đại diện)
    const skuRev = {};
    for (const F of facts) skuRev[F.sku] = (skuRev[F.sku] || 0) + F.r;
    const invName = {};
    if (inv && inv.rows) for (const r of inv.rows) if (!r[0].includes('-')) invName[r[0]] = [r[1], r[3]];
    for (const code of Object.keys(parents)) {
      const P = parents[code];
      P.skus.sort((a, b) => (skuRev[b] || 0) - (skuRev[a] || 0));
      const top = prod[P.skus[0]];
      P.group = (invName[code] && invName[code][1]) || top.group;
      P.name = invName[code] ? invName[code][0] : deriveParentName(P.skus.map((s) => prod[s].name));
      P.isOther = P.group === OTHER_GROUP;
    }
    const groups = [...new Set(Object.values(parents).map((p) => p.group))].sort((a, b) => a.localeCompare(b));

    const M = { months, info, byMonth, facts, prod, parents, groups, sales, inv, invName, k };
    M.lastMonth = months[months.length - 1];
    M.firstMonth = months[0];
    M.asOfSales = months.length ? info[M.lastMonth].cover.to : null;
    return M;
  }

  /* ---------- lọc / cộng ---------- */
  const vq = (F, cm) => (cm === ALL_CH ? F.q : (cm & 1 ? F.c[0] : 0) + (cm & 2 ? F.c[2] : 0) + (cm & 4 ? F.c[4] : 0));
  const vr = (F, cm) => (cm === ALL_CH ? F.r : (cm & 1 ? F.c[1] : 0) + (cm & 2 ? F.c[3] : 0) + (cm & 4 ? F.c[5] : 0));

  function rowsOf(M, flt) {
    const out = [];
    const from = flt.from, to = flt.to;
    for (const m of M.months) {
      if (m < from || m > to) continue;
      for (const F of M.byMonth[m]) {
        if (flt.groups && !flt.groups.has(F.group)) continue;
        if (flt.parent && F.parent !== flt.parent) continue;
        out.push(F);
      }
    }
    return out;
  }

  function periodDays(M, from, to) {
    let d = 0;
    for (const m of monthsBetween(from, to)) if (M.info[m]) d += M.info[m].days;
    return d;
  }
  function periodHasPartial(M, from, to) {
    return monthsBetween(from, to).some((m) => M.info[m] && M.info[m].partial);
  }
  function periodMissing(M, from, to) {
    return monthsBetween(from, to).filter((m) => !M.info[m]);
  }

  /** Tổng kỳ */
  function totals(M, flt) {
    const cm = flt.cm == null ? ALL_CH : flt.cm;
    let q = 0, r = 0;
    const skus = new Set(), parents = new Set();
    const ch = [0, 0, 0, 0, 0, 0];
    for (const F of rowsOf(M, flt)) {
      const rr = vr(F, cm);
      q += vq(F, cm);
      r += rr;
      if (rr > 0 && !F.isOther) { skus.add(F.sku); parents.add(F.parent); }
      for (let i = 0; i < 6; i++) ch[i] += F.c[i];
    }
    return { q, r, nSku: skus.size, nParent: parents.size, ch, days: periodDays(M, flt.from, flt.to), partial: periodHasPartial(M, flt.from, flt.to) };
  }

  /** Chuỗi theo tháng cho mọi tháng có dữ liệu (không áp khoảng từ-đến) */
  function series(M, flt) {
    const cm = flt.cm == null ? ALL_CH : flt.cm;
    return M.months.map((m) => {
      let q = 0, r = 0;
      const ch = [0, 0, 0, 0, 0, 0];
      for (const F of M.byMonth[m]) {
        if (flt.groups && !flt.groups.has(F.group)) continue;
        if (flt.parent && F.parent !== flt.parent) continue;
        q += vq(F, cm);
        r += vr(F, cm);
        for (let i = 0; i < 6; i++) ch[i] += F.c[i];
      }
      const inf = M.info[m];
      return { m, q, r, ch, days: inf.days, partial: inf.partial, perDay: inf.days ? r / inf.days : 0 };
    });
  }

  /** Gom theo khóa; trả mảng đã tính */
  function groupBy(M, flt, keyFn) {
    const cm = flt.cm == null ? ALL_CH : flt.cm;
    const map = new Map();
    for (const F of rowsOf(M, flt)) {
      const k = keyFn(F);
      let o = map.get(k);
      if (!o) map.set(k, (o = { key: k, q: 0, r: 0, ch: [0, 0, 0, 0, 0, 0], skus: new Set(), byMonth: {} }));
      const rr = vr(F, cm), qq = vq(F, cm);
      o.q += qq;
      o.r += rr;
      for (let i = 0; i < 6; i++) o.ch[i] += F.c[i];
      o.skus.add(F.sku);
      const bm = (o.byMonth[F.m] = o.byMonth[F.m] || { q: 0, r: 0 });
      bm.q += qq;
      bm.r += rr;
    }
    return [...map.values()];
  }

  /* ---------- kỳ so sánh ---------- */
  function comparePeriod(from, to, mode) {
    const len = diffMonths(from, to) + 1;
    if (mode === 'yoy') return { from: addMonths(from, -12), to: addMonths(to, -12), label: 'cùng kỳ năm trước' };
    if (mode === 'prev') return { from: addMonths(from, -len), to: addMonths(to, -len), label: 'kỳ trước' };
    return null;
  }

  function pct(cur, base) {
    if (!base) return cur ? null : 0;
    return (cur - base) / Math.abs(base);
  }

  /* ---------- ABC ---------- */
  function abc(list, getR) {
    const sorted = [...list].sort((a, b) => getR(b) - getR(a));
    const total = sorted.reduce((a, x) => a + Math.max(0, getR(x)), 0);
    let cum = 0;
    sorted.forEach((x, i) => {
      const r = Math.max(0, getR(x));
      const before = cum;
      cum += r;
      x._rank = i + 1;
      x._cum = total ? cum / total : 0;
      x._class = !total || r <= 0 ? 'C' : before / total < 0.8 ? 'A' : before / total < 0.95 ? 'B' : 'C';
    });
    return sorted;
  }

  /* ---------- Tồn kho & cảnh báo nhập hàng ---------- */
  const SEV = { out: 0, crit: 1, warn: 2, part: 3, ok: 4, over: 5, slow: 6, low: 7 };
  const STATUS = {
    out: { label: 'Hết hàng', cls: 'st-out' },
    crit: { label: 'Nhập gấp', cls: 'st-crit' },
    warn: { label: 'Sắp cần nhập', cls: 'st-warn' },
    part: { label: 'Thiếu vài màu/size', cls: 'st-part' },
    ok: { label: 'Đủ hàng', cls: 'st-ok' },
    over: { label: 'Tồn dư', cls: 'st-over' },
    slow: { label: 'Không bán', cls: 'st-slow' },
    low: { label: 'Bán ít', cls: 'st-low' },
  };

  /** cm: kênh dùng để tính tốc độ bán (7 = tất cả). Tồn kho là tồn chung, không tách theo kênh. */
  function restock(M, st, cm) {
    cm = cm || ALL_CH;
    const inv = M.inv;
    if (!inv || !inv.asOf || !inv.rows.length) return null;
    // cửa sổ bán: N tháng cuối có dữ liệu
    const n = Math.max(1, st.velMonths | 0);
    const wMonths = M.months.slice(-n);
    const wFrom = wMonths[0], wTo = wMonths[wMonths.length - 1];
    let wDays = 0;
    for (const m of wMonths) wDays += M.info[m].days;
    wDays = Math.max(1, wDays);
    const soldSku = {};
    const revSku = {};
    for (const m of wMonths) for (const F of M.byMonth[m]) {
      soldSku[F.sku] = (soldSku[F.sku] || 0) + vq(F, cm);
      revSku[F.sku] = (revSku[F.sku] || 0) + vr(F, cm);
    }
    // số lượng bán 1 / 3 / 6 tháng gần nhất (theo kênh đang chọn) để xem xu hướng
    const WIN = [1, 3, 6];
    const winSold = {}, winDays = {};
    for (const w of WIN) {
      const ms = M.months.slice(-w);
      winDays[w] = Math.max(1, ms.reduce((a, m) => a + M.info[m].days, 0));
      const o = (winSold[w] = {});
      for (const m of ms) for (const F of M.byMonth[m]) o[F.sku] = (o[F.sku] || 0) + vq(F, cm);
    }
    // lần bán gần nhất của từng mã cha (toàn lịch sử)
    const lastSale = {};
    for (const m of M.months) for (const F of M.byMonth[m]) if (F.q > 0) lastSale[F.parent] = m;

    const rows = inv.rows;
    const skuSet = new Set(rows.map((r) => r[0]));
    const hasKid = new Set();
    for (const r of rows) if (r[0].includes('-')) hasKid.add(r[0].split('-')[0]);
    const parentRow = {};
    for (const r of rows) if (!r[0].includes('-')) parentRow[r[0]] = r;

    const P = {};
    const mkP = (code) =>
      (P[code] = P[code] || {
        code, name: (parentRow[code] && parentRow[code][1]) || (M.parents[code] && M.parents[code].name) || code,
        group: (parentRow[code] && parentRow[code][3]) || (M.parents[code] && M.parents[code].group) || '',
        kids: [], stock: 0, value: 0, transit: 0, incoming: 0, sold: 0, rev: 0, supplier: '', inInv: true,
      });
    for (const r of rows) {
      const isParentRow = !r[0].includes('-') && hasKid.has(r[0]);
      if (isParentRow) { mkP(r[0]); continue; }
      const code = r[0].split('-')[0];
      const p = mkP(code);
      const sold = soldSku[r[0]] || 0;
      p.kids.push({
        sku: r[0], name: r[1], stock: r[10], value: r[11], transit: r[12], incoming: r[14],
        sold, rev: revSku[r[0]] || 0, supplier: r[16] || '', inSales: sold !== 0 || (revSku[r[0]] || 0) !== 0,
        opening: r[4], inQ: r[6], outQ: r[8],
      });
      if (r[16] && !p.supplier) p.supplier = r[16];
    }
    // biến thể có bán nhưng không có trong file tồn (cùng mã cha có trong tồn) -> coi tồn 0, đánh dấu
    for (const sku of Object.keys(soldSku)) {
      if (skuSet.has(sku)) continue;
      const code = M.prod[sku] ? M.prod[sku].parent : sku.split('-')[0];
      if (!P[code]) continue;
      if (soldSku[sku] <= 0) continue;
      P[code].kids.push({
        sku, name: M.prod[sku] ? M.prod[sku].name : sku, stock: 0, value: 0, transit: 0, incoming: 0,
        sold: soldSku[sku], rev: revSku[sku] || 0, supplier: '', inSales: true, missingInInv: true,
      });
    }

    const lead = st.leadDays, cover = st.coverDays;
    const list = [];
    for (const code of Object.keys(P)) {
      const p = P[code];
      if (!p.kids.length) continue;
      let nAlert = 0, sug = 0, sugVal = 0, outV = 0, uncV = 0, alertV = 0, sellV = 0, nSell = 0;
      for (const k of p.kids) {
        k.s = WIN.map((w) => winSold[w][k.sku] || 0);
        k.v = k.sold > 0 ? k.sold / wDays : 0;
        k.cover = k.v > 0 ? k.stock / k.v : k.stock > 0 ? Infinity : 0;
        k.need = Math.max(0, Math.ceil(k.v * (lead + cover) - k.stock));
        k.unitCost = k.stock > 0 ? k.value / k.stock : 0;
        if (k.v <= 0) k.status = k.stock > 0 ? 'slow' : 'low';
        else if (k.stock <= 0) k.status = 'out';
        else if (k.cover < lead) k.status = 'crit';
        else if (k.cover < lead + cover) k.status = 'warn';
        else if (k.cover > st.overDays) k.status = 'over';
        else k.status = 'ok';
        k.stockoutDate = k.v > 0 && k.stock > 0 ? addDays(inv.asOf, Math.floor(k.cover)) : null;
        p.stock += k.stock; p.value += k.value; p.transit += k.transit; p.incoming += k.incoming;
        p.sold += k.sold; p.rev += k.rev;
      }
      p.s = WIN.map((w, i) => p.kids.reduce((a, k) => a + k.s[i], 0));
      p.unitCostAvg = p.stock > 0 ? p.value / p.stock : 0;
      p.v = p.sold > 0 ? p.sold / wDays : 0;
      p.cover = p.v > 0 ? p.stock / p.v : p.stock > 0 ? Infinity : 0;
      const gated = p.sold >= st.minSold;
      for (const k of p.kids) {
        if ((!gated || k.sold < st.minSoldKid) && (k.status === 'out' || k.status === 'crit' || k.status === 'warn')) k.status = 'low';
        if (k.status === 'out' || k.status === 'crit' || k.status === 'warn') {
          nAlert++;
          sug += k.need;
          sugVal += k.need * (k.unitCost || p.unitCostAvg);
        }
        // tỷ trọng nhu cầu (theo tốc độ bán) nằm ở các biến thể thiếu hàng
        if (gated && k.v > 0 && k.sold >= st.minSoldKid) {
          sellV += k.v; nSell++;
          if (k.status === 'out') outV += k.v;
          if (k.status === 'out' || k.status === 'crit') uncV += k.v;
          if (k.status === 'out' || k.status === 'crit' || k.status === 'warn') alertV += k.v;
        }
      }
      p.kids.forEach((k) => { if (k.status !== 'out' && k.status !== 'crit' && k.status !== 'warn') k.need = 0; });
      // Mã cha khẩn cấp khi PHẦN LỚN nhu cầu bị thiếu, không phải chỉ vì có 1 màu hết
      const sh = sellV > 0 ? { out: outV / sellV, unc: uncV / sellV, alert: alertV / sellV } : { out: 0, unc: 0, alert: 0 };
      if (nAlert) {
        if (p.stock <= 0 || sh.out >= 0.5) p.status = 'out';
        else if (sh.unc >= 0.5) p.status = 'crit';
        else if (sh.unc >= 0.25 || sh.alert >= 0.5) p.status = 'warn';
        else p.status = 'part';
      }
      else if (p.v <= 0) p.status = p.stock > 0 ? 'slow' : 'low';
      else if (!gated) p.status = 'low';
      else if (p.cover > st.overDays) p.status = 'over';
      else p.status = 'ok';
      p.nAlert = nAlert; p.share = sh; p.nSell = nSell;
      p.sug = sug;
      p.sugValue = sugVal;
      p.lastSale = lastSale[code] || null;
      p.stockoutDate = p.v > 0 && p.stock > 0 ? addDays(inv.asOf, Math.floor(p.cover)) : null;
      p.kids.sort((a, b) => b.sold - a.sold || b.stock - a.stock);
      list.push(p);
    }
    abc(list, (x) => x.rev);
    // bán có doanh thu nhưng không có trong tồn (mã cha không xuất hiện trong file tồn)
    const missing = {};
    for (const sku of Object.keys(soldSku)) {
      const p = M.prod[sku];
      if (!p || p.isOther) continue;
      if (P[p.parent] || skuSet.has(sku)) continue;
      if (soldSku[sku] <= 0 && !(revSku[sku] > 0)) continue;
      const m = (missing[p.parent] = missing[p.parent] || { code: p.parent, name: M.parents[p.parent] ? M.parents[p.parent].name : p.parent, group: p.group, sold: 0, rev: 0, skus: 0, s: [0, 0, 0] });
      WIN.forEach((w, i) => { m.s[i] += winSold[w][sku] || 0; });
      m.sold += soldSku[sku]; m.rev += revSku[sku] || 0; m.skus++;
    }
    const missingList = Object.values(missing).sort((a, b) => b.rev - a.rev);

    const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
    const kpi = {
      asOf: inv.asOf, window: { from: wFrom, to: wTo, days: wDays },
      stock: sum(list, (p) => p.stock), value: sum(list, (p) => p.value),
      nParents: list.filter((p) => p.stock > 0).length,
      byStatus: {},
      sugQty: sum(list, (p) => p.sug), sugValue: sum(list, (p) => p.sugValue),
      v: sum(list, (p) => p.v),
    };
    for (const s of Object.keys(STATUS)) kpi.byStatus[s] = list.filter((p) => p.status === s).length;
    kpi.coverAll = kpi.v > 0 ? kpi.stock / kpi.v : null;
    return { list, kpi, missingList, cm, wins: WIN.map((w) => ({ n: w, days: winDays[w] })), st: Object.assign({}, st) };
  }

  SD.calc = {
    ALL_CH, OTHER_GROUP, VAT, NET_FROM, buildModel, rowsOf, totals, series, groupBy, comparePeriod, pct, abc, restock, STATUS, SEV,
    addMonths, monthsBetween, diffMonths, periodDays, periodHasPartial, periodMissing, vq, vr, dIM, addDays, deriveParentName,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.calc;
})(typeof window !== 'undefined' ? window : globalThis);
