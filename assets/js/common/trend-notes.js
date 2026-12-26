/* Phần tính cho hộp rê chuột của trang Xu hướng & mùa vụ: so tháng trước, cùng kỳ, lũy kế, trung bình 12 tháng, lưu ý.
   Không đụng DOM, có test ở tests/trend-notes.test.mjs.
   ser = [{ m: 'YYYY-MM', r, q, days, partial, src?, dayText? }]; metric 'r' | 'd' | 'q'.
   src khác nhau (ví dụ tháng chỉ có SUNDAY và tháng có cả moments) thì không so. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const TET = { 2023: '22/01', 2024: '10/02', 2025: '29/01', 2026: '17/02', 2027: '06/02' };

  const back = (m, n) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 - n, 1)).toISOString().slice(0, 7);
  const dim = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
  const pct = (a, b) => (b ? (a - b) / Math.abs(b) : null);

  function build(ser, metric, noteOf) {
    const by = {};
    ser.forEach((s) => (by[s.m] = s));
    const of = (s) => (metric === 'q' ? s.q : s.r);
    const value = (s) => (metric === 'd' ? of(s) / s.days : of(s));
    const same = (a, b) => (a.src || '') === (b.src || '');

    /* so với n tháng trước. total = % tổng tháng, chỉ có khi cả hai tháng đủ ngày; perDay = % bình quân mỗi ngày */
    function against(m, n) {
      const s = by[m], key = back(m, n), base = by[key];
      if (!base) return { key, miss: 'chưa có dữ liệu' };
      if (!same(s, base)) return { key, miss: 'khác nguồn dữ liệu, không so' };
      return {
        key, base: value(base), perDay: pct(of(s) / s.days, of(base) / base.days),
        total: metric !== 'd' && !s.partial && !base.partial ? pct(of(s), of(base)) : undefined,
      };
    }

    /* từ tháng 1 đến tháng m so cùng kỳ; tháng đang dở thì quy năm trước về cùng số ngày. Thiếu tháng nào thì null */
    function ytd(m) {
      let a = 0, days = 0, b = 0, baseSum = 0, baseDays = 0;
      for (let i = Number(m.slice(5)) - 1; i >= 0; i--) {
        const k = back(m, i), s = by[k], p = by[back(k, 12)];
        if (!s || !p || !same(s, p)) return null;
        a += of(s); days += s.days; baseSum += of(p); baseDays += p.days;
        b += s.partial ? (of(p) / p.days) * s.days : of(p);
      }
      return metric === 'd' ? { value: a / days, pct: pct(a / days, baseSum / baseDays) } : { value: a, pct: pct(a, b) };
    }

    /* bình quân/ngày của tháng so với bình quân/ngày của 12 tháng liền trước */
    function avg12(m) {
      let sum = 0, days = 0;
      for (let i = 1; i <= 12; i++) {
        const p = by[back(m, i)];
        if (!p || !same(by[m], p)) return null;
        sum += of(p); days += p.days;
      }
      return pct(of(by[m]) / by[m].days, sum / days);
    }

    function notes(m) {
      const s = by[m], last = by[back(m, 12)], out = [];
      if (s.partial) out.push(`Tháng chưa đủ ngày (${s.dayText || `${s.days}/${dim(m)}`}): % so theo bình quân mỗi ngày.`);
      if (last && last.partial) out.push(`Cùng kỳ năm trước cũng chưa đủ ngày (${last.dayText || `${last.days}/${dim(last.m)}`}).`);
      const y = Number(m.slice(0, 4));
      if (Number(m.slice(5)) <= 2 && TET[y] && TET[y - 1]) out.push(`Tết rơi ngày ${TET[y]} (năm trước ${TET[y - 1]}): so cùng kỳ tháng 1, 2 dễ lệch.`);
      return out.concat((noteOf && noteOf(s)) || []);
    }

    return { at: (m) => by[m], value, against, ytd, avg12, notes, back };
  }

  SD.trendNotes = { build };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.trendNotes;
})(typeof window !== 'undefined' ? window : globalThis);
