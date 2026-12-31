/* Lấy số cho phần mục tiêu từ dữ liệu đang có: chuỗi tháng đủ ngày, tháng đang chạy, từng ngày moments. Luôn chưa VAT, kể cả khi đang bật Gồm VAT (chỉ lúc hiện mới đổi). */
(function () {
  'use strict';
  const SD = window.SD;
  const TG = SD.target;
  const T = SD.total;

  /* sd = cả SUNDAY; off, kg, onl = từng cửa hàng của SUNDAY */
  const SOURCES = Object.assign({ sd: { name: 'SUNDAY', keys: T.CHAN.map((c) => c.k) } },
    Object.fromEntries(T.CHAN.map((c) => [c.k, { name: c.name, keys: [c.k] }])), { mo: { name: 'moments', keys: [T.MOM.k] } });

  /* S.M dựng theo công tắc VAT (S.M.k) nên số SUNDAY phải chia lại; moments đọc thẳng số chưa VAT */
  function row(S, src, m) {
    const r = SD.vat.base(() => T.monthRow(S, m, { src: new Set(SOURCES[src].keys), groups: null }));
    const k = src === 'mo' ? 1 : S.M.k || 1;
    if (k !== 1 && r[src]) r[src] = { x: r[src].x / k };
    return r;
  }
  const momDates = (S) => (S.mom ? Object.keys(S.mom.days).sort() : []);
  /* từng ngày moments trước hôm nay: x = chưa VAT, r = gồm VAT, a = tiền hàng, disc = giảm giá */
  function momDay(S, k) {
    const out = { x: 0, r: 0, a: 0, disc: 0 };
    for (const b of Object.values(S.mom.days[k].b || {})) { out.x += b.amt - b.disc; out.r += b.tot || 0; out.a += b.amt; out.disc += b.disc; }
    return out;
  }
  const momMonth = (S, m, today) => momDates(S).filter((k) => k.slice(0, 7) === m && k < today);

  const months = (S, src) => (src !== 'mo' ? S.M.months : [...new Set(momDates(S).map((k) => k.slice(0, 7)))]).slice().sort();

  /* các tháng đã đủ ngày. moments được thiếu tối đa 3 ngày nghỉ. Cửa hàng SUNDAY không bán gì trong một tháng đủ ngày thì tháng đó là 0 */
  function series(S, src, today = SD.periods.today()) {
    const out = {};
    for (const m of months(S, src)) {
      const r = row(S, src, m), v = r[src];
      const days = src === 'mo' ? r.moDays : r.sdDays;
      // moments có số cả hôm nay: tháng đang chạy chưa hết dù đã đủ số ngày
      const full = src !== 'mo' ? days >= TG.dim(m) : m < today.slice(0, 7) && days >= TG.dim(m) - 3;
      if (!full) continue;
      if (v && v.x > 0) out[m] = v.x;
      else if (src !== 'mo' && Object.keys(out).length) out[m] = 0;
    }
    return out;
  }

  /* tháng mới nhất có số của nguồn này, tính đến hôm qua */
  function latest(S, src, today = SD.periods.today()) {
    const list = src !== 'mo' ? months(S, src) : momDates(S).filter((k) => k < today).map((k) => k.slice(0, 7));
    return list[list.length - 1] || null;
  }

  /* đã đạt đến ngày nào trong tháng m; tháng chưa có số thì 0 */
  function progress(S, src, m, today = SD.periods.today()) {
    if (src !== 'mo') {
      const info = S.M.info[m], r = info ? row(S, src, m) : null;
      if (!r || !r[src]) return { actual: 0, day: 0 };
      return { actual: r[src].x, day: info.partial ? Number(info.cover.to.slice(8)) : TG.dim(m) };
    }
    const days = momMonth(S, m, today);
    return { actual: days.reduce((a, k) => a + momDay(S, k).x, 0), day: days.length ? Number(days[days.length - 1].slice(8)) : 0 };
  }

  /* doanh thu từng ngày của cùng tháng năm trước (chỉ moments có số theo ngày) */
  function lastYearDays(S, src, m) {
    if (src !== 'mo') return null;
    return Object.fromEntries(momMonth(S, TG.back(m, 12), '9999').map((k) => [k, momDay(S, k).x]));
  }

  /* moments: ngày trọn mới nhất so 4 ngày cùng thứ, và tỷ lệ giảm giá của tháng đến hôm qua */
  function momChecks(S, m, today = SD.periods.today()) {
    const all = momDates(S).filter((k) => k < today);
    if (!all.length) return {};
    const date = all[all.length - 1];
    const totals = Object.fromEntries(all.slice(-40).map((k) => [k, momDay(S, k).x]));
    const sums = momMonth(S, m, today).reduce((t, k) => { const d = momDay(S, k); return { a: t.a + d.a, disc: t.disc + d.disc }; }, { a: 0, disc: 0 });
    const day = TG.weekday(totals, date);
    return { date, day, promo: sums.a ? sums.disc / sums.a : null };
  }

  Object.assign(TG, { SOURCES, series, latest, progress, lastYearDays, momChecks });
})();
