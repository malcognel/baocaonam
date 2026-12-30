/* Màn "Theo ngày" của trang Marketing, cho người chạy quảng cáo: hôm đó rẻ hay đắt, bài nào cần xem, từng bài, từng sản phẩm. */
(function () {
  'use strict';
  const SD = window.SD;
  const M = SD.marketing;
  const st = { len: 1, run: 'all', base: 'avg7' };
  const BASES = [['week', 'Cùng thứ tuần trước'], ['prev', 'Hôm trước'], ['avg7', 'TB 7 ngày trước']];
  const WORD = { ok: ['up', '✓ Rẻ'], near: ['near', '! Vừa'], miss: ['down', '✕ Đắt'] };

  /* các khối của màn; lay: V.page của trang; full: ngày cuối đã đủ cả đơn lẫn quảng cáo; blockRow: hàng chọn khối và nút cập nhật */
  M.dayView = ({ S, doc, lines, block, blockRow, redraw, goals, lay, full, ordersAt, today: todoCard }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const K = SD.compare;
    const gap = { marginTop: '14px' };
    const ads = doc.ads;
    const dates = ads ? Object.keys(ads.days).sort() : [];
    if (!dates.length) { lay.filter(V.filterCard(blockRow)); lay.alert(V.banner('info', 'Chưa có số từng bài quảng cáo. Bấm "Cập nhật ngay".'), h('div', { style: gap }, todoCard)); return; }
    const today = SD.periods.today();
    /* mặc định là ngày gần nhất đã đủ số; người dùng chọn thì theo, đổi trang hay đổi tab thì về mặc định */
    const picked = dates.includes(S.dayPick['d-marketing']) ? S.dayPick['d-marketing'] : null;
    const day = picked || dates.filter((d) => d <= full).pop() || dates[dates.length - 1];
    const go = (d) => { S.dayPick['d-marketing'] = d; redraw(); };
    const r = M.day.report({ ads, lines, day, len: st.len, block, orderKeys: SD.orders.analysis.orderKeys, tags: M.tags.items(), today, base: st.base });
    const when = st.len > 1 ? `trong ${st.len} ngày ${U.dateS(r.from)}–${U.dateS(r.to)}` : U.dateVN(r.to);
    const baseName = st.base === 'prev' && st.len > 1 ? `${st.len} ngày liền trước` : BASES.find((b) => b[0] === st.base)[1];
    const adsPart = r.to > M.insight.fullDay(today, null, doc.updatedAt); // quảng cáo ngày này mới có một phần thì không so

    lay.filter(V.dayCard({ dates, day, onDay: go, base: st.base, onBase: (k) => { st.base = k; redraw(); }, bases: BASES },
      V.chipRow('Gộp', [[1, '1 ngày'], [3, '3 ngày'], [7, '7 ngày']].map(([n, t]) => V.chip(t, { on: st.len === n, onClick: () => { st.len = n; redraw(); } }))),
      blockRow,
      V.filterSum(`${st.len > 1 ? U.dateVN(r.from) + ' – ' : ''}${U.dateVN(r.to)} · số từng bài có từ ${U.dateVN(dates[0])} · đơn gồm đơn tạm, đã bỏ đơn hủy · chi chỉ gồm Meta (Shopee Ads chỉ có số cả tháng)`)));

    const stale = r.to > full ? V.banner('warn', h('b', null, `Số ngày ${U.dateVN(r.to)} chưa đủ. `), `Đơn hoặc quảng cáo mới đủ đến ${U.dateVN(full)}: đừng đọc doanh thu, số đơn của ngày này.`)
      : !picked && day !== today ? V.banner('info', `Đang xem ${U.dateVN(day)}, ngày gần nhất đã đủ số.${ordersAt ? ' Đơn nhập lúc ' + U.dtVN(ordersAt) + '.' : ''}`) : null;
    lay.alert(M.tags.undoBanner(redraw), stale, h('div', { style: gap }, todoCard));

    /* giá một tin nhắn: khoảng đang xem và mốc so, tính trên số chiến dịch (đủ cả lịch sử) */
    const priceOf = (to, n) => {
      const rows = M.insight.daily({ days: doc.days, lines, from: K.addDays(to, 1 - n), to, block });
      const msgs = rows.reduce((a, x) => a + x.chatMsgs, 0);
      return msgs ? rows.reduce((a, x) => a + x.chatSpend, 0) / msgs : null;
    };
    const price = priceOf(r.to, st.len);
    const past = st.base === 'week' ? priceOf(K.addDays(r.to, -7), st.len) : priceOf(K.addDays(r.from, -1), st.base === 'prev' ? st.len : 7);
    const t = r.total;
    const cmp = (delta, invert) => (delta === undefined ? {} : { delta, invert, cmpText: 'vs ' + baseName });
    const adCmp = (delta, invert) => (adsPart ? {} : cmp(delta, invert));
    const upTo = r.series.filter((x) => x.d <= r.to).slice(-30);
    const series = (key) => U.spark(upTo.map((x) => x[key]));
    const month = r.to.slice(0, 7);
    const set = goals.items()[month] || {};
    const budget = block === 'all' && set.budget ? (set.budget / SD.hub.dim(month)) * st.len : null;
    const state = M.insight.priceState(price, 'day');
    const incomplete = r.to > full;
    /* đơn Facebook, Instagram ghi theo ngày nhập: dưới 7 ngày thì không so, không chấm doanh thu và số đơn */
    const byEntry = st.len < 7 && (block === 'all' || block === 'social');
    const plain = incomplete || byEntry;
    const why = incomplete ? 'chưa đủ đơn' : byEntry ? 'đơn Facebook ghi theo ngày nhập' : '';
    lay.kpi(V.kpiGrid(gap,
      V.kpi(Object.assign({ hero: true, title: 'Giá một tin nhắn', value: price === null ? '–' : U.vnd(price) + 'đ', sub: state ? WORD[state][1] : undefined }, adCmp(K.change(price, past), true))),
      V.kpi(Object.assign({ title: 'Tiền quảng cáo', value: U.short(t.spend), sub: adsPart ? 'quảng cáo chưa đủ ngày' : budget ? `ngân sách ${st.len > 1 ? st.len + ' ngày' : 'mỗi ngày'} ${U.short(budget)}` : '', spark: series('spend') }, adCmp(r.delta.spend, true))),
      V.kpi(Object.assign({ title: 'Tin nhắn từ quảng cáo', value: U.int(t.msgs), spark: series('msgs') }, adCmp(r.delta.msgs))),
      V.kpi({ title: 'Bài có chạy', value: U.int(t.running), sub: `${U.int(r.ads.filter((a) => a.run === 'on').length)} bài hiện còn chạy` }),
      V.kpi(Object.assign({ title: 'Doanh thu thuần', value: U.short(t.sale), sub: why || (t.sale ? `quảng cáo / doanh thu ${U.pct0(t.spend / t.sale, 1)}` : ''), spark: series('sale') }, plain ? {} : cmp(r.delta.sale))),
      V.kpi(Object.assign({ title: 'Số đơn', value: U.int(t.orders), sub: why, spark: series('orders') }, plain ? {} : cmp(r.delta.orders)))));

    const tables = M.dayTables({ doc, lines, block, r, dates, when, today, redraw, goals, st });
    lay.chart(h('div', { style: gap }, tables.watch));
    const adDays = Object.keys(doc.days).sort();
    const heat = adDays.length ? M.charts.priceHeat({ from: dates[0], rows: M.insight.daily({ days: doc.days, lines, from: adDays[0], to: adDays[adDays.length - 1], block }).filter((x) => x.ads), day,
      onDay: go }) : null;
    if (heat) lay.chart(h('div', { style: gap }, heat));
    lay.table(tables.list.map((el) => h('div', { style: gap }, el)));
  };
})();
