/* Marketing, tab Cả tháng: phần "Số chi tiết" (biểu đồ doanh thu và chi theo ngày, bảng chỉ số theo ngày, bảng chiến dịch). */
(function () {
  'use strict';
  const SD = window.SD;
  const M = SD.marketing;
  const table = {}; // giữ thứ tự bảng chiến dịch khi vẽ lại
  const gap = { marginTop: '14px' };

  /* view = M.build của tháng; before, range: cùng số ngày của kỳ đem so (không có thì null) */
  M.monthTables = ({ doc, view, month, block, before, range, vs }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const K = SD.compare;
    if (!view.rows.length) return [];
    const t = view.total;
    const soFar = view.rows.filter((r) => r.d <= view.end);
    const series = (label, key, color) => ({ type: 'bar', label, backgroundColor: color, data: view.rows.map((r) => Math.round(r[key])) });
    const chart = V.card('Doanh thu và chi Meta theo ngày', 'Cùng một trục, đơn vị đồng', U.chart({
      type: 'bar',
      data: { labels: view.rows.map((r) => U.dateS(r.d)), datasets: [series('Doanh thu', 'sale', '#7a6cff'), series('Chi Meta', 'spend', '#ffb26b')] },
      options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.vnd(c.parsed.y)} đ` } } }, scales: { y: { ticks: { callback: U.shortAxis } } } },
    }));

    const social = block === 'social';
    const metrics = [['Doanh thu', 'sale', U.vnd], ['Chi Meta', 'spend', U.vnd], ['CIR%', 'cir', (v) => U.pct0(v, 2)], ['Số đơn', 'orders', U.int], ['Sản phẩm', 'units', U.int],
      ['Trung bình mỗi đơn', 'aov', U.vnd], ['Chi phí mỗi đơn', 'cpo', U.vnd], ['Tin nhắn', 'msgs', U.int], ['Chi phí mỗi tin', 'cpmsg', U.vnd],
      social ? ['Tỷ lệ chốt (đơn / tin)', 'cr', (v) => U.pct0(v, 2)] : null, ['Lượt hiển thị', 'impr', U.int], ['Lượt bấm link', 'clicks', U.int], ['CTR', 'ctr', (v) => U.pct0(v, 2)]].filter(Boolean);
    const cell = (text) => h('td', { class: 'num' }, text);
    const A = M.advice;
    const judge = (key, r) => (key === 'cpmsg' && r.d <= view.end ? A.price(r.cpmsg, t.cpmsg, r.chatMsgs) : null); // không chấm một ngày theo doanh thu
    const lower = ['spend', 'cir', 'cpo', 'cpmsg']; // các dòng này giảm là tốt
    const change = (key) => { const v = before ? K.change(t[key], before[key]) : undefined; return v === undefined ? '—' : U.delta(v, { invert: lower.includes(key) }); };
    const byDay = V.card('Theo ngày', 'Cuộn ngang để xem hết tháng; ngày có dấu * chưa đủ số' + (before ? ` · Δ ${vs}` : ''), U.sheet.table(
      [['Chỉ số'], ['MTD', true], ['Δ so kỳ', true], ['Diễn biến'], ...view.rows.map((r) => [U.dateS(r.d) + (r.d > view.end ? ' *' : ''), true])],
      metrics.map(([label, key, fmt]) => h('tr', null, h('td', null, label), cell(fmt(t[key])), cell(change(key)), h('td', null, t[key] === null ? '–' : U.spark(soFar.map((r) => r[key] || 0))), view.rows.map((r) => cell(U.tip(fmt(r[key]), judge(key, r)))))),
      null, 'matrix'));

    /* chỉ chấm giá tin nhắn cho chiến dịch có mục tiêu nhắn tin (biết được với các bài trong 14 ngày gần đây) */
    const rows = M.campaigns({ days: doc.days, month, block, end: view.end });
    const msgGoal = new Set(Object.values((doc.ads && doc.ads.info) || {}).filter((i) => M.goalOf(i.objective) === 'msgs').map((i) => i.campaign));
    const chats = rows.filter((c) => msgGoal.has(c.name) && c.block === 'social');
    const msgs = chats.reduce((a, c) => a + c.msgs, 0);
    const mean = msgs ? chats.reduce((a, c) => a + c.spend, 0) / msgs : null;
    const past = before ? new Map(M.campaigns({ days: doc.days, month: range.from.slice(0, 7), block, end: range.to }).map((c) => [c.name, c])) : null;
    /* số bài còn chạy của từng chiến dịch; chỉ biết với các bài trong 14 ngày gần đây */
    const running = new Map();
    if (doc.ads) {
      const state = M.runState(doc.ads, SD.periods.today());
      for (const [id, i] of Object.entries(doc.ads.info)) if (state(id) === 'on') running.set(i.campaign, (running.get(i.campaign) || 0) + 1);
    }
    const daily = new Map(rows.map((c) => [c.name, []]));
    soFar.forEach((r, i) => (doc.days[r.d] || []).forEach(([name, spend]) => { const list = daily.get(name); if (list) list[i] = (list[i] || 0) + spend; }));
    const delta = (k, label, key, invert) => K.deltaCol(k, label, (r) => K.change(r[key], past.get(r.name) ? past.get(r.name)[key] : 0), invert ? { fmt: (v) => (v === '' ? '—' : U.delta(v, { invert: true })) } : undefined);
    const campaigns = V.card('Theo chiến dịch', 'Cộng từ đầu tháng đến ngày tính MTD' + (before ? ` · Δ ${vs}` : ''), U.dataTable({
      rows, state: table, sort: { k: 'spend', dir: 'desc' }, cols: [
        { k: 'name', label: 'Chiến dịch', get: (r) => r.name, cls: 'wrap' },
        { k: 'block', label: 'Khối', get: (r) => (r.block === 'shopee' ? 'Shopee' : 'Social') },
        ...(doc.ads ? [{ k: 'running', label: 'Bài đang chạy', num: true, get: (r) => running.get(r.name) || 0, fmt: (v) => (v ? U.int(v) : h('span', { class: 'dl flat' }, 'Không chạy')) }] : []),
        { k: 'spend', label: 'Chi Meta', num: true, get: (r) => r.spend, fmt: U.vnd },
        { k: 'msgs', label: 'Tin nhắn', num: true, get: (r) => r.msgs, fmt: U.int },
        { k: 'cpmsg', label: 'Chi phí mỗi tin', num: true, sum: false, get: (r) => r.cpmsg, fmt: (v, r) => (v === null || v === undefined ? '–' : U.tip(U.vnd(v), r && r.block === 'social' && msgGoal.has(r.name) ? A.price(v, mean, r.msgs) : null)) },
        { k: 'clicks', label: 'Bấm link', num: true, get: (r) => r.clicks, fmt: U.int },
        { k: 'ctr', label: 'CTR', num: true, sum: false, get: (r) => r.ctr, fmt: (v) => U.pct0(v, 2) },
        ...(past ? [delta('dspend', 'Δ chi', 'spend', true), delta('dmsgs', 'Δ tin nhắn', 'msgs')] : []),
        K.sparkCol('Chi theo ngày', (r) => Array.from(soFar, (_, i) => (daily.get(r.name) || [])[i] || 0)),
      ] }).el);

    return [chart, byDay, campaigns].map((el) => h('div', { style: gap }, el));
  };
})();
