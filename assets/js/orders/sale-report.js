/* Số báo cáo theo kỳ sale và theo chương trình (không đụng giao diện; test ở tests/sales-period.test.mjs). */
(function (root) {
  'use strict';
  const NS = root.SD.orders;
  const S = NS.sales;

  const days = (from, to) => (from > to ? 0 : Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1);

  /* lines: dòng hàng đã lọc kênh, trạng thái (mọi ngày); last: ngày có đơn mới nhất. Trả một dòng mỗi kỳ, cũ trước.
     loose: đơn trong khoảng ngày của kỳ mà chưa chọn kỳ nào. delta: doanh thu mỗi ngày so kỳ liền trước có đơn */
  S.report = (lines, edits, last) => {
    const all = S.list(edits);
    const known = new Set(all.map((s) => s.id));
    const by = new Map(all.map((s) => [s.id, []]));
    const free = [];
    for (const l of lines) { const id = S.idOf(edits, l.key); if (known.has(id)) by.get(id).push(l); else free.push(l); }
    let before = null;
    return all.map((s) => {
      const ls = by.get(s.id);
      const m = NS.analysis.measure(ls);
      const span = days(s.from, last && s.to > last ? last : s.to);
      const within = NS.analysis.measure(ls.filter((l) => !S.outside(s, l.d))); // đơn gắn ngoài ngày không đội số mỗi ngày
      const perDay = within.orders && span ? within.net / span : null;
      const loose = NS.analysis.orderKeys(free.filter((l) => l.d >= s.from && l.d <= s.to)).length;
      const row = Object.assign({}, s, m, { days: span, perDay, loose, keys: NS.analysis.orderKeys(ls), delta: perDay && before ? perDay / before - 1 : null });
      if (perDay) before = perDay;
      return row;
    });
  };

  /* số của từng chương trình trong một kỳ; một đơn nhiều chương trình thì tính ở mỗi chương trình.
     none: đơn của kỳ chưa chọn chương trình nào */
  S.promoReport = (lines, edits, sale) => {
    const mine = lines.filter((l) => S.idOf(edits, l.key) === sale);
    const all = S.promos(edits, sale);
    const chosen = new Map(mine.map((l) => [l.key, S.promosOf(edits, l.key, all).map((x) => x.id)]));
    const rows = all.map((x) => {
      const ls = mine.filter((l) => chosen.get(l.key).includes(x.id));
      return Object.assign({}, x, NS.analysis.measure(ls), { keys: NS.analysis.orderKeys(ls) });
    });
    return { rows, none: NS.analysis.orderKeys(mine.filter((l) => !chosen.get(l.key).length)).length };
  };

  /* báo cáo theo chương trình, tính trên các kỳ trong sales. every: kể cả chương trình chưa gắn kỳ nào (trang danh mục).
     Đơn nhiều chương trình thì tính ở mỗi chương trình */
  S.programReport = (lines, edits, sales, every) => {
    const byId = new Map(); // mã chương trình → số liệu gom và các kỳ có nó
    const add = (p) => {
      if (!byId.has(p.id)) byId.set(p.id, { p, sales: new Map(), lines: [] });
      return byId.get(p.id);
    };
    if (every) S.promos(edits).forEach(add);
    for (const s of sales) for (const p of S.promos(edits, s.id)) add(p).sales.set(s.id, s.label);
    for (const l of lines) {
      const pick = S.pickOf(edits, l.key);
      for (const id of new Set(pick.p)) { const g = byId.get(id); if (g && g.sales.has(pick.id)) g.lines.push(l); }
    }
    return [...byId.values()].map((g) => Object.assign({}, g.p, { sales: [...g.sales.values()] }, NS.analysis.measure(g.lines), { keys: NS.analysis.orderKeys(g.lines) }))
      .sort((a, b) => b.net - a.net || a.name.localeCompare(b.name, 'vi'));
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
