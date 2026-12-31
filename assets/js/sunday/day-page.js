/* Trang SUNDAY · Theo ngày: bán gì trong một ngày, so với ngày làm mốc, nhịp bán trong tháng.
   Kênh và nhóm hàng theo thanh lọc chung của SUNDAY */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;
  const DM = SD.dayModel;
  const NS = (SD.sday = SD.sday || {});
  const flt = { base: 'week' };

  const gap = { marginTop: '14px' };

  SD.views['s-days'] = (S) => {
    const root = h('div');
    const days = DM.list(S.sales);
    const cm = S.flt.cm;
    const groups = S.flt.groups;
    const info = (sku) => S.sales.products[sku] || [sku, 'Nhóm khác'];
    const keep = groups ? (sku) => groups.has(info(sku)[1]) : null;

    const draw = () => {
      U.destroyCharts();
      root.replaceChildren();
      const lay = V.page(root);
      if (!days.length) {
        lay.alert(V.banner('info', h('b', null, 'SUNDAY chưa có số theo ngày.'), ...NS.whyNoDays(S.sales)));
        return;
      }
      const today = SD.tday.today();
      const picked = days.some((x) => x.d === S.dayPick.overview);
      const shown = picked ? S.dayPick.overview : SD.dayStats.current(days, today, (x) => x.rows.length);
      const day = days.find((x) => x.d === shown);
      const go = (d) => { S.dayPick.overview = d; draw(); };
      V.setChOrder((i) => DM.sum(day, 1 << i, keep).r); // theo doanh thu ngày đang xem
      /* tab này không dùng thanh lọc chung: kênh và nhóm nằm cùng thẻ với ngày */
      const clear = () => { S.flt.cm = 7; S.flt.groups = null; S.render(); };
      lay.filter(V.dayCard({ dates: days.map((x) => x.d), day: day.d, onDay: go, base: flt.base, onBase: (k) => { flt.base = k; draw(); } },
        V.channelRow(cm, (v) => { S.flt.cm = v; S.render(); }, { extra: [
          V.groupBtn(S.M.groups, groups, (s) => { S.flt.groups = s; S.render(); }),
          groups || cm !== 7 ? V.clearBtn(clear) : null] })));

      const cur = DM.sum(day, cm, keep);
      const baseList = DM.baseDays(days, day.d, flt.base);
      const base = DM.mean(baseList.map((x) => DM.sum(x, cm, keep)));
      const baseName = SD.tday.baseName(baseList, flt.base);
      /* ngày chưa hết thì không tính tăng giảm, tránh so nửa ngày với cả ngày */
      const vs = (a, b) => (day.partial ? { sub: 'ngày chưa hết' } : base ? { delta: C.pct(a, b), cmpText: 'vs ' + baseName } : { sub: 'chưa có số ngày làm mốc' });
      lay.alert(V.staleDay(day.d, today, picked));
      if (day.partial) lay.alert(V.banner('warn', h('b', null, U.dateVN(day.d) + ' chưa hết ngày: '), 'số lấy lúc xuất file, đừng so với ngày đã bán xong.'));

      const gaps = Object.keys(S.sales.months).filter((m) => m >= days[0].m && !S.sales.months[m].days).sort();
      if (gaps.length) lay.alert(V.banner('info', 'Chưa có số theo ngày của ' + gaps.map((m) => U.monthVN(m)).join(', ') + '. Nhập file chi tiết của các tháng đó để xem.'));

      const perBill = cur.n ? cur.r / cur.n : 0;
      /* chuỗi ngày theo đúng kênh và nhóm đang lọc, cho các khối dùng chung với Tổng quan chung */
      const src = new Set(['off', 'kg', 'onl'].filter((_, i) => cm & (1 << i)));
      const all = SD.totalDay.build(S.sales, null, SD.tday.today());
      const series = SD.totalDay.series(all, src, keep);

      const ctx = { S, day, cm, keep, baseList, baseName };
      const card = (o, key) => SD.drill.kpi(o, () => Object.assign(SD.sundayDrill.day(ctx, key), { reports: (l) => reports(l, (d) => { SD.drill.closeAll(); go(d); }) }));
      const opt = { note: `SUNDAY, ${SD.vat.word()}.`, onDay: go };
      lay.kpi(V.kpiGrid({},
        card(Object.assign({ hero: true, title: 'Doanh thu ' + U.dateVN(day.d), value: U.short(cur.r) }, vs(cur.r, base && base.r)), 'r'),
        card(Object.assign({ title: 'Số lượng bán', value: U.int(cur.q), unit: 'cái' }, vs(cur.q, base && base.q)), 'q'),
        cur.n === null ? V.kpi({ title: 'Số hóa đơn', value: '–', sub: 'bỏ lọc nhóm hàng để xem' }) : card(Object.assign({ title: 'Số hóa đơn', value: U.int(cur.n) }, vs(cur.n, base && base.n)), 'n'),
        cur.n === null ? null : card(Object.assign({ title: 'Trung bình mỗi hóa đơn', value: U.short(perBill) }, vs(perBill, base && base.n ? base.r / base.n : 0)), 'bill'),
        SD.tday.levelKpi(series, day.d, day.partial, opt),
        SD.tday.weekKpis(series, day.d, day.partial, opt)));

      reports(lay, go);

      /* mọi khối báo cáo của ngày; popup chi tiết gọi lại đúng hàm này */
      function reports(lay, go) {
        const o = { days, month: day.m, day: day.d, cm, keep, onDay: go };
        /* bán gì đứng đầu (xếp vào chart vì khung trang đặt lay.table sau biểu đồ) */
        /* gồm cả mã bán ở ngày mốc mà ngày này không bán, để cột chênh lệch cộng đúng bằng thẻ doanh thu */
        const skus = new Set([...cur.bySku.keys(), ...(base ? base.bySku.keys() : [])]);
        const items = [...skus].map((sku) => {
          const v = cur.bySku.get(sku) || { q: 0, r: 0 };
          const b = base && base.bySku.get(sku);
          return { sku, name: info(sku)[0], group: info(sku)[1], q: v.q, r: v.r, km: cur.bySku.has(sku) ? v.km : 0, bq: b ? b.q : 0, dr: v.r - (b ? b.r : 0) };
        });
        const last = days.find((x) => x.d === SD.tday.lastYear(day.d));
        const ly = last ? [...DM.sum(last, cm, keep).bySku.values()] : null;
        const soldRows = items.filter((x) => x.q || x.r || x.km);
        const chans = new Set([0, 1, 2].filter((i) => cm & (1 << i)));
        const openBills = (codes, x) => SD.bills.open({ S, day: day.d, chans, codes: codes && new Set(codes), title: x ? x.name : 'Hóa đơn' });
        const sub = h('span', null, SD.tday.versus(day.d, soldRows, ly, { partial: day.partial }), ' · ', h('button', { type: 'button', class: 'linkbtn', onclick: () => openBills(null) }, 'Xem hóa đơn'));
        lay.chart(h('div', { style: gap }, V.card('Bán gì ' + U.dateVN(day.d), sub, U.dataTable({
          rows: soldRows, sort: { k: 'r', dir: 'desc' }, pageSize: 50, csv: 'sunday-ban-ngay-' + day.d,
          search: (x) => x.sku + ' ' + x.name, searchPh: 'Tìm mã, tên…',
          cols: [
            { k: 'sku', label: 'Mã', get: (x) => x.sku },
            { k: 'name', label: 'Tên hàng', get: (x) => x.name, cls: 'wrap' },
            { k: 'group', label: 'Nhóm', get: (x) => x.group },
            { k: 'q', label: 'SL', num: true, get: (x) => x.q, fmt: U.int },
            { k: 'r', label: 'Doanh thu', num: true, get: (x) => x.r, fmt: (v, x) => SD.tday.money(v, { code: x.sku, name: x.name }, openBills) },
            SD.tday.kmCol,
          ] }).el)));

        lay.chart(h('div', { class: 'grid g21' }, NS.monthChart(o), NS.weekChart(o)), h('div', { style: gap }, NS.heat(o)));

        if (!keep) {
          const from = SD.dayStats.shift(day.d, -28);
          const before = days.filter((x) => x.d >= from && x.d < day.d && !x.partial).map((x) => DM.hours(x, cm));
          lay.chart(h('div', { style: gap }, V.hourChart({ title: 'Bán theo giờ', color: '#6f7cff', cur: DM.hours(day, cm), base: SD.dayStats.meanHours(before) })));
        }

        lay.chart(h('div', { style: gap }, SD.tday.season({ series, day: day.d })));
        const hours = keep ? null : SD.tday.hourGrid(all, day.d, src);
        if (hours) lay.chart(h('div', { style: gap }, hours));

        const movers = base ? SD.tday.movers(items, baseName) : null;
        if (movers) lay.chart(h('div', { style: gap }, movers));
        const rows = days.filter((x) => x.m === day.m && (x.rows.length || x.d === day.d)).map((x) => Object.assign(DM.sum(x, cm, keep), { partial: x.partial }));
        const byCh = V.CH_ORDER.filter((i) => cm & (1 << i)).map((i) => ({ k: 'c' + i, label: V.CH_NAME[i], num: true, get: (x) => DM.sum(days.find((d) => d.d === x.d), 1 << i, keep).r, fmt: U.vnd }));
        lay.table(h('div', { style: gap }, V.card('Từng ngày trong ' + U.monthVN(day.m), 'Bấm một dòng để xem ngày đó', U.dataTable({
          rows, sort: { k: 'd', dir: 'desc' }, pageSize: 31, csv: 'sunday-tung-ngay-' + day.m, onRow: (x) => { go(x.d); root.scrollIntoView(); },
          cols: [
            { k: 'd', label: 'Ngày', get: (x) => x.d, fmt: (v) => U.dateVN(v) },
            ...(keep ? [] : [{ k: 'n', label: 'Hóa đơn', num: true, get: (x) => x.n, fmt: U.int }]),
            { k: 'q', label: 'SL', num: true, get: (x) => x.q, fmt: U.int },
            { k: 'r', label: 'Doanh thu', num: true, get: (x) => x.r, fmt: U.vnd },
            ...(byCh.length > 1 ? byCh : []),
          ] }).el)));
      }
    };
    draw();
    return root;
  };
})();
