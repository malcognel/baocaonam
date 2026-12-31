/* moments · Theo kỳ, mục "Khoảng ngày": chọn ngày của khoảng và của kỳ đối chiếu (cách chọn kỳ ở total/range.js).
   split không dùng DOM (có test) */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const TR = () => SD.totalRange || require('../total/range.js');

  /* { mom, today } → { days: ngày có số trong khoảng; cmp: phần đã hết và kỳ đối chiếu, null nếu không so được } */
  function split({ mom, today }, from, to, cmp) {
    const keys = Object.keys(mom.days).sort();
    const between = (a, b) => keys.filter((d) => d >= a && d <= b);
    const first = keys[0] || '9999';
    const done = TR().lastDone({ sales: { months: {} }, mom }, today, { mo: true });
    const p = TR().plan(from, to, cmp, done, first);
    const cur = p ? between(...p.cur) : [], base = p ? between(...p.base) : [];
    return { days: between(from, to), first, done, cmp: cur.length && base.length ? { cur, base, curRange: p.cur, baseRange: p.base } : null };
  }

  /* ---------- bản cho trang ---------- */
  /* khoảng mở đầu khi vừa chọn: đúng tháng đang xem, không quá hôm nay */
  function start(month) {
    const today = SD.periods.today(), end = `${month}-${String(SD.calc.dIM(month)).padStart(2, '0')}`;
    const to = end < today ? end : today, from = month + '-01';
    return { from: from > to ? to : from, to };
  }

  /* flt { from, to, cmp } → số ngày và lời ghi của khoảng đang chọn */
  function of(mom, { from, to, cmp }) {
    const U = SD.u, today = SD.periods.today();
    const x = split({ mom, today }, from, to, cmp);
    const notes = TR().notes(from, to, x.done);
    if (!x.cmp && cmp !== 'none' && x.done >= from) notes.push(['info', 'Không đủ số của kỳ đối chiếu nên không so sánh.']);
    const name = (r) => SD.sameDays.span(r[0], r[1], true);
    return {
      from, to, days: x.days, notes,
      label: from === to ? U.datePlain(from) : `${U.datePlain(from)} → ${U.datePlain(to)}`,
      cmp: x.cmp && { cur: x.cmp.cur, base: x.cmp.base, baseFrom: x.cmp.baseRange[0], label: name(x.cmp.curRange), baseLabel: name(x.cmp.baseRange) },
      limits: { min: x.first, max: today },
    };
  }

  SD.momRange = { split, start, of };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.momRange;
})(typeof window !== 'undefined' ? window : globalThis);
