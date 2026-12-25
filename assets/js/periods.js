/* Các kỳ chọn nhanh trong ô "Kỳ" (không đụng giao diện; test ở tests/periods.test.mjs).
   Tính theo ngày hôm nay thật: "Tháng này" là tháng theo lịch, "Tháng 5" là tháng 5 của năm nay. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  const DAILY = ['today', 'yesterday', 'week', 'lastweek']; // cần dữ liệu từng ngày
  const MONTHLY = ['month', 'lastmonth', 'quarter', 'lastquarter', 'year', 'lyear', ...Array.from({ length: 12 }, (_, i) => 'm' + (i + 1))];
  const LABELS = {
    today: 'Hôm nay', yesterday: 'Hôm qua', week: 'Tuần này', lastweek: 'Tuần trước', month: 'Tháng này', lastmonth: 'Tháng trước',
    quarter: 'Quý này', lastquarter: 'Quý trước', year: 'Năm nay', lyear: 'Năm trước',
  };
  const LIST = [...DAILY, ...MONTHLY].map((k) => [k, LABELS[k] || 'Tháng ' + k.slice(1)]);

  const iso = (d) => d.toISOString().slice(0, 10);
  const at = (y, m, d) => new Date(Date.UTC(y, m, d)); // m tính từ 0, tràn thì tự sang năm khác
  /** ngày hôm nay theo giờ của máy */
  const today = () => { const d = new Date(); return iso(at(d.getFullYear(), d.getMonth(), d.getDate())); };

  /** { from, to } dạng yyyy-mm-dd, cả hai đầu đều tính; null nếu khóa không phải kỳ chọn nhanh */
  function range(key, now = today()) {
    const [y, m, d] = now.split('-').map(Number);
    const M = m - 1;
    const monday = d - ((at(y, M, d).getUTCDay() + 6) % 7);
    const q = M - (M % 3);
    const days = (a, b) => ({ from: iso(a), to: iso(b) });
    const months = (year, first, count) => days(at(year, first, 1), at(year, first + count, 0));
    if (key === 'today') return days(at(y, M, d), at(y, M, d));
    if (key === 'yesterday') return days(at(y, M, d - 1), at(y, M, d - 1));
    if (key === 'week') return days(at(y, M, monday), at(y, M, monday + 6));
    if (key === 'lastweek') return days(at(y, M, monday - 7), at(y, M, monday - 1));
    if (key === 'month') return months(y, M, 1);
    if (key === 'lastmonth') return months(y, M - 1, 1);
    if (key === 'quarter') return months(y, q, 3);
    if (key === 'lastquarter') return months(y, q - 3, 3);
    if (key === 'year') return months(y, 0, 12);
    if (key === 'lyear') return months(y - 1, 0, 12);
    const n = /^m(\d+)$/.exec(key);
    return n ? months(y, Number(n[1]) - 1, 1) : null;
  }

  /** các tháng đang có dữ liệu ('yyyy-mm') nằm trong một kỳ theo tháng; [] nếu kỳ đó không có hoặc không tính theo tháng */
  function monthsIn(key, have, now) {
    if (!MONTHLY.includes(key)) return [];
    const r = range(key, now);
    return have.filter((m) => m >= r.from.slice(0, 7) && m <= r.to.slice(0, 7));
  }

  SD.periods = { DAILY, MONTHLY, LIST, today, range, monthsIn };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.periods;
})(typeof window !== 'undefined' ? window : globalThis);
