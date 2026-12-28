/* Bán theo giờ (dùng chung trang Theo ngày của SUNDAY và Tổng quan chung). Giờ: { 'HH': [hóa đơn, doanh thu] }.
   SD.vc.hourChart({ title, cur, base: SD.dayStats.meanHours(...), color }); SD.vc.hourHeat([{ d, hours }]) */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  const U = SD.u;
  const V = SD.vc;

  const axis = (...maps) => [...new Set(maps.flatMap((m) => Object.keys(m || {})))].sort();
  const one = (n) => (Number.isInteger(n) ? U.int(n) : n.toFixed(1).replace('.', ','));

  V.hourChart = (o) => {
    const keys = axis(o.cur, o.base.hours);
    if (!keys.length) return V.card(o.title, '', h('div', { class: 'mute' }, 'Chưa có giờ bán. Số SUNDAY cần nhập lại file chi tiết; moments có từ ngày kéo được giờ.'));
    const at = (m, k) => (m && m[k]) || [0, 0];
    return V.card(o.title, o.cur ? (o.base.days ? `Cột là ngày đang xem, đường là trung bình ${o.base.days} ngày trước` : 'Chưa có ngày trước để so') : 'Ngày đang xem chưa có giờ bán; đường là trung bình các ngày trước', U.chart({
      type: 'bar',
      data: { labels: keys.map((k) => Number(k) + 'h'), datasets: [
        { type: 'bar', label: 'Ngày đang xem', data: keys.map((k) => Math.round(at(o.cur, k)[1])), backgroundColor: o.color, borderRadius: 4, order: 2 },
        { type: 'line', label: 'Bình thường', data: keys.map((k) => Math.round(at(o.base.hours, k)[1])), borderColor: '#94a3b8', backgroundColor: '#94a3b8', borderDash: [5, 4], pointRadius: 2, tension: 0.3, order: 1 },
      ] },
      options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.vnd(c.parsed.y)} đ · ${one(at(c.datasetIndex ? o.base.hours : o.cur, keys[c.dataIndex])[0])} hóa đơn` } } }, scales: { y: { ticks: { callback: U.shortAxis } } } },
    }));
  };

  /* thứ × giờ: trung bình mỗi ngày cùng thứ, để thấy khung giờ đông */
  const SHOW_HEAT = false; // đang ẩn theo yêu cầu (12/2026): số trong ô khó hiểu; đổi thành true để hiện lại
  V.hourHeat = (days) => {
    if (!SHOW_HEAT) return null;
    const WEEK = [1, 2, 3, 4, 5, 6, 0];
    const NAME = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    const list = days.filter((x) => x.hours && Object.keys(x.hours).length);
    const keys = axis(...list.map((x) => x.hours));
    if (!keys.length) return null;
    const rows = WEEK.map((wd) => {
      const same = list.filter((x) => new Date(x.d + 'T00:00:00Z').getUTCDay() === wd);
      return { wd, days: same.length, v: keys.map((k) => (same.length ? same.reduce((a, x) => a + ((x.hours[k] || [0, 0])[1]), 0) / same.length : 0)) };
    });
    const paint = V.heatBg(Math.max(1, ...rows.flatMap((r) => r.v)));
    return V.card('Giờ nào đông theo thứ', 'Triệu đồng mỗi giờ, trung bình 8 tuần đến ngày đang xem. Màu đậm là đông', h('div', { class: 'tw heat', style: { maxHeight: 'none' } }, h('table', { class: 't' },
      h('thead', null, h('tr', null, h('th', null, 'Thứ'), keys.map((k) => h('th', { class: 'num' }, Number(k) + 'h')))),
      h('tbody', null, rows.map((r) => h('tr', null, h('td', null, NAME[r.wd]), r.v.map((v, i) => h('td', { class: 'num', style: { background: r.days ? paint(v) : '' }, title: `${NAME[r.wd]} ${Number(keys[i])}h: ${U.vnd(Math.round(v))} đ (${r.days} ngày)` }, v ? (v / 1e6).toFixed(1).replace('.', ',') : ''))))))));
  };
})();
