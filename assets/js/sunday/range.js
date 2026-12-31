/* SUNDAY · Theo kỳ, mục "Khoảng ngày": cắt số theo ngày rồi để mô hình tháng sẵn có cộng lại (cách cắt ở total/range.js).
   Kỳ đang chọn và kỳ đối chiếu là hai bản cắt riêng vì có thể nằm chung một tháng. split không dùng DOM (có test) */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const C = () => SD.calc || require('../calc.js');
  const TR = () => SD.totalRange || require('../total/range.js');

  const firstDay = (sales) => {
    const m = Object.keys(sales.months).sort()[0];
    return m ? sales.months[m].cover.from || m + '-01' : '9999';
  };

  /* { sales, today } → { sales: cả khoảng; cmp: phần đã hết và kỳ đối chiếu, null nếu không so được; missing: tháng thiếu số theo ngày } */
  function split({ sales, today }, from, to, cmp) {
    const data = (a, b) => TR().cut({ sales, mom: null }, a, b).sales;
    const monthsOf = (a, b) => C().monthsBetween(a.slice(0, 7), b.slice(0, 7));
    const hasDays = (r) => monthsOf(r[0], r[1]).every((m) => sales.months[m] && sales.months[m].days);
    const first = firstDay(sales), done = TR().lastDone({ sales }, today, { sd: true });
    const p = TR().plan(from, to, cmp, done, first);
    return {
      sales: data(from, to), first, done,
      cmp: p && hasDays(p.cur) && hasDays(p.base) ? { cur: data(...p.cur), base: data(...p.base), curRange: p.cur, baseRange: p.base } : null,
      missing: monthsOf(from, to).filter((m) => !sales.months[m] || !sales.months[m].days),
    };
  }

  /* ---------- bản cho trang ---------- */
  /* khoảng mở đầu khi vừa chọn: đúng các tháng đang xem, không quá hôm nay */
  function start(sales, fromMonth, toMonth) {
    const today = SD.periods.today(), end = `${toMonth}-${String(C().dIM(toMonth)).padStart(2, '0')}`;
    const to = end < today ? end : today, first = firstDay(sales);
    const from = first > fromMonth + '-01' ? first : fromMonth + '-01';
    return { from: from > to ? to : from, to };
  }

  /* S.flt { dayFrom, dayTo, cmp } → số của khoảng đang chọn cho trang SUNDAY › Theo kỳ */
  function of(S) {
    const { dayFrom: from, dayTo: to, cmp } = S.flt, U = SD.u, today = SD.periods.today();
    const x = split({ sales: S.sales, today }, from, to, cmp);
    const model = (sales) => C().buildModel(sales, S.inv);
    let same = null, cf = null;
    if (x.cmp) {
      const name = (r) => SD.sameDays.span(r[0], r[1], true);
      const label = name(x.cmp.curRange), baseLabel = name(x.cmp.baseRange);
      same = { M: model(x.cmp.cur), sales: x.cmp.cur, baseM: model(x.cmp.base), baseSales: x.cmp.base, label, baseLabel, note: `So ${label} với ${baseLabel}.` };
      cf = Object.assign(S.cur(), { from: x.cmp.baseRange[0].slice(0, 7), to: x.cmp.baseRange[1].slice(0, 7) });
    }
    const notes = TR().notes(from, to, x.done);
    if (x.missing.length) notes.push(['warn', `Chưa có số theo ngày của: ${x.missing.map(U.monthVN).join(', ')}.`]);
    if (!x.cmp && cmp !== 'none' && x.done >= from) notes.push(['info', 'Không đủ số của kỳ đối chiếu nên không so sánh.']);
    notes.push(['info', 'Số theo ngày lấy từ file chi tiết nên có thể lệch nhẹ tổng tháng. Ký gửi chốt cuối tháng nên khoảng ngắn có thể chưa có.']);
    return {
      from, to, M: model(x.sales), sales: x.sales, same, cf, notes,
      label: from === to ? U.datePlain(from) : `${U.datePlain(from)} → ${U.datePlain(to)}`,
      limits: { min: x.first, max: today },
    };
  }

  SD.sundayRange = { split, start, of, firstDay };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.sundayRange;
})(typeof window !== 'undefined' ? window : globalThis);
