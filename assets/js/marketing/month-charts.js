/* Các biểu đồ của Marketing: cộng dồn so mục tiêu, hai chỉ số quảng cáo theo tuần, lịch nhiệt giá tin nhắn, 12 tháng.
   Mỗi biểu đồ một trục. Màu tốt / để ý / xấu theo bảng màu biểu đồ chung, luôn kèm số hoặc chú thích. */
(function () {
  'use strict';
  const SD = window.SD;
  const M = SD.marketing;

  const css = (name, other) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || other;
  /* cột và đường dùng bảng màu biểu đồ chung của app (tốt, vừa, xấu, chưa chắc); màu chữ --up/--down quá đậm cho mảng lớn */
  const TONE = { ok: '#34c27a', near: '#ffb26b', miss: '#f0527a', unknown: '#7a6cff' };
  const tone = (state) => TONE[state] || '#a3a8c7';
  const gap = { marginTop: '14px' };
  const bottom = { position: 'bottom' };
  const legend = (...items) => SD.u.h('div', { class: 'mkt-legend' }, items.map(([cls, text]) => SD.u.h('span', { class: 'dl ' + cls }, text)));
  const k = (v) => SD.u.int(v / 1000) + 'k';

  const line = (label, data, color, extra) => Object.assign({ type: 'line', label, data, borderColor: color, backgroundColor: color, pointRadius: 0, borderWidth: 2 }, extra);
  const tip = (fmt) => ({ callbacks: { label: (c) => ` ${c.dataset.label}: ${fmt(c.parsed.y)}` } });

  /* doanh thu cộng dồn từng ngày, đường mục tiêu chia đều và tháng đem so */
  function cumulative({ month, lines, upto, len, target, base, baseName }) {
    const U = SD.u;
    const days = Array.from({ length: len }, (_, i) => i + 1);
    const sets = [line('Đã bán ' + U.monthVN(month), M.insight.cumulative(lines, month, upto), '#7a6cff', { borderWidth: 3 })];
    if (target) sets.push(line('Mục tiêu', days.map((d) => (target * d) / len), tone('miss'), { borderDash: [6, 4] }));
    if (base) sets.push(line(baseName + ' ' + U.monthVN(base.m), M.insight.cumulative(lines, base.m, base.len), '#94a3b8'));
    return SD.vc.card('Doanh thu cộng dồn trong tháng', target ? 'Đường liền nằm trên đường đứt là đang đúng tiến độ mục tiêu' : 'Đơn Facebook, Instagram ghi theo ngày nhập nên đường có bậc sau Chủ nhật', U.chart({
      type: 'line', data: { labels: days, datasets: sets },
      options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: bottom, tooltip: tip((v) => U.vnd(v) + ' đ') }, scales: { y: { beginAtZero: true, ticks: { callback: U.shortAxis } } } },
    }));
  }

  /* một cột mỗi tuần, màu theo mức; đường đứt là ngưỡng */
  function weekBars({ title, hint, weeks, value, state, limit, limitName, fmt }) {
    const U = SD.u;
    const data = weeks.map(value);
    const sets = [{ type: 'bar', label: title, data, backgroundColor: data.map((v) => tone(state(v))), borderRadius: 4 }];
    if (limit) sets.push(line(limitName, weeks.map(() => limit), css('--ink2', '#475569'), { borderDash: [6, 4] }));
    const span = (w) => `${w.from.slice(8)}/${w.from.slice(5, 7)}${w.partial ? '*' : ''}`;
    return SD.vc.card(title, hint, U.chart({
      type: 'bar', data: { labels: weeks.map(span), datasets: sets },
      options: { plugins: { legend: { display: false }, tooltip: tip(fmt) }, scales: { y: { beginAtZero: true, ticks: { callback: fmt } } } },
    }, 'sm'));
  }

  /* hai chỉ số quảng cáo, mỗi chỉ số một biểu đồ; rows = M.insight.daily */
  /* partial: khối có Shopee mà số tuần chưa gồm Shopee Ads, nên dưới trần chưa chắc là tốt */
  function weekly({ rows, ceil, partial }) {
    const U = SD.u;
    const weeks = M.insight.weeks(rows).slice(-10);
    if (!weeks.length) return null;
    const of100 = (v) => (v === null || v === undefined ? '' : U.dec1(v) + 'đ');
    const P = M.insight.PRICE.week;
    const spent = weeks.some((w) => w.spend);
    const priced = weeks.some((w) => w.price !== null);
    if (!spent && !priced) return null;
    return U.h('div', { class: 'mkt-two', style: gap },
      spent && weekBars({ title: 'Quảng cáo Meta trên 100đ bán, theo tuần', hint: (!ceil ? 'Thấp là tốt; tháng này chưa đặt trần nên không tô màu' : partial ? 'Đỏ là đã vượt trần; chưa gồm Shopee Ads nên dưới trần không tô xanh' : 'Thấp là tốt') + '. Tuần ghi theo ngày thứ Hai, * là tuần chưa đủ 7 ngày', weeks, value: (w) => (w.spend && w.cir !== null ? w.cir * 100 : null),
        state: (v) => (ceil ? SD.hub.light('cir', v / 100, ceil, 1, partial) : null), limit: ceil ? ceil * 100 : null, limitName: 'Trần', fmt: of100 }),
      priced && weekBars({ title: 'Giá một tin nhắn, theo tuần', hint: `Thấp là tốt. Đến ${k(P.good)} là rẻ, trên ${k(P.bad)} là đắt; không tính chiến dịch Shopee`, weeks, value: (w) => (w.price === null ? null : Math.round(w.price)),
        state: (v) => M.insight.priceState(v, 'week'), limit: P.bad, limitName: 'Mức đắt', fmt: (v) => (v === null || v === undefined ? '' : k(v)) }));
  }

  /* lịch nhiệt tô theo giá tin nhắn, không theo doanh thu (đơn ghi theo ngày nhập nên Chủ nhật luôn trống) */
  /* from: ngày đầu có số từng bài; bấm ô cũ hơn thì không có bài để xem */
  function priceHeat({ rows, day, onDay, from }) {
    const U = SD.u;
    const P = M.insight.PRICE.day;
    const paint = { ok: 'var(--up-bg)', near: 'var(--warn-bg)', miss: 'var(--down-bg)' };
    const have = rows.filter((x) => x.price !== null).map((x) => ({ d: x.d, r: x.price, x }));
    if (!have.length) return null;
    const by = new Map(have.map((v) => [v.d, v.x]));
    const mean = (list) => { const s = list.reduce((a, v) => a + by.get(v.d).chatSpend, 0), m = list.reduce((a, v) => a + by.get(v.d).chatMsgs, 0); return m ? s / m : null; };
    return SD.vc.dayHeat({
      rows: have, day, title: 'Ngày nào tin nhắn rẻ, ngày nào đắt',
      onDay: (d) => (from && d >= from ? onDay(d) : U.toast(from ? `Số từng bài chỉ có từ ${U.dateVN(from)}` : 'Chưa có số từng bài')),
      sub: 'Số trong ô: giá một tin nhắn, nghìn đồng. Không tính chiến dịch Shopee. Bấm ô để xem hôm đó chạy bài nào' + (from ? ` (số từng bài có từ ${U.dateVN(from)})` : ''),
      paint: (v) => paint[M.insight.priceState(v, 'day')], text: (v) => Math.round(v.r / 1000), tip: (v) => `${U.vnd(v.r)} đ mỗi tin, ${U.int(v.x.chatMsgs)} tin, chi ${U.vnd(v.x.spend)} đ`,
      total: (list) => { const v = mean(list); return v === null ? { text: '–', title: 'không có tin nhắn' } : { text: String(Math.round(v / 1000)), title: `bình quân ${U.vnd(v)} đ mỗi tin` }; },
      legend: legend(['up', `✓ Rẻ: đến ${k(P.good)}`], ['near', '! Vừa'], ['down', `✕ Đắt: trên ${k(P.bad)}`]),
    });
  }

  /* 12 tháng đến tháng đang xem, cạnh cùng kỳ năm trước. Tháng chưa hết thì năm trước cũng chỉ tính đến ngày đó */
  function year({ lines, month, upto, len }) {
    const U = SD.u;
    const months = Array.from({ length: 12 }, (_, i) => SD.hub.shift(month, i - 11));
    const sum = (m) => {
      const cut = (m === month || m === SD.hub.shift(month, -12)) && upto < len ? upto : 31; // cùng số ngày cả hai năm
      return lines.reduce((a, l) => a + (l.d.startsWith(m) && Number(l.d.slice(8, 10)) <= cut ? l.net : 0), 0);
    };
    const bar = (label, data, color) => ({ type: 'bar', label, data, backgroundColor: color, borderRadius: 4 });
    return SD.vc.card('12 tháng, so cùng kỳ năm trước', upto < len ? `Tháng ${U.monthVN(month)} chỉ tính đến ngày ${upto}, cả hai năm` : 'Doanh thu thuần từng tháng', U.chart({
      type: 'bar',
      data: { labels: months.map(U.monthVN), datasets: [bar('Cùng kỳ năm trước', months.map((m) => sum(SD.hub.shift(m, -12))), '#c4c0e8'), bar('Năm nay', months.map(sum), '#7a6cff')] },
      options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: bottom, tooltip: tip((v) => U.vnd(v) + ' đ') }, scales: { y: { beginAtZero: true, ticks: { callback: U.shortAxis } } } },
    }));
  }

  M.charts = { cumulative, weekly, priceHeat, year, legend };
})();
