/* Gộp doanh thu SUNDAY (Offline Hội An, Ký gửi, Online) + moments theo tháng. Dùng cho Tổng quan chung và trang xu hướng của nó. */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const C = SD.calc;

  /* x = số đang chọn xem (chưa VAT hoặc gồm VAT, common/vat.js), r = số còn lại */
  const pair = (m, v) => ({ x: v, r: SD.vat.other(v) });

  /* c = vị trí doanh thu trong F.c của model (off, ký gửi, online) */
  const CHAN = [
    { k: 'onl', name: SD.vc.CH_NAME[2], c: 5, color: SD.vc.CH_COL[2] },
    { k: 'off', name: SD.vc.CH_NAME[0], c: 1, color: SD.vc.CH_COL[0] },
    { k: 'kg', name: SD.vc.CH_NAME[1], c: 3, color: SD.vc.CH_COL[1] },
  ];
  const MOM = { k: 'mo', name: 'moments', color: '#3fc1c9' };
  const OTH = { k: 'oth', name: 'Khác', color: '#a78bfa' };
  const SOURCES = [...CHAN, MOM];
  const KEYS = ['all', 'onl', 'off', 'kg', 'oth', 'sd', 'mo'];

  const add = (a, b) => (b ? { x: (a ? a.x : 0) + b.x, r: (a ? a.r : 0) + b.r } : a);

  /* một tháng theo bộ lọc: mỗi nguồn là {x: số chính, r: số còn lại} hoặc null nếu không có dữ liệu / bị lọc bỏ */
  /* flt = { src: Set nguồn đang chọn, groups: Set nhóm hàng SUNDAY hoặc null } */
  function monthRow(S, m, flt) {
    const row = { m, notes: [], partial: false, sdDays: 0, moDays: 0 };
    const info = S.M.info[m];
    const chans = CHAN.filter((c) => flt.src.has(c.k));
    if (info && chans.length) {
      let tot = 0, listed = 0;
      const ch = { 1: 0, 3: 0, 5: 0 };
      for (const F of S.M.byMonth[m]) {
        if (flt.groups && !flt.groups.has(F.group)) continue;
        tot += F.r;
        for (const c of CHAN) { ch[c.c] += F.c[c.c]; listed += F.c[c.c]; }
      }
      let sum = 0;
      chans.forEach((c) => { row[c.k] = pair(m, ch[c.c]); sum += ch[c.c]; });
      /* phần không thuộc 3 kênh chỉ cộng khi đang chọn đủ cả 3 */
      if (chans.length === CHAN.length && Math.abs(tot - listed) > 5) { row.oth = pair(m, tot - listed); sum += tot - listed; }
      row.sd = pair(m, sum);
      row.sdDays = info.days;
      if (info.partial) { row.partial = true; row.notes.push('SUNDAY đến ' + U.dateS(info.cover.to)); }
    }
    /* moments không có nhóm hàng chung với SUNDAY nên bị loại khi lọc nhóm */
    const days = S.mom && flt.src.has('mo') && !flt.groups ? Object.keys(S.mom.days).filter((k) => k.slice(0, 7) === m) : [];
    if (days.length) {
      const a = { x: 0, r: 0 };
      for (const k of days) for (const b of Object.values(S.mom.days[k].b || {})) { a.x += b.amt - b.disc; a.r += b.tot || 0; }
      const [x, r] = SD.vat.pick(a.x, a.r);
      row.mo = { x, r };
      row.moDays = days.length;
      if (days.length < C.dIM(m)) { row.partial = true; row.notes.push(`moments ${days.length}/${C.dIM(m)} ngày`); }
    }
    row.all = add(add(null, row.sd), row.mo);
    return row;
  }

  function sumRows(rows) {
    const t = { partial: false, sdDays: 0, moDays: 0, sdMonths: 0, moMonths: 0, n: rows.length, notes: [] };
    rows.forEach((r) => {
      KEYS.forEach((k) => { if (r[k]) t[k] = add(t[k], r[k]); });
      t.partial = t.partial || r.partial;
      t.notes.push(...r.notes);
      t.sdDays += r.sdDays; t.moDays += r.moDays;
      if (r.sd) t.sdMonths++;
      if (r.mo) t.moMonths++;
    });
    return t;
  }
  /* bình quân/ngày của một nguồn: mỗi chuỗi chia cho số ngày dữ liệu của chính nó */
  function daily(t, k, f = 'x') {
    if (k === 'all') return (t.sd && t.sdDays ? t.sd[f] / t.sdDays : 0) + (t.mo && t.moDays ? t.mo[f] / t.moDays : 0);
    const d = k === 'mo' ? t.moDays : t.sdDays;
    return t[k] && d ? t[k][f] / d : 0;
  }
  /* so với kỳ so sánh. Kỳ chưa đủ ngày hoặc khác số tháng thì so bình quân/ngày. Hai kỳ phải đủ cùng nguồn. */
  function change(cur, prev, k, f = 'x') {
    if (!prev || !cur[k] || !prev[k] || cur.noCmp) return null;
    const need = k === 'all' ? ['sdMonths', 'moMonths'] : k === 'mo' ? ['moMonths'] : ['sdMonths'];
    if (need.some((f) => !!cur[f] !== !!prev[f] || (cur[f] && (cur[f] !== cur.n || prev[f] !== prev.n)))) return null;
    /* cur.same: hai bên đã cắt cùng số ngày (SD.total.compare) thì so thẳng tổng */
    const perDay = !cur.same && (cur.partial || prev.partial || cur.n !== prev.n);
    return C.pct(perDay ? daily(cur, k, f) : cur[k][f], perDay ? daily(prev, k, f) : prev[k][f]);
  }

  /* Hai kỳ để so: sel (đang xem) và base (đối chiếu), tháng xếp theo cặp. Tháng cuối chưa hết thì cả hai cắt cùng số ngày.
     ly: thêm cùng kỳ năm trước cho popup, null nếu không so được cho công bằng */
  function compare(S, flt, sel, base) {
    const need = { sd: CHAN.some((c) => flt.src.has(c.k)) && sel.some((m) => S.M.info[m]), mo: !!S.mom && flt.src.has('mo') && !flt.groups };
    const sum = (data, months) => sumRows(months.map((m) => monthRow(data, m, flt)));
    const side = (months) => {
      const cut = SD.sameDays.of(S, sel, months, need);
      const cur = sum(cut || S, sel);
      if (cut) cur.same = true;
      return { cur, base: sum(cut || S, months), cut };
    };
    const names = (ms) => (!ms.length ? '' : ms.length === 1 ? U.monthVN(ms[0]) : U.monthS(ms[0]) + '–' + U.monthS(ms[ms.length - 1]));
    const main = side(base);
    const today = SD.periods.today();
    if (!main.cut && today.slice(8) === '01' && sel[sel.length - 1] === today.slice(0, 7)) main.cur.noCmp = true;
    const year = sel.map((m) => C.addMonths(m, -12));
    let ly = null;
    if (base.join() !== year.join()) {
      const y = side(year);
      if (y.cut || !y.cur.partial) ly = y;
    }
    return {
      cur: main.cur, base: main.base, same: !!main.cut, note: main.cut ? main.cut.note : '',
      label: main.cut ? main.cut.label : names(sel), baseLabel: main.cut ? main.cut.baseLabel : names(base),
      ly, lyName: 'Cùng kỳ ' + year[year.length - 1].slice(0, 4),
    };
  }

  /* cửa hàng theo thứ tự doanh thu hiện tại; moments đứng sau vì không thuộc SUNDAY */
  const ranked = () => SD.vc.CH_ORDER.map((i) => CHAN.find((c) => c.k === SD.parse.CHANNELS[i].id));
  const sources = () => [...ranked(), MOM];
  /* không truyền tháng thì lấy kỳ đang lọc ở thanh chung; trang có kỳ riêng truyền kỳ của nó */
  function rankStores(S, months, groups = S.flt.groups) {
    if (!S.M || !S.M.months.length) return;
    if (!months) months = C.monthsBetween(S.flt.from, S.flt.to);
    const t = sumRows(months.map((m) => monthRow(S, m, { src: new Set(CHAN.map((c) => c.k)), groups })));
    SD.vc.setChOrder((i) => (t[SD.parse.CHANNELS[i].id] || { x: 0 }).x);
  }

  SD.total = { CHAN, MOM, OTH, SOURCES, KEYS, add, monthRow, sumRows, daily, change, compare, ranked, sources, rankStores };
})();
