/* So cùng số ngày: tháng đang xem chưa hết thì tháng đối chiếu cũng chỉ tính từ ngày 1 đến cùng ngày đó, ngày chưa hết bỏ ra.
   Không tự cộng số: chỉ cắt dữ liệu (sales, mom) để mô hình sẵn có cộng lại. build, span không dùng DOM (có test) */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  const DAY = 86400000;
  const pad = (n) => String(n).padStart(2, '0');
  const shift = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
  const localDate = (at) => { const d = new Date(at); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const dim = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
  const end = (m) => `${m}-${pad(dim(m))}`;
  const first = (m) => m + '-01';

  /* 1–26/12, 01/10–26/12; năm chỉ ghi khi hai kỳ khác năm */
  function span(from, to, year) {
    const dm = (iso) => `${+iso.slice(8, 10)}/${+iso.slice(5, 7)}`;
    const head = from.slice(0, 7) === to.slice(0, 7) ? String(+from.slice(8, 10)) : dm(from);
    return `${head}–${dm(to)}${year ? '/' + to.slice(2, 4) : ''}`;
  }

  /* ngày cuối đã hết của tháng m mà mọi nguồn cần đều có số; chưa có thì null */
  function cutDate(sales, mom, today, m, need) {
    const list = [shift(today, -1), end(m)];
    if (need.sd) {
      const mo = sales.months[m];
      if (!mo || !mo.days) return null;
      list.push(mo.cover.to);
      if (mo.at) list.push(shift(localDate(mo.at), -1));
    }
    if (need.mo) {
      if (!mom || !Object.keys(mom.days).some((d) => d.startsWith(m))) return null;
      if (mom.updatedAt) list.push(shift(localDate(mom.updatedAt), -1));
    }
    const d = list.reduce((a, b) => (b < a ? b : a));
    return d >= first(m) ? d : null;
  }

  /* một tháng doanh thu SUNDAY chỉ còn đến ngày to (và từ ngày from nếu có), cộng lại từ số theo ngày */
  function trim(mo, to, from) {
    const by = new Map(), days = {};
    for (const [d, e] of Object.entries(mo.days)) {
      if (d > to || (from && d < from)) continue;
      days[d] = e;
      for (const r of e.rows) {
        const t = by.get(r[0]);
        if (t) for (let i = 1; i < r.length; i++) t[i] += r[i];
        else by.set(r[0], r.slice());
      }
    }
    return Object.assign({}, mo, { cover: { from: from || first(to.slice(0, 7)), to }, rows: [...by.values()], days }, from ? { from } : null);
  }

  /* data { sales, mom, today }; cur, base: các tháng xếp theo cặp; need { sd, mo }.
     sales trả về chỉ gồm các tháng của hai kỳ. null: tháng cuối đã hết hoặc thiếu số theo ngày */
  function build({ sales, mom, today }, cur, base, need) {
    if (!cur.length || cur.length !== base.length || !(need.sd || need.mo)) return null;
    const m = cur[cur.length - 1], bm = base[base.length - 1];
    const to = cutDate(sales, mom, today, m, need);
    if (!to || to >= end(m)) return null;
    const baseTo = `${bm}-${pad(Math.min(+to.slice(8, 10), dim(bm)))}`;
    if (need.sd) {
      const b = sales.months[bm];
      if (base.some((x) => !sales.months[x]) || !b.days || b.cover.from > first(bm) || b.cover.to < baseTo) return null;
    }
    if (need.mo) {
      const keys = Object.keys(mom.days).sort();
      if (keys[0] > first(base[0]) || base.some((x) => !keys.some((d) => d.startsWith(x)))) return null;
    }
    const months = {};
    for (const x of [...base, ...cur]) if (sales.months[x]) months[x] = sales.months[x];
    if (need.sd) { months[m] = trim(months[m], to); months[bm] = trim(months[bm], baseTo); }
    const late = (d) => (d.startsWith(m) && d > to) || (d.startsWith(bm) && d > baseTo);
    const year = m.slice(0, 4) !== bm.slice(0, 4);
    const label = span(first(cur[0]), to, year), baseLabel = span(first(base[0]), baseTo, year);
    return {
      sales: Object.assign({}, sales, { months }),
      mom: mom ? Object.assign({}, mom, { days: Object.fromEntries(Object.entries(mom.days).filter(([d]) => !late(d))) }) : null,
      to, baseTo, label, baseLabel,
      note: `Chỉ so ${label} với ${baseLabel}, không tính ngày chưa hết, nên số trong bảng so có thể nhỏ hơn tổng ở đầu popup.`,
    };
  }

  /* bản cho trình duyệt: kèm mô hình SUNDAY dựng lại từ dữ liệu đã cắt */
  function of(S, cur, base, need) {
    const cut = build({ sales: S.sales, mom: S.mom, today: SD.tday.today() }, cur, base, need);
    return cut && Object.assign(cut, { M: SD.calc.buildModel(cut.sales, S.inv) });
  }

  SD.sameDays = { build, of, span, trim };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.sameDays;
})(typeof window !== 'undefined' ? window : globalThis);
