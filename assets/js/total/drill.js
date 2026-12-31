/* Nội dung popup chi tiết cho thẻ số Tổng quan chung · Theo kỳ.
   ctx: S, flt, months (tháng đang chọn), tot, prev, cmpName. f: 'x' số đang chọn xem, 'r' số còn lại (common/vat.js). drill-model của moments dùng tên ngược: momKey */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;
  const D = SD.drill;
  const M = SD.drillModel;
  const NS = (SD.totalDrill = SD.totalDrill || {});

  const NAMES = { all: 'Tổng', sd: 'SUNDAY', mo: 'moments', oth: 'Khác', off: V.CH_NAME[0], kg: V.CH_NAME[1], onl: V.CH_NAME[2] };
  const CH = ['off', 'kg', 'onl'];
  const vatName = (f) => (f === 'x' ? SD.vat.word() : SD.vat.alt());
  const momKey = (f) => (f === 'x' ? 'r' : 'x');

  NS.note = (k, f) => {
    const net = (f === 'x') !== SD.vat.on();
    const sd = net ? 'SUNDAY lấy từ file doanh thu tháng đã nhập, chưa VAT (trước 01/2026 số file chia 1,08)' : 'SUNDAY gồm VAT = số chưa VAT × 1,08';
    const mo = net ? 'moments lấy từ hóa đơn CukCuk, chưa VAT = tiền hàng trừ giảm giá' : 'moments gồm VAT = tổng thanh toán trên CukCuk';
    return (k === 'all' ? 'Tổng SUNDAY và moments. ' + sd + '; ' + mo : k === 'mo' ? mo : sd) + '.';
  };

  /* các nguồn nằm trong con số k */
  const inside = (ctx, k) => {
    const sd = CH.filter((c) => ctx.flt.src.has(c) && (k === 'all' || k === 'sd' || k === c));
    return { sd, cm: sd.reduce((m, c) => m | (1 << CH.indexOf(c)), 0), mo: (k === 'all' || k === 'mo') && !!ctx.tot.mo };
  };

  function sources(ctx, k, f) {
    const { S, tot, prev, cmp } = ctx;
    const value = (row, key) => (row && row[key] ? row[key][f] : null);
    const perDay = !!cmp && !cmp.same && (tot.partial || prev.partial || tot.n !== prev.n);
    const cur = cmp && cmp.same ? cmp.cur : tot, base = cmp ? cmp.base : null, ly = cmp && cmp.ly;
    const lyChg = (key) => (ly ? SD.total.change(ly.cur, ly.base, key, f) : null);
    const lyTotal = ly && value(ly.base, k);
    const hint = [cmp && cmp.same ? cmp.note : perDay ? '% tính theo bình quân/ngày vì hai kỳ không đủ ngày như nhau.' : '',
      lyTotal ? `${cmp.lyName}: ${U.short(lyTotal)} (${U.pctF(lyChg(k))}).` : ''].filter(Boolean).join(' ');
    const o = { fmt: U.vnd, label: 'Doanh thu', baseName: cmp ? cmp.baseLabel : '', curName: cmp ? cmp.label : '', lyName: cmp ? cmp.lyName : '', perDay, hint };
    if (k === 'mo') {
      const ids = M.momBranches(S.mom.days);
      const of = (id) => M.momSum(S.mom.days, Object.keys(S.mom.days).filter((d) => ctx.months.includes(d.slice(0, 7))), id)[momKey(f)];
      return D.split('Theo chi nhánh', M.split(value(tot, k), ids.map((id, i) => ({ name: 'Chi nhánh ' + (i + 1), v: of(id) }))), Object.assign({}, o, { hint: '' }));
    }
    if (k !== 'all' && k !== 'sd') return null;
    const keys = [...V.CH_ORDER.map((i) => CH[i]), 'oth', ...(k === 'all' ? ['mo'] : [])].filter((key) => value(tot, key) !== null);
    /* ký gửi chốt cuối tháng: cắt cùng số ngày thì kỳ đối chiếu còn 0, ghi số cả tháng để khỏi hiểu lầm */
    const late = (key) => (cmp && cmp.same && key === 'kg' && !value(base, key) && value(prev, key) ? `Cả kỳ trước ${U.short(value(prev, key))}, chốt cuối tháng` : '');
    const parts = keys.map((key) => ({ name: NAMES[key], v: value(cur, key), base: value(base, key), chg: cmp ? SD.total.change(cur, base, key, f) : null,
      ly: ly ? value(ly.base, key) : null, lyChg: lyChg(key), note: late(key), open: key === 'oth' ? null : () => NS.open(ctx, key, f) }));
    return D.split('Theo nguồn', M.split(value(cur, k), V.rank(parts, (p) => p.v)), o);
  }

  NS.period = (ctx, k, f) => {
    const { S, flt, months, tot } = ctx;
    const src = inside(ctx, k);
    const set = new Set([...src.sd, ...(src.mo ? ['mo'] : [])]);
    const keep = flt.groups ? (sku) => flt.groups.has((S.sales.products[sku] || [sku, 'Nhóm khác'])[1]) : null;
    const days = SD.totalDay.build(S.sales, S.mom, SD.tday.today()).filter((x) => months.includes(x.d.slice(0, 7)));
    const sections = [sources(ctx, k, f)];

    if (months.length > 1) {
      sections.push(D.list('Theo tháng', months.slice().reverse().map((m) => {
        const r = SD.total.monthRow(S, m, flt);
        return { name: U.monthVN(m), value: r[k] ? U.vnd(r[k][f]) : 'không có số', sub: r.notes.join(' · ') };
      }), { name: 'Tháng' }));
    } else {
      sections.push(D.list('Theo ngày', days.filter((x) => SD.totalDay.have(x, set).size).reverse().map((x) => {
        const p = SD.totalDay.pick(x, set, keep);
        const miss = [...set].filter((s) => (s === 'mo' ? !x.mo : !x.sd));
        return { name: U.dateS(x.d), value: U.vnd(f === 'x' ? p.v : p.g),
          sub: [x.partial ? 'ngày chưa hết' : '', miss.length ? 'thiếu ' + [...new Set(miss.map((s) => (s === 'mo' ? 'moments' : 'SUNDAY')))].join(', ') : ''].filter(Boolean).join(' · '),
          open: () => { D.closeAll(); SD.tday.open(x.d); } };
      }), { name: 'Ngày', hint: 'Số theo ngày lấy từ file chi tiết nên có thể lệch tổng tháng. Bấm một ngày để xem.' }));
    }

    const moDates = src.mo ? Object.keys(S.mom.days).filter((d) => months.includes(d.slice(0, 7))) : [];
    const mo = src.mo ? M.momSum(S.mom.days, moDates) : null;
    const bills = [], hours = {};
    if (src.cm && !keep) {
      let n = 0, r = 0, have = 0;
      for (const x of days) if (x.sd && x.sd.rows.length) {
        const s = SD.dayModel.sum(x.sd, src.cm, null);
        n += s.n; r += s.r; have++;
        M.addHours(hours, SD.dayModel.hours(x.sd, src.cm));
      }
      if (n) bills.push({ name: 'SUNDAY', value: U.int(n), sub: `TB ${U.vnd((r / n) * (f === 'x' ? 1 : SD.vat.other(1)))} đ · ${have} ngày có file chi tiết` });
    }
    if (mo && mo.n) bills.push({ name: 'moments', value: U.int(mo.n), sub: `TB ${U.vnd(mo[momKey(f)] / mo.n)} đ` });
    sections.push(D.list('Hóa đơn', bills, { name: 'Chuỗi', label: 'Số hóa đơn' }));
    if (mo) for (const x of days) if (x.mo) M.addHours(hours, x.mo.hours);
    sections.push(D.hours(hours, { hint: SD.vat.Word() + ', cộng các ngày có giờ bán.' }));

    if (src.cm) {
      const by = new Map();
      const k8 = f === 'x' ? 1 : SD.vat.other(1);
      for (const m of months) for (const F of S.M.byMonth[m] || []) {
        if (flt.groups && !flt.groups.has(F.group)) continue;
        const r = src.cm === 7 ? F.r : [0, 1, 2].reduce((a, i) => a + (src.cm & (1 << i) ? F.c[i * 2 + 1] : 0), 0);
        by.set(F.parent, (by.get(F.parent) || 0) + r * k8);
      }
      const list = [...by].filter(([code]) => S.M.parents[code] && !S.M.parents[code].isOther);
      sections.push(D.list('SUNDAY: mã cha bán nhiều nhất', M.top(list, (x) => x[1]).map(([code, v]) => ({ name: code + ' · ' + S.M.parents[code].name, value: U.vnd(v), open: () => V.openProduct(S, code) })), { name: 'Mã cha', hint: vatName(f) }));
    }
    if (mo) sections.push(D.list('moments: món bán nhiều nhất', M.top(mo.items, (x) => x.v).map((x) => ({ name: x.name, value: U.vnd(x.v), sub: U.int(x.q) + ' món' })), { name: 'Món', hint: SD.vat.Word() + ', thành tiền trừ khuyến mại.' }));
    return { full: tot[k] ? U.vnd(tot[k][f]) + ' đ' : '', note: NS.note(k, f), sections };
  };

  /* mở popup của một nguồn từ bảng "Theo nguồn" */
  NS.open = (ctx, k, f) => {
    const c = ctx.cmp, d = c ? SD.total.change(c.cur, c.base, k, f) : null;
    D.open(Object.assign({ title: `${NAMES[k]} ${vatName(f)}`, value: U.short(ctx.tot[k][f]), delta: d === null ? undefined : d, cmpText: c && c.same ? `${c.label} so ${c.baseLabel}` : 'vs ' + ctx.cmpName }, NS.period(ctx, k, f)));
  };

  /* thẻ Bình quân/ngày: mỗi chuỗi chia cho số ngày có số của chính nó */
  NS.perDay = (ctx, f) => {
    const { tot, cmp } = ctx;
    const cur = cmp && cmp.same ? cmp.cur : tot, prev = cmp ? cmp.base : null;
    const of = (t, k) => (t && t[k] ? SD.total.daily(t, k, f) : null);
    const parts = ['sd', 'mo'].filter((k) => tot[k]).map((k) => ({ name: NAMES[k], v: of(cur, k), base: of(prev, k), days: k === 'sd' ? cur.sdDays : cur.moDays }));
    const total = SD.total.daily(tot, 'all', f);
    return {
      full: U.vnd(total) + ' đ',
      note: 'Doanh thu mỗi chuỗi chia số ngày có số của chuỗi đó, rồi cộng hai chuỗi. ' + NS.note('all', f),
      sections: [D.split('Theo chuỗi', M.split(SD.total.daily(cur, 'all', f), parts, { additive: true }), { name: 'Chuỗi', label: 'BQ/ngày', fmt: U.vnd,
        baseName: cmp ? cmp.baseLabel : '', curName: cmp ? cmp.label : '', hint: cmp && cmp.same ? cmp.note : '', sub: (r) => (r.days ? r.days + ' ngày' : '') })],
    };
  };
})();
