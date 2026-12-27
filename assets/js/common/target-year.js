/* Mục tiêu cả năm và đánh giá tiến độ (không đụng DOM, test ở tests/target-year.test.mjs).
   ser = { 'YYYY-MM': doanh thu chưa VAT } chỉ gồm tháng đã đủ ngày.
   Cách tính: nền = 12 tháng đủ ngày gần nhất; đà = 3 tháng cuối so cùng 3 tháng năm trước (chặn trong khoảng BOUND);
   ba mức = đà × 0,95 · 1 · 1,1; chia xuống tháng theo tỷ trọng mùa vụ. Thử ngược 2025 và 2026 (27/12/2026): sát hơn
   cách lấy phân vị 12 tháng cũ, và ba mức không còn trùng nhau. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const TG = SD.target;
  const BOUND = [0.85, 1.25];
  const STEP = { safe: 0.95, mid: 1, push: 1.1 };
  const ASSUMED = { safe: 1, mid: 1.05, push: 1.1 }; // khi chưa đủ 6 tháng so được cùng kỳ
  const LEVELS = [['safe', 'Chắc chắn'], ['mid', 'Cân bằng'], ['push', 'Thách thức']];
  const sum = (list) => list.reduce((a, x) => a + x, 0);
  const clamp = (v) => Math.min(BOUND[1], Math.max(BOUND[0], v));
  const roundM = (v) => Math.round(v / 1e6) * 1e6;
  const key = (year, i) => `${year}-${String(i + 1).padStart(2, '0')}`;

  /* tỷ trọng 12 tháng (cộng lại bằng 1): trung bình của 12 tháng gần nhất và chỉ số mùa các năm đủ (nếu có) */
  function shares(ser, last, year) {
    const by = new Map(last.map((m) => [Number(m.slice(5)) - 1, ser[m]]));
    if (by.size < 12) {
      const days = Array.from({ length: 12 }, (_, i) => TG.dim(key(year, i)));
      return { list: days.map((d) => d / sum(days)), from: 'even' };
    }
    const all = sum([...by.values()]);
    const recent = Array.from({ length: 12 }, (_, i) => by.get(i) / all);
    const s = TG.season(ser, `${year}-01`);
    return s ? { list: recent.map((v, i) => (v + s.idx[i] / 12) / 2), from: 'season', years: s.years } : { list: recent, from: 'last' };
  }

  /* đề xuất cho năm year. Trả null nếu chưa có tháng đủ ngày nào */
  function yearPlan(ser, year) {
    const last = Object.keys(ser).filter((m) => m < `${year}-01`).sort().slice(-12);
    if (!last.length) return null;
    const total = sum(last.map((m) => ser[m]));
    const base = last.length === 12 ? total : (total / last.length) * 12;
    const recent = last.slice(-3);
    const now = sum(recent.map((m) => ser[m])), then = sum(recent.map((m) => ser[TG.back(m, 12)] || 0));
    const enough = recent.length === 3 && recent.every((m) => ser[TG.back(m, 12)] > 0);
    const momentum = enough ? now / then : null;
    const share = shares(ser, last, year);
    const levels = LEVELS.map(([k, name]) => {
      const raw = enough ? momentum * STEP[k] : ASSUMED[k];
      const factor = enough ? clamp(momentum) * STEP[k] : ASSUMED[k];
      const months = share.list.map((s) => roundM(base * factor * s));
      return { key: k, name, raw, factor, months, total: sum(months) };
    });
    return { year, last, base, annualized: last.length < 12, recent, momentum, assumed: !enough, share, levels };
  }

  const GRADES = [[1, 'Đạt', 'ok'], [TG.LIMITS.pace, 'Gần đạt', 'near'], [0, 'Chưa đạt', 'bad']];
  const grade = (ratio) => (ratio === null || !isFinite(ratio) ? null : GRADES.find(([min]) => ratio >= min));

  /* months: [{ target, actual, state: 'past' | 'now' | 'future', share }]; share = phần tháng đang chạy đã qua.
     actual = mọi tháng; % đạt, dự phóng, cần mỗi tháng chỉ tính những tháng có mục tiêu. Dự phóng: phần còn lại đạt đúng nhịp đang có */
  function summary(months) {
    const has = months.filter((x) => x.target > 0);
    const target = sum(has.map((x) => x.target));
    const actual = sum(months.map((x) => x.actual || 0));
    const reached = sum(has.map((x) => x.actual || 0));
    const part = (x) => (x.state === 'past' ? 1 : x.state === 'now' ? x.share : 0);
    const counted = has.filter((x) => part(x) > 0 && x.actual !== null);
    const expected = sum(counted.map((x) => x.target * part(x)));
    const ratio = expected ? sum(counted.map((x) => x.actual)) / expected : null;
    const rest = sum(has.map((x) => x.target * (1 - part(x))));
    const left = has.filter((x) => x.state !== 'past').length;
    return {
      target, actual, expected, ratio, set: has.length,
      reached, done: target ? reached / target : null,
      forecast: ratio === null ? null : reached + rest * ratio,
      perMonth: left && target ? Math.max(0, target - reached) / left : null, left,
    };
  }

  /* ---------- lưu: SUNDAY = tổng 3 cửa hàng, và nhật ký ----------
     targets.json: tháng → { off, kg, onl, mo, sd, … }; 'log:<mã>' = { at, by, note, c: [[tháng, khóa, trước, sau]] } */
  const CHANNELS = ['off', 'kg', 'onl'];
  const LOGGED = [...CHANNELS, 'sd', 'mo'];

  /* đủ mục tiêu cả 3 cửa hàng thì SUNDAY là tổng của chúng */
  const deriveSd = (record) => (CHANNELS.every((k) => record[k] > 0) ? Object.assign(record, { sd: sum(CHANNELS.map((k) => record[k])) }) : record);

  /* dòng nhật ký cho một lần lưu; null nếu không số mục tiêu nào đổi */
  function changeLog(items, changes, meta) {
    const c = [];
    for (const [month, record] of Object.entries(changes)) {
      if (!/^\d{4}-\d{2}$/.test(month)) continue;
      for (const k of LOGGED) {
        const before = (items[month] || {})[k] || null;
        const after = (record || {})[k] || null;
        if (before !== after) c.push([month, k, before, after]);
      }
    }
    return c.length ? Object.assign({ c }, meta) : null;
  }

  Object.assign(TG, { BOUND, yearPlan, summary, grade, deriveSd, changeLog });
  if (typeof module !== 'undefined' && module.exports) module.exports = TG;
})(typeof window !== 'undefined' ? window : globalThis);
