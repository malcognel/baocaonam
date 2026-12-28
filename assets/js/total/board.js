/* Tiến độ mục tiêu gắn trong thẻ chỉ số của tab Theo kỳ (Tổng, SUNDAY, moments): thanh đã đạt, vạch nhịp, dự phóng, cần mỗi ngày.
   Chỉ khi đang xem đúng một tháng, không lọc nhóm hàng, và có quyền d-hub. Chưa VAT.
   SD.total.goalLine(S, flt, month) → (khóa 'all' | 'sd' | 'mo') → phần tử hoặc null.
   SD.total.loadGoals(S, done): tải mục tiêu đã lưu rồi gọi done để vẽ lại. */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const { h } = U;
  let pulledAt = 0;

  /* nguồn mục tiêu của một thẻ theo ô Nguồn: đủ 3 cửa hàng thì gộp thành SUNDAY */
  function sourcesOf(flt, key) {
    const chans = SD.total.CHAN.filter((c) => flt.src.has(c.k)).map((c) => c.k);
    const sd = chans.length === SD.total.CHAN.length ? ['sd'] : chans;
    const mo = flt.src.has('mo') ? ['mo'] : [];
    return key === 'sd' ? sd : key === 'mo' ? mo : [...sd, ...mo];
  }

  const sum = (list) => (list.length && list.every((v) => v !== null && v !== undefined) ? list.reduce((a, b) => a + b, 0) : null);

  function rowOf(S, src, m) {
    const TG = SD.target;
    const p = TG.progress(S, src, m);
    const t = TG.targetOf(S, src, m);
    if (!p.day || !t) return null;
    const r = TG.pace({ month: m, target: t.value, actual: p.actual, day: p.day, lastYearDays: TG.lastYearDays(S, src, m) });
    return { actual: p.actual, target: t.value, set: t.set, expected: r.expected, forecast: r.forecast, perDay: r.perDay, daysLeft: r.daysLeft };
  }

  function view(rows) {
    const actual = sum(rows.map((r) => r.actual)), target = sum(rows.map((r) => r.target));
    if (!target) return null;
    const expected = sum(rows.map((r) => r.expected)), forecast = sum(rows.map((r) => r.forecast)), perDay = sum(rows.map((r) => r.perDay));
    const daysLeft = Math.max(...rows.map((r) => r.daysLeft));
    const set = rows.every((r) => r.set);
    const behind = expected && actual / expected < SD.target.LIMITS.pace;
    const at = (v) => Math.min(100, (v / target) * 100) + '%';
    return h('div', { class: 'kgoal' + (behind ? ' behind' : '') },
      h('div', { class: 'kbar', title: daysLeft && expected ? 'Vạch là mức nên có đến nay: ' + U.short(expected) : null },
        h('i', { style: { width: at(actual) } }), daysLeft && expected ? h('s', { style: { left: at(expected) } }) : null),
      h('div', null, h('b', null, U.pct0(actual / target)), ` mục tiêu ${U.short(target)}${set ? '' : ' (đề xuất)'}`),
      daysLeft && forecast ? h('div', null, `Dự phóng ${U.short(forecast)} · còn ${daysLeft} ngày, cần ${U.short(perDay)}/ngày`) : null);
  }

  SD.total.goalLine = (S, flt, month) => (key) => {
    if (!month || flt.groups || !SD.perms.canSee(S.perms, 'd-hub')) return null; // máy chủ chỉ cho quyền d-hub đọc mục tiêu
    const rows = sourcesOf(flt, key).map((src) => rowOf(S, src, month));
    return rows.length && rows.every(Boolean) ? view(rows) : null; // thiếu một nguồn (moments đang tải) thì không cộng nửa vời
  };

  SD.total.loadGoals = async (S, done) => {
    if (!SD.perms.canSee(S.perms, 'd-hub')) return;
    await SD.hub.goals.cached();
    done();
    if (Date.now() - pulledAt > 60000) { pulledAt = Date.now(); await SD.hub.goals.pull(); done(); }
  };
})();
