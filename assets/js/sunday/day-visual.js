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

  /* câu giải thích dùng chung cho trang Theo ngày của SUNDAY và Tổng quan chung */
  NS.whyNoDays = (sales) => {
    const last = DM.lastImport(sales);
    const from = last && !last.daily ? ` Lần nhập gần nhất (${U.dtVN(last.at)}) dùng file "${last.file}", file này không có số theo ngày.` : '';
    return [from + ' Vào ', h('a', { href: '#data' }, 'Dữ liệu & Import'), ' nhập file "Chi tiết doanh thu theo hóa đơn và mặt hàng".'];
  };

  /* o: days (mọi ngày), month, day (đang chọn), cm, keep, onDay */
  NS.monthChart = (o) => {
    const list = o.days.filter((x) => x.m === o.month);
    const chans = V.CH_ORDER.filter((i) => o.cm & (1 << i));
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

  NS.heat = (o) => {
    const note = !SD.vat.on() && o.days.some((x) => x.m < '2026') ? '. Trước 2026, số chưa VAT = số trong file chia 1,08' : '';
    return V.dayHeat({ rows: o.days.map((x) => ({ d: x.d, r: DM.sum(x, o.cm, o.keep).r, partial: x.partial })), vat: true, day: o.day, onDay: o.onDay, hint: note });
  };
})();
