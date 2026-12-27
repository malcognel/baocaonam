/* Phần tính mục tiêu tháng: đề xuất theo lịch sử, thử ngược độ tin cậy, nhịp tháng, cảnh báo.
   Không đụng DOM, có test ở tests/target-model.test.mjs.
   ser = { 'YYYY-MM': doanh thu chưa VAT } chỉ gồm các tháng đã đủ ngày. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  const GROWTH = 1.1; // mức tăng của quy tắc "cùng kỳ +10%" đang dùng ở báo cáo ngày
  const LIMITS = { pace: 0.85, day: 0.75, promo: 0.1 }; // ngưỡng cảnh báo, theo báo cáo ngày
  const WINDOW = 12; // số tháng gần nhất dùng để thử ngược
  const MIN_TESTS = 6;

  const back = (m, n) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 - n, 1)).toISOString().slice(0, 7);
  const dim = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
  const sum = (list) => list.reduce((a, x) => a + x, 0);
  const mean = (list) => sum(list) / list.length;

  /* ba tháng đủ ngày gần nhất trước tháng t, mới nhất đứng cuối */
  const last3 = (ser, t) => Object.keys(ser).filter((m) => m < t).sort().slice(-3);

  /* chỉ số mùa vụ từng tháng trong năm (1 = bình thường), tính trên các năm đủ 12 tháng trước t */
  function season(ser, t) {
    const years = [...new Set(Object.keys(ser).map((m) => m.slice(0, 4)))].filter((y) =>
      Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`).every((m) => m < t && ser[m] > 0));
    if (!years.length) return null;
    const idx = Array.from({ length: 12 }, (_, i) => mean(years.map((y) => {
      const all = Array.from({ length: 12 }, (__, k) => ser[`${y}-${String(k + 1).padStart(2, '0')}`]);
      return all[i] / mean(all);
    })));
    return { idx, years };
  }

  /* mỗi cách trả về { value, ...số dùng trong công thức } hoặc null nếu thiếu dữ liệu; chỉ dùng số trước tháng t */
  const METHODS = [
    { key: 'trend', name: 'Cùng kỳ × đà 3 tháng', run(ser, t) {
      const ly = ser[back(t, 12)], cur = last3(ser, t);
      if (!ly || cur.length < 3 || cur.some((m) => !ser[back(m, 12)])) return null;
      const now = sum(cur.map((m) => ser[m])), then = sum(cur.map((m) => ser[back(m, 12)]));
      return { value: ly * (now / then), ly, months: cur, now, then, factor: now / then };
    } },
    { key: 'season', name: 'Mức gần đây × mùa vụ', run(ser, t) {
      const s = season(ser, t), cur = last3(ser, t);
      if (!s || cur.length < 3) return null;
      const level = mean(cur.map((m) => ser[m] / s.idx[Number(m.slice(5)) - 1]));
      const index = s.idx[Number(t.slice(5)) - 1];
      return { value: level * index, level, index, months: cur, years: s.years };
    } },
    { key: 'recent', name: 'Trung bình 3 tháng gần nhất', run(ser, t) {
      const cur = last3(ser, t);
      return cur.length < 3 ? null : { value: mean(cur.map((m) => ser[m])), months: cur };
    } },
    { key: 'growth', name: 'Cùng kỳ +10%', run(ser, t) {
      const ly = ser[back(t, 12)];
      return ly ? { value: ly * GROWTH, ly, factor: GROWTH } : null;
    } },
  ];

  /* thử ngược: với mỗi tháng trong 12 tháng đủ ngày gần nhất, đoán bằng số có trước tháng đó rồi so với thực tế */
  function backtest(method, ser, t) {
    const rows = [];
    for (const m of Object.keys(ser).filter((k) => k < t).sort().slice(-WINDOW)) {
      const p = method.run(ser, m);
      if (p && p.value > 0 && ser[m] > 0) rows.push({ m, guess: p.value, actual: ser[m], ratio: ser[m] / p.value });
    }
    return { rows, n: rows.length, error: rows.length ? mean(rows.map((r) => Math.abs(r.guess - r.actual) / r.actual)) : null,
      hit: rows.filter((r) => r.actual >= r.guess).length };
  }

  function quantile(list, q) {
    const a = list.slice().sort((x, y) => x - y), i = (a.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
    return a[lo] + (a[hi] - a[lo]) * (i - lo);
  }

  const LEVELS = [['safe', 'Chắc chắn', 0.25], ['mid', 'Cân bằng', 0.5], ['push', 'Thách thức', 0.75]];
  const roundM = (v) => Math.round(v / 1e6) * 1e6;

  /* đề xuất cho tháng month. Cách được chọn là cách có sai số thử ngược nhỏ nhất (không tính quy tắc +10% là dự đoán).
     Ba mức lấy từ phân bố thực tế / dự đoán của cách đó: 25%, 50%, 75% */
  function suggest(ser, month) {
    const methods = METHODS.map((d) => {
      const p = d.run(ser, month);
      return p ? Object.assign({ key: d.key, name: d.name }, p, { test: backtest(d, ser, month) }) : null;
    }).filter(Boolean);
    const usable = methods.filter((x) => x.key !== 'growth' && x.test.n >= MIN_TESTS);
    const best = usable.sort((a, b) => a.test.error - b.test.error)[0] || null;
    const ratios = best ? best.test.rows.map((r) => r.ratio) : [];
    const levels = best ? LEVELS.map(([key, name, q]) => {
      const factor = quantile(ratios, q);
      return { key, name, factor, value: roundM(best.value * factor), hit: ratios.filter((r) => r >= factor).length, n: ratios.length };
    }) : [];
    /* một mức bất kỳ: trong các tháng thử ngược, thực tế vượt mức tương đương bao nhiêu lần */
    const chance = (value) => (best ? { hit: ratios.filter((r) => r * best.value >= value).length, n: ratios.length } : null);
    return { methods, best, levels, chance, ly: ser[back(month, 12)] || null };
  }

  /* nhịp tháng. share = phần doanh thu cả tháng thường đạt được đến ngày day: theo ngày của cùng tháng năm trước, không có thì chia đều */
  function pace({ month, target, actual, day, lastYearDays }) {
    const total = dim(month);
    const list = lastYearDays ? Object.entries(lastYearDays) : [];
    const all = sum(list.map(([, v]) => v));
    const byShape = list.length >= total - 3 && all > 0;
    const share = byShape ? sum(list.filter(([d]) => Number(d.slice(8)) <= day).map(([, v]) => v)) / all : day / total;
    return {
      share, byShape, expected: target * share, ratio: target && share ? actual / (target * share) : null,
      done: target ? actual / target : null, forecast: share ? actual / share : null,
      perDay: day < total ? Math.max(0, target - actual) / (total - day) : null, daysLeft: total - day,
    };
  }

  /* một ngày so trung bình 4 ngày cùng thứ liền trước. days = { 'YYYY-MM-DD': doanh thu } */
  function weekday(days, date) {
    const at = (n) => new Date(Date.parse(date + 'T12:00:00Z') - n * 7 * 86400000).toISOString().slice(0, 10);
    const base = [1, 2, 3, 4].map((n) => days[at(n)]).filter((v) => v > 0);
    if (days[date] === undefined || base.length < 3) return null;
    return { value: days[date], base: mean(base), ratio: days[date] / mean(base), n: base.length };
  }

  SD.target = { GROWTH, LIMITS, back, dim, season, quantile, suggest, pace, weekday };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.target;
})(typeof window !== 'undefined' ? window : globalThis);
