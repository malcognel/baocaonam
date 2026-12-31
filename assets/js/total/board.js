/* Tiến độ mục tiêu của tab Theo kỳ: trong thẻ chỉ số (Tổng, SUNDAY, moments) và trong cột Đạt mục tiêu của bảng theo tháng.
   Chỉ khi tính theo đúng một tháng, không lọc nhóm hàng, và có quyền d-hub. Tính bằng chưa VAT.
   SD.total.goalOf(S, flt, month, khóa 'all' | 'sd' | 'mo') → số liệu hoặc null; goalBar(số liệu) → thanh đã đạt có vạch nhịp.
   SD.total.goalLine(S, flt, month) → (khóa) → phần tử cho thẻ hoặc null.
   SD.total.loadGoals(S, done): tải mục tiêu đã lưu rồi gọi done để vẽ lại. */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.vat.lens(SD.u); // số ở đây là chưa VAT, lens đổi lúc hiện
  const { h } = U;
  let pulledAt = 0;

  /* nguồn mục tiêu theo ô Nguồn: đủ 3 cửa hàng thì gộp thành SUNDAY */
  function sourcesOf(flt, key) {
    const chans = SD.total.CHAN.filter((c) => flt.src.has(c.k)).map((c) => c.k);
    const sd = chans.length === SD.total.CHAN.length ? ['sd'] : chans;
    const mo = flt.src.has('mo') ? ['mo'] : [];
    return key === 'sd' ? sd : key === 'mo' ? mo : [...sd, ...mo];
  }

  const sum = (list) => (list.length && list.every((v) => v !== null && v !== undefined) ? list.reduce((a, b) => a + b, 0) : null);

  /* memo (Map) giữ chuỗi tháng của mỗi nguồn trong một lần dựng bảng: tính chuỗi là phần tốn nhất */
  function rowOf(S, src, m, memo) {
    const TG = SD.target;
    if (memo && !memo.has(src)) memo.set(src, TG.series(S, src));
    const p = TG.progress(S, src, m);
    const t = TG.targetOf(S, src, m, null, memo && memo.get(src));
    if (!p.day || !t) return null;
    const r = TG.pace({ month: m, target: t.value, actual: p.actual, day: p.day, lastYearDays: TG.lastYearDays(S, src, m) });
    return { actual: p.actual, target: t.value, set: t.set, expected: r.expected, forecast: r.forecast, perDay: r.perDay, daysLeft: r.daysLeft };
  }

  function goalOf(S, flt, month, key, memo) {
    if (!month || flt.groups || !SD.perms.canSee(S.perms, 'd-hub')) return null; // máy chủ chỉ cho quyền d-hub đọc mục tiêu
    let rows = sourcesOf(flt, key).map((src) => rowOf(S, src, month, memo));
    const at = sourcesOf(flt, key).indexOf('sd');
    if (at >= 0 && rows[at] && !rows[at].set) { // chưa lưu tổng SUNDAY mà đã đặt vài cửa hàng: cộng từng cửa hàng
      const each = SD.total.CHAN.map((c) => rowOf(S, c.k, month, memo));
      if (each.every(Boolean) && each.some((r) => r.set)) rows = [...rows.slice(0, at), ...each, ...rows.slice(at + 1)];
    }
    if (!rows.length || !rows.every(Boolean)) return null; // thiếu một nguồn (moments đang tải) thì không cộng nửa vời
    const total = (k) => sum(rows.map((r) => r[k]));
    const target = total('target');
    return target ? {
      actual: total('actual'), target, expected: total('expected'), forecast: total('forecast'), perDay: sum(rows.map((r) => (r.daysLeft === 0 ? 0 : r.perDay))),
      daysLeft: Math.max(...rows.map((r) => r.daysLeft)), set: rows.every((r) => r.set),
    } : null;
  }

  /* thanh đã đạt; tháng đang chạy có vạch mức nên có đến nay, chậm quá ngưỡng thì đổi màu */
  function goalBar({ actual, target, expected, daysLeft }) {
    const running = daysLeft && expected;
    const behind = expected && actual / expected < SD.target.LIMITS.pace;
    const at = (v) => Math.min(100, (v / target) * 100) + '%';
    return h('div', { class: 'kbar' + (behind ? ' behind' : ''), title: running ? 'Vạch là mức nên có đến nay: ' + U.short(expected) : null },
      h('i', { style: { width: at(actual) } }), running ? h('s', { style: { left: at(expected) } }) : null);
  }

  function view(g) {
    return h('div', { class: 'kgoal' }, goalBar(g),
      h('div', null, h('b', null, U.pct0(g.actual / g.target)), ` mục tiêu ${U.short(g.target)}${g.set ? '' : ' (đề xuất)'}`),
      g.daysLeft && g.forecast ? h('div', null, `Dự phóng ${U.short(g.forecast)} · còn ${g.daysLeft} ngày, cần ${U.short(g.perDay)}/ngày`) : null);
  }

  SD.total.goalOf = goalOf;
  SD.total.goalBar = goalBar;
  SD.total.goalLine = (S, flt, month) => (key) => {
    const g = goalOf(S, flt, month, key);
    return g ? view(g) : null;
  };

  SD.total.loadGoals = async (S, done) => {
    if (!SD.perms.canSee(S.perms, 'd-hub')) return;
    await SD.hub.goals.cached();
    done();
    if (Date.now() - pulledAt > 60000) { pulledAt = Date.now(); await SD.hub.goals.pull(); done(); }
  };
})();
