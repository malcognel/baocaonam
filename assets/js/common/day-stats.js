/* Phép tính trên chuỗi số theo ngày (không dùng DOM, có test): trung bình trượt, ngày đông hay vắng, giờ bình thường.
   series: [{ d: 'YYYY-MM-DD', v: số, partial: chưa hết ngày }], xếp theo ngày tăng dần */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  const DAY = 86400000;
  const shift = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
  const avg = (list) => (list.length ? list.reduce((a, x) => a + x, 0) / list.length : null);

  /* n ngày liền trước (hoặc tính cả) ngày d, chỉ lấy ngày đã hết */
  function span(by, d, n, withSelf) {
    const out = [];
    for (let i = withSelf ? 0 : 1; out.length < n && i < (withSelf ? n : n + 1); i++) {
      const x = by.get(shift(d, -i));
      if (x && !x.partial) out.push(x.v);
    }
    return out;
  }
  const index = (series) => new Map(series.map((x) => [x.d, x]));

  /* trung bình trượt n ngày tính cả ngày đó; thiếu quá nửa số ngày thì null */
  function rolling(series, dates, n) {
    const by = index(series);
    return dates.map((d) => {
      const list = span(by, d, n, true);
      return list.length > n / 2 ? avg(list) : null;
    });
  }

  /* so ngày d với 28 ngày trước: 'high' thuộc 25% cao nhất, 'low' thuộc 25% thấp nhất, 'mid'; dưới 14 ngày thì null */
  function level(series, d) {
    const by = index(series);
    const cur = by.get(d);
    const before = span(by, d, 28).sort((a, b) => a - b);
    if (!cur || cur.partial || before.length < 14) return null;
    const at = (q) => before[Math.round(q * (before.length - 1))];
    return cur.v >= at(0.75) && cur.v > at(0.5) ? 'high' : cur.v <= at(0.25) && cur.v < at(0.5) ? 'low' : 'mid';
  }

  /* tổng n ngày kết thúc ở d; thiếu ngày nào thì null để không so hai khoảng lệch nhau */
  function total(series, d, n) {
    const list = span(index(series), d, n, true);
    return list.length === n ? list.reduce((a, x) => a + x, 0) : null;
  }

  /* giờ bình thường: trung bình mỗi giờ của các ngày có giờ. days: [{ giờ: [hóa đơn, doanh thu] } | null] */
  function meanHours(days) {
    const list = days.filter((x) => x && Object.keys(x).length);
    const out = {};
    for (const h of list) for (const [hh, [n, r]] of Object.entries(h)) {
      const t = out[hh] || (out[hh] = [0, 0]);
      t[0] += n / list.length;
      t[1] += r / list.length;
    }
    return { days: list.length, hours: out };
  }

  /* ngày mở sẵn của tab Theo ngày: hôm nay; hôm nay chưa có số thì ngày gần nhất có số. has(x): ngày có số */
  function current(days, today, has) {
    const list = days.filter((x) => x.d <= today && has(x));
    return (list[list.length - 1] || days[days.length - 1] || {}).d || null;
  }

  SD.dayStats = { current, shift, rolling, level, total, meanHours, LEVEL: { high: 'Đông', mid: 'Bình thường', low: 'Vắng' } };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.dayStats;
})(typeof window !== 'undefined' ? window : globalThis);
