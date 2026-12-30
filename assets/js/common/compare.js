/* So với kỳ trước cho ô chỉ số và bảng chi tiết: chọn kỳ để so, dãy số theo ngày, cột Δ, thanh chia kênh, biểu đồ nhỏ.
   Cách dùng: COMPONENTS.md. Phần tính có test ở tests/compare.test.mjs. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const DAY = 86400000;
  const at = (d) => Date.parse(d + 'T12:00:00Z');
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  const addDays = (d, n) => iso(at(d) + n * DAY);
  const endOfMonth = (d) => { const [y, m] = d.split('-').map(Number); return iso(Date.UTC(y, m, 0, 12)); };

  /* cùng ngày của n tháng trước; tháng đó không có ngày này thì null */
  function monthBack(d, n = 1) {
    const [y, m, day] = d.split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1 - n, day, 12));
    return t.getUTCDate() === day ? iso(t.getTime()) : null;
  }

  /* kỳ để so: từ ngày 01 trong một tháng → cùng những ngày đó của tháng trước; còn lại → đúng số ngày liền trước */
  function prevRange(from, to) {
    if (from.slice(8) === '01' && from.slice(0, 7) === to.slice(0, 7)) {
      const start = monthBack(from);
      return { from: start, to: to === endOfMonth(to) ? endOfMonth(start) : monthBack(to) || endOfMonth(start) };
    }
    const len = Math.round((at(to) - at(from)) / DAY) + 1;
    return { from: addDays(from, -len), to: addDays(from, -1) };
  }

  const daysOf = (from, to) => Array.from({ length: Math.round((at(to) - at(from)) / DAY) + 1 }, (_, i) => addDays(from, i));

  /* ngày cuối được đem ra so: ngày chưa hết bỏ ra. Số nhập từ file thì ngày nhập cũng chưa đủ, nên dừng ở ngày trước lần nhập cuối */
  function fullEnd(end, today, importedAt) {
    const pad = (n) => String(n).padStart(2, '0');
    const local = (t) => `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
    const limits = [end, addDays(today, -1)];
    if (importedAt) limits.push(addDays(local(new Date(importedAt)), -1));
    return limits.reduce((a, b) => (b < a ? b : a));
  }

  /* mỗi khóa một dãy n ngày tính đến end; dòng ngoài khoảng đó bỏ qua */
  function series(lines, keyOf, end, n, value = (l) => l.net) {
    const start = addDays(end, 1 - n);
    const out = new Map();
    for (const l of lines) {
      if (l.d < start || l.d > end) continue;
      const k = keyOf(l);
      if (!out.has(k)) out.set(k, new Array(n).fill(0));
      out.get(k)[Math.round((at(l.d) - at(start)) / DAY)] += value(l);
    }
    return out;
  }

  /* % thay đổi; null = kỳ trước bằng 0 (mới), undefined = một trong hai kỳ không tính được */
  const none = (v) => v === undefined || v === null;
  const change = (cur, base) => (none(cur) || none(base) ? undefined : base ? (cur - base) / Math.abs(base) : cur ? null : 0);

  /* thanh chia phần: parts = [{ name, value, color }], giữ đúng thứ tự truyền vào để các dòng so được với nhau */
  function mixBar(parts) {
    const { h, pct0 } = SD.u;
    const value = (p) => Math.max(0, p.value);
    const total = parts.reduce((a, p) => a + value(p), 0) || 1;
    return h('div', { class: 'bar', title: parts.map((p) => `${p.name}: ${pct0(value(p) / total, 0)}`).join(' · ') },
      parts.map((p) => h('div', { style: { width: (value(p) / total) * 100 + '%', background: p.color } })));
  }

  /* cột "Δ": pick(dòng) trả % thay đổi như change() */
  const deltaCol = (k, label, pick, more) => Object.assign({
    k, label, num: true, sum: false, get: (r) => { const v = pick(r); return v === undefined ? '' : v === null ? Infinity : v; },
    fmt: (v) => (v === '' ? '—' : SD.u.delta(v)), csv: (r) => { const v = pick(r); return typeof v === 'number' ? Math.round(v * 1000) / 10 : ''; },
  }, more);
  /* cột biểu đồ nhỏ: pick(dòng) trả dãy số */
  const sparkCol = (label, pick) => ({ k: 'spark', label, nosort: true, noCsv: true, get: (r) => r.key, fmt: (v, r) => SD.u.spark(pick(r) || []) });
  const mixCol = (label, parts) => ({ k: 'mix', label, nosort: true, noCsv: true, get: (r) => r.key, fmt: (v, r) => mixBar(parts(r)) });

  SD.compare = { addDays, monthBack, prevRange, fullEnd, daysOf, series, change, mixBar, deltaCol, sparkCol, mixCol };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.compare;
})(typeof window !== 'undefined' ? window : globalThis);
