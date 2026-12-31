/* Nội dung popup chi tiết cho thẻ số Tổng quan chung · Theo ngày.
   ctx: S, days (SD.totalDay.build), day, cur, base (các ngày mốc đã cộng), baseName, got (nguồn có số), keep */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const V = SD.vc;
  const D = SD.drill;
  const M = SD.drillModel;
  const NS = (SD.totalDrill = SD.totalDrill || {});

  const CH = ['off', 'kg', 'onl'];
  const mean = (list) => { const v = list.filter((x) => x !== null && x !== undefined); return v.length ? v.reduce((a, x) => a + x, 0) / v.length : null; };

  /* kind: all | sd | mo (doanh thu), sdN | moN (hóa đơn) */
  NS.day = (ctx, kind) => {
    const { S, days, day, cur, base, got, keep } = ctx, DM = SD.dayModel;
    const bill = kind === 'sdN' || kind === 'moN';
    const chain = kind.replace('N', '');
    const o = { fmt: bill ? U.int : U.vnd, label: bill ? 'Hóa đơn' : 'Doanh thu', baseName: ctx.baseName };
    const split = (title, total, parts, more) => D.split(title, M.split(total, parts, { partial: day.partial }), Object.assign({}, o, more));
    const sections = [];
    if (kind === 'mo' || kind === 'moN') {
      const key = bill ? 'n' : 'r'; // drill-model: r là số đang chọn xem
      const at = (d, id) => (S.mom.days[d] ? M.momSum(S.mom.days, [d], id)[key] : null);
      sections.push(split('Theo chi nhánh', cur[bill ? 'moN' : 'mo'], M.momBranches(S.mom.days).map((id, i) => ({ name: 'Chi nhánh ' + (i + 1), v: at(day.d, id), base: mean(base.map((x) => at(x.d, id))) })), { name: 'Chi nhánh' }));
    } else {
      const raw = base.map((x) => days.find((y) => y.d === x.d)).filter((x) => x && x.sd);
      const chans = V.CH_ORDER.map((i) => CH[i]).filter((k) => got.has(k)).map((k) => {
        const bit = 1 << CH.indexOf(k);
        return { name: V.CH_NAME[CH.indexOf(k)], v: bill ? DM.sum(day.sd, bit, keep).n : cur.ch[k], base: bill ? mean(raw.map((x) => DM.sum(x.sd, bit, keep).n)) : mean(base.map((x) => x.ch[k])) };
      });
      if (kind === 'all' && got.has('mo') && cur.mo !== null) chans.push({ name: 'moments', v: cur.mo, base: mean(base.map((x) => x.ch.mo)), open: () => NS.openDay(ctx, 'mo', 'moments') });
      sections.push(split(kind === 'all' ? 'Theo nguồn' : 'Theo kênh', bill ? cur.sdN : kind === 'sd' ? cur.sd : cur.v, V.rank(chans, (c) => c.v), { name: kind === 'all' ? 'Nguồn' : 'Kênh' }));
    }

    const sdIn = chain !== 'mo' && day.sd && cur.sd !== null;
    const moIn = chain !== 'sd' && got.has('mo') && day.mo && !keep;
    const hours = {};
    if (sdIn && !keep) M.addHours(hours, DM.hours(day.sd, SD.totalDay.maskOf(got)));
    if (moIn) M.addHours(hours, day.mo.hours);
    sections.push(D.hours(hours, { hint: SD.vat.Word() + (sdIn && moIn ? ', cộng hai chuỗi.' : '.') }));
    if (sdIn) sections.push(SD.sundayDrill.skuSection(S, cur.sdSum.bySku, 'SUNDAY: mã bán nhiều nhất'));
    if (moIn) sections.push(D.list('moments: món bán nhiều nhất', M.top([...cur.moItems.values()], (x) => x.r).map((x) => ({ name: x.name, value: U.vnd(x.r), sub: U.int(x.q) + ' món' })), { name: 'Món' }));

    const value = { all: cur.v, sd: cur.sd, mo: cur.mo, sdN: cur.sdN, moN: cur.moN }[kind];
    return {
      full: (bill ? U.int(value) + ' hóa đơn' : U.vnd(value) + ' đ'),
      note: (bill ? 'Đếm hóa đơn ngày ' : `Doanh thu ${SD.vat.word()} ngày `) + U.dateVN(day.d) + ': ' + (chain === 'mo' ? 'hóa đơn CukCuk (moments).' : chain === 'sd' ? 'file chi tiết hóa đơn SUNDAY.' : 'SUNDAY từ file chi tiết hóa đơn, moments từ CukCuk.') + (ctx.baseName ? ' Mốc: ' + ctx.baseName + '.' : ''),
      sections,
    };
  };
  NS.openDay = (ctx, kind, name) => D.open(Object.assign({ title: name + ' · ' + U.dateVN(ctx.day.d), value: U.short(ctx.cur[kind]) }, NS.day(ctx, kind)));
})();
