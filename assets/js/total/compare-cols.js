/* Hai cột của bảng Doanh thu theo kỳ cho khớp với thẻ chỉ số: so cùng kỳ năm trước và đạt mục tiêu (cột Tổng, chưa VAT).
   SD.total.moreCols({ S, flt, unit, rows, periodRow, monthsOf }) → { cols, head, csv(dòng) }.
   Số tính ngay lúc gọi (popup đổi nguồn tạm thời). Cột so cùng kỳ chỉ thêm khi đang so kỳ trước; cột mục tiêu chỉ khi xem theo tháng. */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const C = SD.calc;
  const { h } = U;
  const small = (text) => h('small', { class: 'mute', style: { display: 'block' } }, text);

  SD.total.moreCols = ({ S, flt, unit, rows, periodRow, monthsOf }) => {
    const withYoy = flt.cmp === 'prev' && flt.unit !== 'year'; // theo năm thì kỳ trước đã là cùng kỳ
    const memo = new Map();
    rows.forEach((r) => {
      if (withYoy) {
        const p = periodRow(unit.key(C.addMonths(unit.start(r.key), -12)));
        const before = monthsOf(p.key);
        const c = r.partial && before.length ? SD.total.compare(S, flt, monthsOf(r.key), before) : null;
        r.yoy = c && c.same ? SD.total.change(c.cur, c.base, 'all') : SD.total.change(r, p, 'all');
        r.yoyNote = c && c.same ? 'cùng số ngày' : r.partial || p.partial || r.n !== p.n ? 'BQ/ngày' : '';
      }
      r.goal = flt.unit === 'month' ? SD.total.goalOf(S, flt, r.key, 'all', memo) : null;
    });
    const withGoal = rows.some((r) => r.goal);
    const done = (g) => g.actual / g.target;

    const cols = [
      ...(withYoy ? [{ k: 'yoy', label: 'So cùng kỳ', num: true, title: `Tổng ${SD.vat.word()} so cùng kỳ năm trước`, get: (r) => r.yoy,
        fmt: (d, r) => (d === null || d === undefined ? '–' : [U.delta(d), r.yoyNote ? small(r.yoyNote) : null]) }] : []),
      ...(withGoal ? [{ k: 'goal', label: 'Tiến độ mục tiêu', num: true, title: 'Đã đạt so mục tiêu tháng',
        get: (r) => (r.goal ? done(r.goal) * 100 : null),
        fmt: (v, r) => { const g = r.goal; return g ? h('div', { class: 'kcell' }, SD.total.goalBar(g),
          h('div', null, h('b', null, U.pct0(done(g))), ` / ${U.short(g.target * SD.vat.k())}${g.set ? '' : ' (đề xuất)'}`),
          g.daysLeft && g.forecast ? small('dự phóng ' + U.pct0(g.forecast / g.target)) : null) : '–'; } }] : []),
    ];
    const head = [...(withYoy ? ['So cùng kỳ'] : []), ...(withGoal ? [`Mục tiêu (${SD.vat.word()})`, 'Đạt mục tiêu'] : [])];
    const csv = (r) => [
      ...(withYoy ? [r.yoy === null || r.yoy === undefined ? '' : U.pctF(r.yoy)] : []),
      ...(withGoal ? (r.goal ? [Math.round(r.goal.target * SD.vat.k()), U.pct0(done(r.goal))] : ['', '']) : []),
    ];
    return { cols, head, csv };
  };
})();
