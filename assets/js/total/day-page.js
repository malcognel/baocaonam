/* Trang Tổng quan chung · Theo ngày: một ngày đông hay vắng, so với mốc, bán gì, bán giờ nào, thời vụ.
   Mốc chính là trung bình 7 ngày trước: thử trên số 2026 thì sát hơn hôm trước và cùng thứ tuần trước */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;
  const D = SD.data;
  const DM = SD.dayModel;
  const S_ = SD.dayStats;
  const T = SD.totalDay;
  const NS = (SD.tday = SD.tday || {});
  const flt = { base: 'avg7', src: new Set(SD.total.SOURCES.map((s) => s.k)), groups: null };

  const gap = { marginTop: '14px' };
  const today = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
  const mean = (list, k) => { const v = list.map((x) => x[k]).filter((x) => x !== null); return v.length ? v.reduce((a, x) => a + x, 0) / v.length : null; };
  const join = (src) => SD.total.sources().filter((c) => src.has(c.k)).map((c) => c.name).join(', ');

  NS.today = today;
  NS.open = (d) => SD.state.showTab('total', 'day', d);

  SD.views['total-days'] = (S) => {
    const root = h('div');
    let failed = null;
    const draw = () => {
      U.destroyCharts();
      root.replaceChildren();
      const lay = V.page(root);
      const days = T.build(S.sales, S.mom, today());
      const info = (sku) => S.sales.products[sku] || [sku, 'Nhóm khác'];
      const keep = flt.groups ? (sku) => flt.groups.has(info(sku)[1]) : null;
      const src = new Set([...flt.src].filter((k) => !(keep && k === 'mo')));
      if (!S.mom) lay.alert(failed ? V.banner('warn', 'Không tải được dữ liệu moments: ' + failed) : V.banner('info', 'Đang tải dữ liệu moments…'));
      if (!days.length) { lay.alert(V.banner('info', 'Chưa có số theo ngày. Vào ', h('a', { href: '#data' }, 'Dữ liệu & Import'), ' nhập file chi tiết hóa đơn.')); return; }
      const picked = days.some((x) => x.d === S.dayPick.total);
      const shown = picked ? S.dayPick.total : S_.current(days, today(), (x) => T.have(x, src).size);
      const day = days.find((x) => x.d === shown);
      const go = (d) => { S.dayPick.total = d; draw(); };
      V.setChOrder((i) => (day.sd ? SD.dayModel.sum(day.sd, 1 << i, keep).r : 0)); // theo doanh thu ngày đang xem
      lay.filter(V.dayCard({ dates: days.map((x) => x.d), day: day.d, onDay: go, base: flt.base, onBase: (k) => { flt.base = k; draw(); } },
        SD.total.sourceRow(S, flt, draw)));
      lay.alert(V.staleDay(day.d, today(), picked));
      const got = T.have(day, src);
      const missing = new Set([...src].filter((k) => !got.has(k)));
      const noSd = [...missing].some((k) => k !== 'mo');
      if (missing.size) lay.alert(V.banner('warn', h('b', null, U.dateVN(day.d) + ' chưa có số ' + join(missing) + '. '), 'Số bên dưới chỉ gồm ' + (join(got) || 'không nguồn nào') + '.', ...(noSd ? SD.sday.whyNoDays(S.sales) : [])));
      if (!got.size) return;
      if (day.partial) lay.alert(V.banner('warn', h('b', null, U.dateVN(day.d) + ' chưa hết ngày: '), 'đừng so với ngày đã bán xong.'));

      const all = days.map((x) => T.pick(x, got, keep));
      const series = T.series(days, got, keep);
      const cur = series.find((x) => x.d === day.d);
      const base = DM.baseDays(series, day.d, flt.base);
      const baseName = NS.baseName(base, flt.base);
      const vs = (v, b) => (base.length && b !== null && !day.partial ? { delta: C.pct(v, b), cmpText: 'vs ' + baseName } : {});
      const ctx = { S, days, day, cur, base, baseName, got, keep };
      const only = { sd: ['off', 'kg', 'onl'], mo: ['mo'] };
      /* thẻ của một chuỗi thì báo cáo trong popup chỉ tính chuỗi đó; bấm sang ngày khác thì đóng popup */
      const card = (o, kind) => SD.drill.kpi(o, () => Object.assign(SD.totalDrill.day(ctx, kind), {
        reports: (l) => {
          const keys = only[kind.replace('N', '')];
          reports(l, keys ? new Set(keys.filter((k) => got.has(k))) : got, (d) => { SD.drill.closeAll(); go(d); });
        },
      }));
      const opt = { note: SD.vat.Word() + ': ' + join(got) + '.', onDay: go };
      const chain = (name, v, k) => (v === null ? null : card(Object.assign({ title: name, value: U.short(v), sub: base.length ? undefined : 'chưa có ngày làm mốc' }, vs(v, mean(base, k))), k));
      const bills = (name, n, money, kn, kv) => {
        if (n === null) return null;
        const bn = mean(base, kn), bv = mean(base, kv);
        return card(Object.assign({ title: 'Hóa đơn ' + name, value: U.int(n), sub: n ? 'TB ' + U.short(money / n) + ' mỗi hóa đơn' + (bn ? ' (mốc ' + U.short(bv / bn) + ')' : '') : undefined }, vs(n, bn)), kn);
      };
      lay.kpi(V.kpiGrid({},
        card(Object.assign({ hero: true, title: (missing.size ? 'Chỉ ' + join(got) : 'Doanh thu') + ' · ' + U.dateVN(day.d), value: U.short(cur.v), sub: SD.vat.alt() + ' ' + U.short(cur.g) }, vs(cur.v, mean(base, 'v'))), 'all'),
        NS.levelKpi(series, day.d, day.partial, opt),
        chain('SUNDAY', cur.sd, 'sd'), noSd && cur.sd === null ? V.kpi({ title: 'SUNDAY', value: '–', sub: 'chưa có số theo ngày, chưa cộng vào tổng' }) : null, chain('moments', cur.mo, 'mo'),
        bills('SUNDAY', cur.sdN, cur.sd, 'sdN', 'sd'), bills('moments', cur.moN, cur.mo, 'moN', 'mo'),
        NS.weekKpis(series, day.d, day.partial, opt)));

      reports(lay, got, go);

      /* mọi khối báo cáo của ngày theo tập nguồn got; popup chi tiết gọi lại với một nguồn */
      function reports(lay, got, go) {
        const all = days.map((x) => T.pick(x, got, keep));
        const series = T.series(days, got, keep);
        const cur = series.find((x) => x.d === day.d);
        const base = DM.baseDays(series, day.d, flt.base);
        const baseName = NS.baseName(base, flt.base);
        const o = { all, series, day: day.d, src: got, onDay: go };
        const items = NS.items(S, cur, base);
        /* thứ tự khối: bán gì từng nguồn, từng ngày trong tháng, 30 ngày, bản đồ nhiệt, rồi các báo cáo còn lại.
           Bảng cũng xếp vào chart vì khung trang luôn đặt lay.table sau biểu đồ */
        lay.chart(NS.soldBySource({ S, days, day, base, baseName, got, keep }));
        const rows = all.filter((x) => x.d.slice(0, 7) === day.d.slice(0, 7) && (x.sd !== null || x.mo !== null)).map((x) => Object.assign({ lv: S_.LEVEL[S_.level(series, x.d)] || '' }, x));
        lay.chart(h('div', { style: gap }, NS.dayTable(day.d.slice(0, 7), rows, got, (d) => { go(d); root.scrollIntoView(); })));
        lay.chart(h('div', { style: gap }, NS.recent(o)));
        lay.chart(h('div', { style: gap }, V.dayHeat({ rows: series.map((x) => ({ d: x.d, r: x.v, g: x.g, partial: x.partial })), vat: true, day: day.d, onDay: go, hint: '. Gồm: ' + join(got) })));
        lay.chart(h('div', { class: 'grid g21', style: gap }, NS.season(o), NS.week(o)));
        const before = days.filter((x) => x.d < day.d && x.d >= S_.shift(day.d, -28) && !x.partial);
        const hourCards = [];
        const cm = T.maskOf(got);
        if (cm) hourCards.push(V.hourChart({ title: 'SUNDAY theo giờ', color: '#6f7cff', cur: day.sd && DM.hours(day.sd, cm), base: S_.meanHours(before.map((x) => x.sd && DM.hours(x.sd, cm))) }));
        if (got.has('mo') && !keep) hourCards.push(V.hourChart({ title: 'moments theo giờ', color: '#3fc1c9', cur: day.mo.hours, base: S_.meanHours(before.map((x) => x.mo && x.mo.hours)) }));
        if (hourCards.length) lay.chart(h('div', { class: hourCards.length > 1 ? 'grid g2' : '', style: gap }, hourCards));
        const heat = keep ? null : NS.hourGrid(days, day.d, got);
        if (heat) lay.chart(h('div', { style: gap }, heat));
        const movers = base.length ? NS.movers(items.filter((x) => x.dr !== null), baseName) : null;
        if (movers) lay.chart(h('div', { style: gap }, movers));
      }
    };
    draw();
    if (!S.mom) {
      SD.loadMoments(S).then(() => { if (root.isConnected) draw(); })
        .catch((e) => { failed = D.getSettings().cloudKey ? e.message : 'chưa đăng nhập Drive'; if (root.isConnected) draw(); });
    }
    return root;
  };
})();
