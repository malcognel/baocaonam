/* Hình của trang SUNDAY · Theo ngày: cột từng ngày trong tháng, trung bình theo thứ, bản đồ nhiệt mọi ngày */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  const U = SD.u;
  const V = SD.vc;
  const DM = SD.dayModel;
  const NS = (SD.sday = SD.sday || {});

  const WEEK = [1, 2, 3, 4, 5, 6, 0];
  const WEEK_NAME = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

  /* o: days (mọi ngày), month, day (đang chọn), cm, keep, onDay */
  NS.monthChart = (o) => {
    const list = o.days.filter((x) => x.m === o.month);
    const chans = [0, 1, 2].filter((i) => o.cm & (1 << i));
    return V.card('Doanh thu từng ngày · ' + U.monthVN(o.month), 'Cột đậm là ngày đang xem. Bấm cột để chuyển ngày', U.chart({
      type: 'bar',
      data: { labels: list.map((x) => U.dateS(x.d)), datasets: chans.map((i) => ({ label: V.CH_NAME[i], data: list.map((x) => DM.sum(x, 1 << i, o.keep).r), backgroundColor: list.map((x) => V.CH_COL[i] + (x.d === o.day ? '' : '73')), borderRadius: 3, stack: 's' })) },
      options: { interaction: { mode: 'index', intersect: false }, onClick: (_, els) => { if (els.length) o.onDay(list[els[0].index].d); },
        plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.vnd(c.parsed.y)}` } } },
        scales: { y: { stacked: true, ticks: { callback: (v) => U.short(v) } }, x: { stacked: true } } },
    }));
  };

  NS.weekChart = (o) => {
    const by = DM.byWeekday(o.days, o.cm, o.keep);
    return V.card('Trung bình theo thứ', 'Mọi ngày đã có số: thứ nào đông, thứ nào vắng', U.chart({
      type: 'bar',
      data: { labels: WEEK.map((k) => WEEK_NAME[k]), datasets: [{ data: WEEK.map((k) => by[k].avg), backgroundColor: '#6f7cff', borderRadius: 4 }] },
      options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` TB ${U.vnd(c.parsed.y)} (${by[WEEK[c.dataIndex]].days} ngày)` } } }, scales: { y: { ticks: { callback: (v) => U.short(v) } } } },
    }));
  };

  /* mỗi hàng một tháng, mỗi ô một ngày; số trong ô tính bằng triệu đồng */
  NS.heat = (o) => {
    const months = [...new Set(o.days.map((x) => x.m))].reverse();
    const by = new Map(o.days.map((x) => [x.d, { x, r: DM.sum(x, o.cm, o.keep).r }]));
    const paint = V.heatBg(Math.max(1, ...[...by.values()].map((v) => v.r)));
    const cell = (m, day) => {
      const d = m + '-' + String(day).padStart(2, '0');
      const v = by.get(d);
      if (!v) return h('td', { class: 'num' });
      return h('td', { class: 'num', style: { background: paint(v.r), cursor: 'pointer', fontWeight: d === o.day ? '800' : '' }, title: `${U.dateVN(d)}: ${U.vnd(v.r)} đ${v.x.partial ? ' (chưa hết ngày)' : ''}`, onclick: () => o.onDay(d) }, Math.round(v.r / 1e6) + (v.x.partial ? '*' : ''));
    };
    const nums = Array.from({ length: 31 }, (_, i) => i + 1);
    const vat = months.some((m) => m < '2026') ? '. Chưa VAT (trước 2026 = số trong file chia 1,08)' : '';
    return V.card('Bản đồ nhiệt theo ngày', 'Triệu đồng. Màu đậm là ngày bán nhiều. * là ngày chưa hết. Bấm ô để xem ngày đó' + vat, h('div', { class: 'tw heat', style: { maxHeight: 'none' } }, h('table', { class: 't' },
      h('thead', null, h('tr', null, h('th', null, 'Tháng'), nums.map((n) => h('th', { class: 'num' }, n)))),
      h('tbody', null, months.map((m) => h('tr', null, h('td', null, U.monthVN(m)), nums.map((n) => cell(m, n))))))));
  };
})();
