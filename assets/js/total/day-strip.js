/* Dải ngày hiện hành đầu trang Tổng quan chung: tổng, mức đông vắng, so trung bình 7 ngày, bấm mở tab Theo ngày */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  const U = SD.u;
  const V = SD.vc;
  const S_ = SD.dayStats;
  const T = SD.totalDay;

  SD.total.dayStrip = (S) => {
    const days = T.build(S.sales, S.mom, SD.tday.today());
    const src = new Set(SD.total.SOURCES.map((s) => s.k));
    const d = SD.dayStats.current(days, SD.tday.today(), (x) => T.have(x, src).size);
    const day = d && days.find((x) => x.d === d);
    if (!day) return null;
    const got = T.have(day, src);
    if (!got.size) return null;
    const series = T.series(days, got, null);
    const cur = series.find((x) => x.d === d);
    const base = SD.dayModel.baseDays(series, d, 'avg7');
    const avg = base.length ? base.reduce((a, x) => a + x.v, 0) / base.length : null;
    const lv = S_.level(series, d);
    const part = [cur.sd === null ? 'SUNDAY chưa nhập' : 'SUNDAY ' + U.short(cur.sd), cur.mo === null ? 'moments chưa có' : 'moments ' + U.short(cur.mo)].join(' · ');
    return V.card(U.dateVN(d) + (lv ? ' · ' + S_.LEVEL[lv] : ''), part + ' · ' + SD.vat.word(), h('div', { class: 'kpi' },
      h('div', { class: 'v' }, U.short(cur.v)),
      h('div', { class: 'd' }, avg === null || day.partial ? (day.partial ? h('span', { class: 'mute' }, 'ngày chưa hết') : null) : [U.delta(SD.calc.pct(cur.v, avg)), h('span', { class: 'mute' }, `vs TB ${base.length} ngày trước`)]),
      h('button', { class: 'btn', style: { marginTop: '10px' }, onclick: () => SD.tday.open(d) }, 'Xem chi tiết ngày')));
  };
})();
