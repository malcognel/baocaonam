/* Thẻ "Mục tiêu tháng": đã đạt, nhịp, cần mỗi ngày, dự phóng và cảnh báo. Dùng ở Tổng quan chung và moments.
   TG.card(S, ['sd', 'mo'], kế hoạch) → phần tử, hoặc '' khi tài khoản không xem được mục tiêu.
   kế hoạch = { name, value(nguồn, tháng) }: số dùng khi tháng chưa lưu, thay cho đề xuất theo tháng */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.vat.lens(SD.u); // số ở đây là chưa VAT, lens đổi lúc hiện
  const { h } = U;
  const V = SD.vc;
  const TG = SD.target;
  const L = TG.LIMITS;
  let pulledAt = 0;
  let online = null; // { month, share } tỷ lệ giảm giá đơn Online

  const goals = () => SD.hub.goals;

  /* mục tiêu đã lưu; chưa đặt thì mức Cân bằng của đề xuất */
  function targetOf(S, src, m, plan, ser) { // ser: TG.series đã tính sẵn, khi hỏi nhiều tháng một lúc
    const v = (goals().items()[m] || {})[src];
    if (v > 0) return { value: v, set: true };
    const year = plan && plan.value(src, m);
    if (year > 0) return { value: year, set: false, from: plan.name };
    const mid = TG.suggest(ser || TG.series(S, src), m).levels.find((x) => x.key === 'mid');
    return mid ? { value: mid.value, set: false } : null;
  }

  function block(S, src, m, alerts, plan) {
    const name = TG.SOURCES[src].name;
    const title = (tag) => h('div', { class: 'sfrow', style: { marginTop: '12px' } }, h('b', null, name), h('span', { class: 'mute' }, tag));
    const t = targetOf(S, src, m, plan);
    if (!t) return h('div', null, title('chưa đủ lịch sử để đề xuất, bấm "Đặt mục tiêu" để nhập'));
    const p = TG.progress(S, src, m);
    const r = TG.pace({ month: m, target: t.value, actual: p.actual, day: p.day, lastYearDays: TG.lastYearDays(S, src, m) });
    const to = p.day ? `đến ${p.day}/${Number(m.slice(5))}` : 'chưa có số';
    if (p.day && r.ratio < L.pace) alerts.push(['err', `${name} đạt ${U.pct0(r.ratio)} nhịp tháng (ngưỡng ${U.pct0(L.pace)}): thiếu ${U.short(r.expected - p.actual)} so với mức nên có ${to}.`]);
    return h('div', null,
      title(t.set ? 'mục tiêu đã đặt' : `chưa đặt, đang lấy ${t.from || 'mức Cân bằng được đề xuất'}`),
      V.kpiGrid({ marginTop: '8px' },
        V.kpi({ title: 'Mục tiêu', value: U.short(t.value), sub: U.vnd(t.value) + ' đ' }),
        V.kpi({ title: 'Đã đạt', value: U.short(p.actual), sub: `${U.pct0(r.done)} mục tiêu, ${to}` }),
        V.kpi({ title: 'Nhịp tháng', value: p.day ? U.pct0(r.ratio) : '–', sub: `nên đạt ${U.short(r.expected)}${r.byShape ? ' (theo ngày cùng tháng năm trước)' : ' (chia đều)'}${Number(m.slice(5)) <= 2 ? ' · tháng quanh Tết, nhịp dễ lệch' : ''}` }),
        V.kpi({ title: 'Cần mỗi ngày', value: r.perDay === null ? '–' : U.short(r.perDay), sub: r.daysLeft ? `còn ${r.daysLeft} ngày${p.day ? `, đang đạt ${U.short(p.actual / p.day)}/ngày` : ''}` : 'hết tháng' }),
        V.kpi({ title: 'Dự phóng cả tháng', value: p.day ? U.short(r.forecast) : '–', sub: p.day ? `${U.pct0(r.forecast / t.value)} mục tiêu` : '' })));
  }

  function alertsOfDay(S, m, sources, alerts) {
    if (sources.includes('mo')) {
      const c = TG.momChecks(S, m);
      if (c.day && c.day.ratio < L.day) alerts.push(['warn', `moments ngày ${U.dateVN(c.date)}: ${U.short(c.day.value)}, bằng ${U.pct0(c.day.ratio)} trung bình ${c.day.n} ngày cùng thứ (ngưỡng ${U.pct0(L.day)}).`]);
      if (c.promo > L.promo) alerts.push(['warn', `moments giảm giá ${U.pct0(c.promo)} tiền hàng trong ${U.monthVN(m)} (ngưỡng ${U.pct0(L.promo)}).`]);
    }
    if ((sources.includes('sd') || sources.includes('onl')) && online && online.month === m && online.share > L.promo) {
      alerts.push(['warn', `Đơn Online giảm giá ${U.pct0(online.share)} tiền hàng trong ${U.monthVN(m)} (ngưỡng ${U.pct0(L.promo)}). File doanh thu SUNDAY không có số giảm giá của cửa hàng.`]);
    }
  }

  async function loadOnline(S, m) {
    if (!SD.perms.canSee(S.perms, 'd-orders') || !SD.daily || (online && online.month === m)) return false;
    const store = await SD.daily.load();
    const lines = SD.daily.flatten(store.orders, store.edits).filter((l) => !SD.daily.dropped(l) && l.d.slice(0, 7) === m);
    const sum = (k) => lines.reduce((a, l) => a + (l[k] || 0), 0);
    online = { month: m, share: sum('gross') ? (sum('disc') + sum('voucher')) / sum('gross') : 0 };
    return true;
  }

  TG.targetOf = targetOf;

  TG.card = (S, sources, plan) => {
    if (!sources.length || !SD.perms.canSee(S.perms, 'd-hub')) return ''; // máy chủ chỉ cho quyền d-hub đọc mục tiêu
    const box = h('div', { style: { marginTop: '14px' } });
    const canEdit = !!S.perms.manageData;

    const draw = () => {
      const have = sources.filter((k) => TG.latest(S, k));
      const m = have.map((k) => TG.latest(S, k)).sort().pop();
      if (!m) { box.replaceChildren(); return; }
      const alerts = [];
      const blocks = have.map((k) => block(S, k, m, alerts, plan));
      alertsOfDay(S, m, have, alerts);
      const open = U.btn('edit', canEdit ? 'Đặt mục tiêu' : 'Xem cách tính', () => TG.form({
        S, src: have[0], sources: have, month: m, months: [m, TG.back(m, -1)], saved: (x) => goals().items()[x], canEdit,
        onSave: (changes) => goals().save(changes, 'Đã lưu mục tiêu doanh thu', draw),
      }));
      box.replaceChildren(goals().undoBanner(draw) || '', V.card('Mục tiêu ' + U.monthVN(m), SD.vat.Word() + '. Nhịp = đã đạt so với mức nên có đến cùng ngày.',
        h('div', null, goals().problem() ? V.banner('warn', goals().problem()) : '', alerts.map(([kind, text]) => V.banner(kind, text)), blocks), open));
    };

    const start = async () => {
      await goals().cached();
      draw();
      if (Date.now() - pulledAt > 60000) { pulledAt = Date.now(); await goals().pull(); draw(); }
      const m = TG.latest(S, sources[0]);
      if (m && (sources.includes('sd') || sources.includes('onl')) && await loadOnline(S, m)) draw();
    };
    start().catch((e) => { box.replaceChildren(V.banner('warn', 'Chưa hiện được mục tiêu tháng: ' + e.message)); });
    return box;
  };
})();
