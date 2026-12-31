/* Hình của trang Tổng quan chung · Theo ngày: 30 ngày chồng nguồn, trung bình 28 ngày hai năm, theo thứ, món tăng giảm */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const V = SD.vc;
  const S = SD.dayStats;
  const { SOURCES } = SD.total;
  const NS = (SD.tday = SD.tday || {});

  const WEEK = [1, 2, 3, 4, 5, 6, 0];
  const NAME = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const money = { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.vnd(c.parsed.y)} đ` } };
  const back = (day, n) => Array.from({ length: n }, (_, i) => S.shift(day, i - n + 1));

  /* cột chồng theo ngày, dùng chung cho hai biểu đồ dưới. o: src, onDay, stack. strong(ngày): cột đậm */
  const bars = (o, by, dates, strong) => (o.stack || SD.total.sources().filter((c) => o.src.has(c.k))).filter(Boolean).map((c) => ({ type: 'bar', label: c.name, data: dates.map((d) => (by.has(d) ? by.get(d).ch[c.k] : null)), backgroundColor: dates.map((d) => c.color + (strong(d) ? '' : '80')), stack: 's', order: 2 }));
  const barCard = (title, hint, o, by, dates, datasets) => V.card(title, hint, U.chart({
    type: 'bar',
    data: { labels: dates.map((d) => U.dateS(d)), datasets },
    options: { interaction: { mode: 'index', intersect: false }, onClick: (_, els) => { if (els.length && by.has(dates[els[0].index])) o.onDay(dates[els[0].index]); }, plugins: { legend: { position: 'bottom' }, tooltip: money }, scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: U.shortAxis } } } },
  }));

  /* o: all (mọi ngày đã cộng theo nguồn chọn), series (ngày đủ nguồn), day, src, onDay.
     stack: [{ k, name, color }] khi nguồn không phải cửa hàng (vd. kênh của Doanh số Online), khóa khớp all[].ch */
  NS.recent = (o) => {
    const by = new Map(o.all.map((x) => [x.d, x]));
    const dates = back(o.day, 30);
    const line = { type: 'line', label: 'Trung bình 7 ngày', data: S.rolling(o.series, dates, 7), borderColor: '#e2b007', backgroundColor: '#e2b007', pointRadius: 0, tension: 0.3, stack: 'avg', order: 1 };
    return barCard('30 ngày đến ngày đang xem', 'Cột đậm là ngày đang xem, đường vàng là trung bình 7 ngày. Bấm cột để chuyển ngày', o, by, dates, [...bars(o, by, dates, (d) => d === o.day), line]);
  };

  /* mọi ngày của kỳ đang chọn (Theo kỳ). o: list (ngày có số, thứ tự bất kỳ), src, title, onDay. Ngày không có số để trống */
  NS.periodBars = (o) => {
    const by = new Map(o.list.map((x) => [x.d, x]));
    const sorted = [...by.keys()].sort();
    const last = sorted[sorted.length - 1];
    const dates = [];
    for (let d = sorted[0]; d <= last; d = S.shift(d, 1)) dates.push(d);
    return barCard(o.title, SD.vat.Word() + ', chia theo nguồn. Cột nhạt là ngày chưa hết. Bấm cột để mở ngày', o, by, dates, bars(o, by, dates, (d) => !(by.get(d) || {}).partial));
  };

  NS.baseName = (list, mode) => (!list.length ? '' : mode === 'avg7' ? `TB ${list.length} ngày trước` : mode === 'year' || mode === 'date' ? U.dateVN(list[0].d) : U.dateS(list[0].d));

  /* hai thẻ: 7 ngày đến ngày đang xem (ngày chưa hết thì đến hôm trước) so 7 ngày trước và so năm trước */
  /* opt: note (nguồn số), onDay(ngày) cho popup chi tiết */
  NS.weekKpis = (series, day, partial, opt = {}) => {
    const end = partial ? S.shift(day, -1) : day;
    const last = S.total(series, end, 7);
    const card = (title, back) => {
      const other = S.total(series, S.shift(end, -back), 7);
      return last === null || other === null ? V.kpi({ title, value: '–', sub: 'thiếu ngày để so' }) : SD.drill.kpi({ title, value: U.short(last), delta: SD.calc.pct(last, other), cmpText: 'vs ' + U.short(other) }, () => SD.drill.week(series, day, partial, back, opt));
    };
    return [card('7 ngày qua so 7 ngày trước', 7), card('7 ngày qua so năm trước', 364)];
  };

  /* ngày đông, bình thường hay vắng so với 28 ngày trước đó */
  /* chữ Đông / Vắng tô màu (.lv-high xanh lá, .lv-low cam đậm), Bình thường giữ màu chữ thường */
  NS.levelTag = (text) => {
    const key = Object.keys(S.LEVEL).find((k) => S.LEVEL[k] === text);
    return key ? SD.u.h('span', { class: 'lv-' + key }, text) : text;
  };

  NS.levelKpi = (series, day, partial, opt) => {
    const lv = S.level(series, day);
    return SD.drill.kpi({ title: 'Ngày này', value: lv ? NS.levelTag(S.LEVEL[lv]) : '–', sub: lv ? 'so với 28 ngày trước: Đông là 25% cao nhất, Vắng là 25% thấp nhất' : partial ? 'ngày chưa hết' : 'chưa đủ 14 ngày để xếp' }, () => SD.drill.level(series, day, opt));
  };

  /* thứ × giờ của 8 tuần đến ngày đang xem, cộng các chuỗi đang chọn (days: SD.totalDay.build) */
  NS.hourGrid = (days, day, src) => {
    const cm = SD.totalDay.maskOf(src);
    const from = S.shift(day, -55);
    const hoursOf = (x) => {
      const out = {};
      for (const m of [cm && x.sd ? SD.dayModel.hours(x.sd, cm) : null, src.has('mo') && x.mo ? x.mo.hours : null]) {
        for (const [hh, [n, r]] of Object.entries(m || {})) { const t = out[hh] || (out[hh] = [0, 0]); t[0] += n; t[1] += r; }
      }
      return out;
    };
    return V.hourHeat(days.filter((x) => x.d >= from && x.d <= day && !x.partial).map((x) => ({ d: x.d, hours: hoursOf(x) })));
  };

  /* thời vụ: trung bình 28 ngày, năm đang xem và năm trước đặt chồng theo ngày dương lịch */
  NS.season = (o) => {
    const year = Number(o.day.slice(0, 4));
    const dates = Array.from({ length: 366 }, (_, i) => S.shift(year + '-01-01', i)).filter((d) => d.startsWith(String(year)));
    const prev = dates.map((d) => (year - 1) + d.slice(4));
    const set = (label, list, color, limit) => ({ label, data: S.rolling(o.series, list, 28).map((v, i) => (limit && list[i] > limit ? null : v)), borderColor: color, backgroundColor: color, pointRadius: 0, borderWidth: 2, tension: 0.3 });
    return V.card('Thời vụ: trung bình 28 ngày', `Năm ${year} so với ${year - 1}. Đường cao hơn là giai đoạn bán mạnh hơn`, U.chart({
      type: 'line',
      data: { labels: dates.map((d) => d.slice(8) + '/' + d.slice(5, 7)), datasets: [set('Năm ' + year, dates, '#6f7cff', o.day), set('Năm ' + (year - 1), prev, '#a3a8c7')] },
      options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: money }, scales: { x: { ticks: { maxTicksLimit: 12 } }, y: { ticks: { callback: U.shortAxis } } } },
    }));
  };

  NS.week = (o) => {
    const from = S.shift(o.day, -55);
    const list = o.series.filter((x) => !x.partial && x.d >= from && x.d <= o.day);
    const wd = (d) => new Date(d + 'T00:00:00Z').getUTCDay();
    const rows = WEEK.map((k) => { const same = list.filter((x) => wd(x.d) === k); return { k, days: same.length, avg: same.length ? same.reduce((a, x) => a + x.v, 0) / same.length : 0 }; });
    return V.card('Thứ nào đông', 'Trung bình 8 tuần đến ngày đang xem, cột đậm là thứ của ngày đó', U.chart({
      type: 'bar',
      data: { labels: rows.map((r) => NAME[r.k]), datasets: [{ label: 'Trung bình', data: rows.map((r) => Math.round(r.avg)), backgroundColor: rows.map((r) => (r.k === wd(o.day) ? '#6f7cff' : '#6f7cff80')), borderRadius: 4 }] },
      options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` TB ${U.vnd(c.parsed.y)} đ (${rows[c.dataIndex].days} ngày)` } } }, scales: { y: { ticks: { callback: U.shortAxis } } } },
    }));
  };

  /* items: [{ name, dr }]: 6 món tăng nhiều nhất và 6 món giảm nhiều nhất so với mốc */
  NS.movers = (items, baseName) => {
    const sorted = items.filter((x) => x.dr).sort((a, b) => b.dr - a.dr);
    const list = [...sorted.filter((x) => x.dr > 0).slice(0, 6), ...sorted.filter((x) => x.dr < 0).slice(-6)];
    if (!list.length) return null;
    /* cắt giữa: tên cùng một dòng hàng chỉ khác nhau ở màu và cỡ cuối tên */
    const max = window.innerWidth < 700 ? 22 : 46;
    const short = (t) => (t.length > max ? t.slice(0, Math.floor(max * 0.35)) + '…' + t.slice(-Math.ceil(max * 0.65)) : t);
    return V.card('Món làm ngày này khác đi', 'Chênh doanh thu so với ' + baseName + ': xanh là bán hơn, đỏ là bán kém', U.chart({
      type: 'bar',
      data: { labels: list.map((x) => short(x.name)), datasets: [{ data: list.map((x) => Math.round(x.dr)), backgroundColor: list.map((x) => (x.dr > 0 ? '#22c55e' : '#f0527a')), borderRadius: 4 }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { title: (c) => list[c[0].dataIndex].name, label: (c) => ` ${U.vnd(c.parsed.x)} đ` } } }, scales: { x: { ticks: { callback: U.shortAxis } } } },
    }));
  };
})();
