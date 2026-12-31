/* Nội dung popup chi tiết cho các thẻ số SUNDAY (tab Theo kỳ và Theo ngày) */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;
  const D = SD.drill;
  const M = SD.drillModel;
  const NS = (SD.sundayDrill = {});

  const srcNote = () => `SUNDAY, ${SD.vat.word()}. `;
  /* cm: mặt nạ kênh đang lọc */
  const channels = (cm) => V.CH_ORDER.map((i) => ({ name: V.CH_NAME[i], bit: 1 << i })).filter((c) => cm & c.bit);

  /* top mã theo bySku { q, r }; bấm mở cửa sổ mã cha */
  NS.skuSection = (S, bySku, title = 'Mã bán nhiều nhất') => D.list(title, M.top([...bySku || []], (x) => x[1].r).map(([sku, v]) => {
    const p = S.M.prod[sku];
    return { name: (S.sales.products[sku] || [sku])[0], value: U.vnd(v.r), sub: U.int(v.q) + ' cái', open: p && S.M.parents[p.parent] ? () => V.openProduct(S, p.parent) : null };
  }), { name: 'Mã hàng', hint: srcNote().trim() });

  /* một số đo từ tổng kỳ t (C.totals) */
  const METRIC = {
    r: { label: 'Doanh thu', get: (t) => t.r, fmt: U.vnd, how: 'Cộng doanh thu các kênh trong file doanh thu tháng' },
    perDay: { label: 'DT/ngày', get: (t) => (t.days ? t.r / t.days : null), fmt: U.vnd, how: 'Doanh thu kỳ chia số ngày có dữ liệu' },
    q: { label: 'Số lượng', get: (t) => t.q, fmt: U.int, how: 'Cộng số cái bán trong file doanh thu tháng' },
    price: { label: 'Giá bình quân', get: (t) => (t.q ? t.r / t.q : null), fmt: U.vnd, how: 'Doanh thu chia số lượng', ratio: true },
    parents: { label: 'Mã cha', get: (t) => t.nParent, fmt: U.int, how: 'Đếm mã cha có doanh thu trong kỳ (một mã có thể bán ở nhiều kênh)', ratio: true },
    online: { label: 'Doanh thu', get: (t) => t.r, fmt: U.vnd, how: 'Doanh thu kênh Online chia tổng doanh thu ba kênh' },
  };

  /* ctx: S, M và sales (của kỳ; khoảng ngày là bản đã cắt), f (bộ lọc kỳ), cf (kỳ so, null nếu không có số), cmpName, periodName */
  NS.period = (ctx, key) => {
    const { S, f, cf } = ctx, m = METRIC[key], Mo = ctx.M || S.M, sales = ctx.sales || S.sales;
    const T = C.totals(Mo, f);
    /* tháng chưa hết thì bảng so lấy số đã cắt cùng số ngày, các mục khác vẫn là cả kỳ */
    const same = ctx.same, Sm = same ? same.M : Mo, Bm = (same && same.baseM) || Sm;
    const chans = channels(key === 'online' ? 7 : f.cm);
    const at = (flt, bit, model = Mo) => C.totals(model, Object.assign({}, flt, { cm: bit }));
    const parts = chans.map((c) => {
      const t = at(f, c.bit, Sm), t0 = cf ? at(cf, c.bit, Bm) : null;
      return { name: c.name, v: m.get(t), base: t0 ? m.get(t0) : null,
        open: key !== 'online' && f.cm !== c.bit ? () => NS.openPeriod(Object.assign({}, ctx, { f: Object.assign({}, f, { cm: c.bit }), cf: cf && Object.assign({}, cf, { cm: c.bit }) }), key, c.name) : null };
    });
    const whole = key === 'online' ? T.ch[1] + T.ch[3] + T.ch[5] : m.get(T);
    const Tc = same ? C.totals(Sm, f) : T;
    const total = key === 'online' ? Tc.ch[1] + Tc.ch[3] + Tc.ch[5] : m.get(Tc);
    const sections = [D.split('Theo kênh', M.split(total, V.rank(parts, (p) => p.v), { additive: !m.ratio && (chans.length > 1 || key === 'online') }), { name: 'Kênh', label: m.label, fmt: m.fmt, baseName: same ? same.baseLabel : ctx.cmpName, curName: same ? same.label : '', hint: same ? same.note : '' })];

    const months = C.monthsBetween(f.from, f.to).filter((x) => Mo.info[x]);
    const all = SD.dayModel.list(sales).filter((x) => x.m >= f.from && x.m <= f.to && x.rows.length);
    const keep = f.groups ? (sku) => f.groups.has((sales.products[sku] || [sku, 'Nhóm khác'])[1]) : null;
    if (months.length > 1 && key === 'online') {
      /* tỷ trọng Online: mỗi dòng là doanh thu Online của tháng và phần của nó trong ba kênh */
      sections.push(D.list('Theo tháng', months.slice().reverse().map((x) => {
        const month = Object.assign({}, f, { from: x, to: x });
        const onl = at(month, 4).r, sum = at(month, 7).r;
        return { name: U.monthVN(x), value: U.vnd(onl), sub: sum ? U.pct0(onl / sum) + ' của tổng' : '' };
      }), { name: 'Tháng', label: 'Doanh thu Online' }));
    } else if (months.length > 1) {
      sections.push(D.list('Theo tháng', months.slice().reverse().map((x) => {
        const t = C.totals(Mo, Object.assign({}, f, { from: x, to: x }));
        return { name: U.monthVN(x), value: m.fmt(m.get(t)), sub: t.partial ? 'chưa đủ tháng' : '' };
      }), { name: 'Tháng', label: m.label }));
    } else if (all.length && (key === 'r' || key === 'perDay' || key === 'q')) {
      sections.push(D.list('Theo ngày', all.slice().reverse().map((x) => {
        const s = SD.dayModel.sum(x, f.cm, keep);
        return { name: U.dateS(x.d), value: key === 'q' ? U.int(s.q) : U.vnd(s.r), sub: x.partial ? 'ngày chưa hết' : '', open: () => { D.closeAll(); S.showTab('overview', 'day', x.d); } };
      }), { name: 'Ngày', label: key === 'q' ? 'Số lượng' : 'Doanh thu', hint: 'Từ file chi tiết hóa đơn, có thể lệch tổng tháng. Bấm một ngày để xem.' }));
    }
    if (!f.groups && all.length) {
      let n = 0, r = 0;
      const hours = {};
      for (const x of all) { const s = SD.dayModel.sum(x, f.cm, null); n += s.n; r += s.r; M.addHours(hours, SD.dayModel.hours(x, f.cm)); }
      sections.push(D.list('Hóa đơn', n ? [{ name: 'Số hóa đơn', value: U.int(n) }, { name: 'Trung bình mỗi hóa đơn', value: U.vnd(r / n) }] : [], { label: 'Số', hint: `Tính trên ${all.length} ngày có file chi tiết.` }));
      sections.push(D.hours(hours, { hint: 'Cộng các ngày có giờ bán trong kỳ.' }));
    }
    const groups = C.groupBy(Mo, f, (F) => F.group);
    const rank = (x) => (key === 'q' ? x.q : x.r);
    const line = (x, name, open) => ({ name, value: U.vnd(x.r), sub: U.int(x.q) + ' cái' + (key === 'price' && x.q ? ' · TB ' + U.vnd(x.r / x.q) : ''), open });
    sections.push(D.list('Theo nhóm hàng', M.top(groups, rank, 8).map((x) => line(x, x.key)), { name: 'Nhóm' }));
    const par = C.groupBy(Mo, f, (F) => F.parent).filter((p) => !Mo.parents[p.key].isOther);
    sections.push(D.list('Mã cha bán nhiều nhất', M.top(par, rank).map((x) => line(x, x.key + ' · ' + Mo.parents[x.key].name, () => V.openProduct(S, x.key))), { name: 'Mã cha' }));
    const period = ctx.periodName || U.monthVN(f.from) + (f.to !== f.from ? ' → ' + U.monthVN(f.to) : '');
    return { full: key === 'online' ? U.vnd(at(f, 4).r) + ' đ trên ' + U.vnd(whole) + ' đ' : m.fmt(whole), note: m.how + '. ' + srcNote() + 'Kỳ ' + period + (SD.vat.on() ? '.' : '; trước 01/2026 số file chia 1,08.'), sections };
  };
  NS.openPeriod = (ctx, key, name) => {
    const m = METRIC[key], t = C.totals(ctx.M || ctx.S.M, ctx.f);
    D.open(Object.assign({ title: m.label + ' · ' + name, value: m.fmt(m.get(t)) }, NS.period(ctx, key)));
  };

  /* ctx: S, day (SD.dayModel.list), cm, keep, baseList, baseName. key: r | q | n | bill */
  NS.day = (ctx, key) => {
    const { S, day, cm, keep, baseList } = ctx, DM = SD.dayModel;
    const get = (s) => (!s ? null : key === 'bill' ? (s.n ? s.r / s.n : null) : s[key]);
    const fmt = key === 'r' || key === 'bill' ? U.vnd : U.int;
    const label = { r: 'Doanh thu', q: 'Số lượng', n: 'Hóa đơn', bill: 'TB/hóa đơn' }[key];
    const parts = V.rank(channels(cm).map((c) => ({ name: c.name, v: get(DM.sum(day, c.bit, keep)), base: get(DM.mean(baseList.map((x) => DM.sum(x, c.bit, keep)))) })), (p) => p.v);
    const cur = DM.sum(day, cm, keep);
    return {
      full: fmt(get(cur)) + (key === 'r' || key === 'bill' ? ' đ' : ''),
      note: srcNote() + 'Lấy từ file chi tiết hóa đơn, ngày ' + U.dateVN(day.d) + (ctx.baseName ? '; mốc là ' + ctx.baseName : '') + '.' + (key === 'bill' ? ' TB/hóa đơn = doanh thu chia số hóa đơn.' : ''),
      sections: [
        D.split('Theo kênh', M.split(get(cur), parts, { partial: day.partial, additive: key !== 'bill' && parts.length > 1 }), { name: 'Kênh', label, fmt, baseName: ctx.baseName }),
        keep ? null : D.hours(DM.hours(day, cm)),
        NS.skuSection(S, cur.bySku),
      ],
    };
  };
})();
