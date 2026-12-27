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
  const flt = { day: null, base: 'avg7', src: new Set(SD.total.SOURCES.map((s) => s.k)), groups: null };

  const gap = { marginTop: '14px' };
  const today = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
  const mean = (list, k) => { const v = list.map((x) => x[k]).filter((x) => x !== null); return v.length ? v.reduce((a, x) => a + x, 0) / v.length : null; };
  const join = (src) => SD.total.SOURCES.filter((c) => src.has(c.k)).map((c) => c.name).join(', ');

  NS.today = today;
  NS.open = (d) => { flt.day = d; location.hash = 'total-days'; };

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
      if (!days.some((x) => x.d === flt.day)) flt.day = T.latest(days, src);
      const at = days.findIndex((x) => x.d === flt.day);
      const day = days[at];
      const go = (d) => { flt.day = d; draw(); };
      const step = (n, label) => h('button', { class: 'btn', disabled: !days[at + n], onclick: () => go(days[at + n].d) }, label);
      /* ngày luôn hiện; mốc và nguồn thu vào nút Bộ lọc trên điện thoại như trang Tổng quan chung */
      lay.filter(h('div', { class: 'card' }, V.chipRow('Ngày', step(-1, '‹'), V.dateInput(day.d, (v) => go(days.some((x) => x.d === v) ? v : day.d), { min: days[0].d, max: days[days.length - 1].d, 'aria-label': 'Ngày xem' }), step(1, '›'))),
        h('div', { style: gap }, V.filterCard(V.chipRow('So với', DM.BASES.map(([k, label]) => V.chip(label, { on: flt.base === k, onClick: () => { flt.base = k; draw(); } }))), SD.total.sourceRow(S, flt, draw))));
      const got = T.have(day, src);
      const missing = new Set([...src].filter((k) => !got.has(k)));
      const noSd = [...missing].some((k) => k !== 'mo');
      if (missing.size) lay.alert(V.banner('warn', h('b', null, U.dateVN(day.d) + ' chưa có số ' + join(missing) + '. '), 'Số bên dưới chỉ gồm ' + (join(got) || 'không nguồn nào') + '.', ...(noSd ? SD.sday.whyNoDays(S.sales) : [])));
      const newer = day.d !== T.latest(days, src) ? [] : days.filter((x) => x.d > day.d && !x.partial && T.have(x, src).size);
      if (newer.length) lay.alert(V.banner('info', `Có số mới hơn đến ${U.dateVN(newer[newer.length - 1].d)} nhưng chưa đủ các nguồn đang chọn.`));
      if (!got.size) return;
      if (day.partial) lay.alert(V.banner('warn', h('b', null, U.dateVN(day.d) + ' chưa hết ngày: '), 'đừng so với ngày đã bán xong.'));

      const all = days.map((x) => T.pick(x, got, keep));
      const series = T.series(days, got, keep);
      const cur = series.find((x) => x.d === day.d);
      const base = DM.baseDays(series, day.d, flt.base);
      const baseName = !base.length ? '' : flt.base === 'avg7' ? `TB ${base.length} ngày trước` : flt.base === 'year' ? U.dateVN(base[0].d) : U.dateS(base[0].d);
      const vs = (v, b) => (base.length && b !== null && !day.partial ? { delta: C.pct(v, b), cmpText: 'vs ' + baseName } : {});
      const chain = (name, v, k) => (v === null ? null : V.kpi(Object.assign({ title: name, value: U.short(v), sub: base.length ? undefined : 'chưa có ngày làm mốc' }, vs(v, mean(base, k)))));
      const bills = (name, n, money, kn, kv) => {
        if (n === null) return null;
        const bn = mean(base, kn), bv = mean(base, kv);
        return V.kpi(Object.assign({ title: 'Hóa đơn ' + name, value: U.int(n), sub: n ? 'TB ' + U.short(money / n) + ' mỗi hóa đơn' + (bn ? ' (mốc ' + U.short(bv / bn) + ')' : '') : undefined }, vs(n, bn)));
      };
      const lv = S_.level(series, day.d);
      const end = day.partial ? S_.shift(day.d, -1) : day.d;
      const last7 = S_.total(series, end, 7);
      const week = (label, other) => (last7 === null || other === null ? V.kpi({ title: label, value: '–', sub: 'thiếu ngày để so' }) : V.kpi({ title: label, value: U.short(last7), delta: C.pct(last7, other), cmpText: 'vs ' + U.short(other) }));
      lay.kpi(V.kpiGrid({},
        V.kpi(Object.assign({ hero: true, title: (missing.size ? 'Chỉ ' + join(got) : 'Doanh thu') + ' · ' + U.dateVN(day.d), value: U.short(cur.v), sub: 'gồm VAT ' + U.short(cur.g) }, vs(cur.v, mean(base, 'v')))),
        V.kpi({ title: 'Ngày này', value: lv ? S_.LEVEL[lv] : '–', sub: lv ? 'so với 28 ngày trước: Đông là 25% cao nhất, Vắng là 25% thấp nhất' : day.partial ? 'ngày chưa hết' : 'chưa đủ 14 ngày để xếp' }),
        chain('SUNDAY', cur.sd, 'sd'), noSd && cur.sd === null ? V.kpi({ title: 'SUNDAY', value: '–', sub: 'chưa có số theo ngày, chưa cộng vào tổng' }) : null, chain('moments', cur.mo, 'mo'),
        bills('SUNDAY', cur.sdN, cur.sd, 'sdN', 'sd'), bills('moments', cur.moN, cur.mo, 'moN', 'mo'),
        week('7 ngày qua so 7 ngày trước', S_.total(series, S_.shift(end, -7), 7)),
        week('7 ngày qua so năm trước', S_.total(series, S_.shift(end, -364), 7))));

      const o = { all, series, day: day.d, src: got, onDay: go };
      lay.chart(NS.recent(o), h('div', { class: 'grid g21', style: gap }, NS.season(o), NS.week(o)));

      const items = NS.items(S, cur, base);
      const near = days.filter((x) => x.d >= S_.shift(day.d, -55) && x.d <= day.d && !x.partial);
      const before = near.filter((x) => x.d < day.d && x.d >= S_.shift(day.d, -28));
      const hourCards = [];
      const cm = T.maskOf(got);
      if (cm) hourCards.push(V.hourChart({ title: 'SUNDAY theo giờ', color: '#6f7cff', cur: day.sd && DM.hours(day.sd, cm), base: S_.meanHours(before.map((x) => x.sd && DM.hours(x.sd, cm))) }));
      if (got.has('mo') && !keep) hourCards.push(V.hourChart({ title: 'moments theo giờ', color: '#3fc1c9', cur: day.mo.hours, base: S_.meanHours(before.map((x) => x.mo && x.mo.hours)) }));
      if (hourCards.length) lay.chart(h('div', { class: hourCards.length > 1 ? 'grid g2' : '', style: gap }, hourCards));
      /* thứ × giờ cộng cả hai chuỗi đang chọn */
      const hoursOf = (x) => {
        const out = {};
        for (const m of [cm && x.sd ? DM.hours(x.sd, cm) : null, got.has('mo') && x.mo ? x.mo.hours : null]) {
          for (const [hh, [n, r]] of Object.entries(m || {})) { const t = out[hh] || (out[hh] = [0, 0]); t[0] += n; t[1] += r; }
        }
        return out;
      };
      const heat = keep ? null : V.hourHeat(near.map((x) => ({ d: x.d, hours: hoursOf(x) })));
      if (heat) lay.chart(h('div', { style: gap }, heat));
      const movers = base.length ? NS.movers(items.filter((x) => x.dr !== null), baseName) : null;
      if (movers) lay.chart(h('div', { style: gap }, movers));
      lay.chart(h('div', { style: gap }, V.dayHeat({ rows: series.map((x) => ({ d: x.d, r: x.v, partial: x.partial })), day: day.d, onDay: go, hint: '. Chưa VAT: ' + join(got) })));

      if (got.has('mo') && !(cur.moItems && cur.moItems.size)) lay.table(V.banner('info', 'moments ngày này chỉ có tổng hóa đơn, chưa có chi tiết món.'));
      lay.table(h('div', { style: gap }, NS.itemTable(day.d, items, baseName)));
      const rows = all.filter((x) => x.d.slice(0, 7) === day.d.slice(0, 7) && (x.sd !== null || x.mo !== null)).map((x) => Object.assign({ lv: S_.LEVEL[S_.level(series, x.d)] || '' }, x));
      lay.table(h('div', { style: gap }, NS.dayTable(day.d.slice(0, 7), rows, got, (d) => { go(d); root.scrollIntoView(); })));
    };
    draw();
    if (!S.mom) {
      SD.loadMoments(S).then(() => { if (root.isConnected) draw(); })
        .catch((e) => { failed = D.getSettings().cloudKey ? e.message : 'chưa đăng nhập Drive'; if (root.isConnected) draw(); });
    }
    return root;
  };
})();
