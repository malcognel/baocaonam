/* Tổng quan chung · Theo kỳ, mục "Khoảng ngày": cắt dữ liệu theo ngày rồi để mô hình tháng sẵn có cộng lại, như same-days.js.
   So kỳ trước = cùng số ngày liền trước; cùng kỳ = đúng ngày đó năm ngoái. Ngày chưa hết thì không đem so.
   cut, plan, yearBack, lastDone không dùng DOM (có test) */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const C = () => SD.calc || require('../calc.js');
  const sameDays = () => SD.sameDays || require('../common/same-days.js');

  const DAY = 86400000;
  const pad = (n) => String(n).padStart(2, '0');
  const shift = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
  const count = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  const localDate = (at) => { const d = new Date(at); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const max = (...a) => a.reduce((x, y) => (y > x ? y : x));
  const min = (...a) => a.reduce((x, y) => (y < x ? y : x));
  /** cùng ngày năm trước; 29/2 thành 28/2 */
  const yearBack = (iso) => `${+iso.slice(0, 4) - 1}-${iso.slice(5) === '02-29' ? '02-28' : iso.slice(5)}`;
  const monthsOf = (from, to) => C().monthsBetween(from.slice(0, 7), to.slice(0, 7));

  /* { sales, mom } chỉ còn các ngày from..to. Tháng không có số theo ngày thì bỏ (trang báo thiếu) */
  function cut({ sales, mom }, from, to) {
    const months = {};
    for (const m of monthsOf(from, to)) {
      const mo = sales.months[m];
      if (!mo || !mo.days) continue;
      const a = max(from, mo.cover.from || m + '-01', m + '-01'), b = min(to, mo.cover.to);
      if (a <= b) months[m] = sameDays().trim(mo, b, a);
    }
    return {
      sales: Object.assign({}, sales, { months }),
      mom: mom ? Object.assign({}, mom, { days: Object.fromEntries(Object.entries(mom.days).filter(([d]) => d >= from && d <= to)) }) : null,
    };
  }

  /* ngày cuối đã hết mà mọi nguồn cần đều có số. need { sd, mo } */
  function lastDone({ sales, mom }, today, need) {
    const list = [shift(today, -1)];
    if (need.sd) {
      const m = Object.keys(sales.months).filter((k) => sales.months[k].days).sort().pop();
      if (m) { list.push(sales.months[m].cover.to); if (sales.months[m].at) list.push(shift(localDate(sales.months[m].at), -1)); }
    }
    if (need.mo && mom && mom.updatedAt) list.push(shift(localDate(mom.updatedAt), -1));
    return min(...list);
  }

  /* hai cặp [từ, đến] để so: phần đã hết của kỳ đang chọn và phần cùng vị trí của kỳ đối chiếu. null: không so được */
  function plan(from, to, cmp, done, first) {
    if (cmp !== 'prev' && cmp !== 'yoy') return null;
    const end = min(to, done);
    if (end < from) return null;
    const n = count(from, end);
    const baseFrom = cmp === 'yoy' ? yearBack(from) : shift(from, -count(from, to));
    const baseTo = cmp === 'yoy' ? yearBack(end) : shift(baseFrom, n - 1);
    return baseFrom < first ? null : { cur: [from, end], base: [baseFrom, baseTo] };
  }

  /* ---------- bản cho trang ---------- */
  /* cảnh báo khi khoảng đang chọn có ngày chưa đủ số; SUNDAY và moments dùng chung */
  const doneNotes = (from, to, done) => {
    if (done >= to) return [];
    return [['info', done >= from ? `Đã đủ số đến ${SD.u.dateVN(done)}. Phần so sánh chỉ tính đến ngày đó.` : 'Khoảng này chưa có ngày nào đủ số nên chưa so.']];
  };

  const firstDay = (S) => {
    const m = S.M.months[0];
    const sd = m ? (S.sales.months[m].cover.from || m + '-01') : '9999';
    const mo = S.mom ? Object.keys(S.mom.days).sort()[0] || '9999' : '9999';
    return min(sd, mo);
  };

  /* khoảng mở đầu khi vừa chọn: đúng các tháng đang xem, không quá hôm nay */
  const start = (S, fromMonth, toMonth) => {
    const today = SD.periods.today();
    const to = min(today, `${toMonth}-${pad(C().dIM(toMonth))}`);
    return { from: max(firstDay(S), fromMonth + '-01'), to };
  };

  /* flt { dayFrom, dayTo, cmp, src, groups } → { S: dữ liệu đã cắt, months, cmp, label, notes, limits } */
  function of(S, flt) {
    const { dayFrom: from, dayTo: to } = flt;
    const today = SD.periods.today();
    const sdKeys = SD.total.CHAN.map((c) => c.k);
    const need = { sd: sdKeys.some((k) => flt.src.has(k)), mo: !!S.mom && flt.src.has('mo') && !flt.groups };
    const data = (a, b) => {
      const c = cut(S, a, b);
      return Object.assign({}, S, c, { M: C().buildModel(c.sales, S.inv) });
    };
    const sum = (d, a, b) => SD.total.sumRows(monthsOf(a, b).map((m) => SD.total.monthRow(d, m, flt)));
    const names = (a, b) => sameDays().span(a, b, true);
    const first = firstDay(S), done = lastDone(S, today, need);
    const side = (p) => {
      const cur = sum(data(...p.cur), ...p.cur);
      cur.same = true; // hai bên cùng số ngày nên so thẳng tổng
      return { cur, base: sum(data(...p.base), ...p.base) };
    };
    const p = plan(from, to, flt.cmp, done, first);
    let cmp = null;
    if (p) {
      const y = flt.cmp === 'prev' ? plan(from, to, 'yoy', done, first) : null;
      const label = names(...p.cur), baseLabel = names(...p.base);
      cmp = Object.assign(side(p), {
        same: true, label, baseLabel, note: `So ${label} với ${baseLabel}.`,
        ly: y ? side(y) : null, lyName: 'Cùng kỳ ' + yearBack(to).slice(0, 4),
      });
    }
    const notes = doneNotes(from, to, done);
    const label = from === to ? SD.u.datePlain(from) : `${SD.u.datePlain(from)} → ${SD.u.datePlain(to)}`;
    notes.push(['info', 'Số theo ngày lấy từ file chi tiết nên có thể lệch nhẹ tổng tháng. Ký gửi chốt cuối tháng nên khoảng ngắn có thể chưa có.']);
    return { S: data(from, to), months: monthsOf(from, to), cmp, label, notes, limits: { min: first, max: today } };
  }

  SD.totalRange = { cut, plan, lastDone, yearBack, count, start, of, notes: doneNotes };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.totalRange;
})(typeof window !== 'undefined' ? window : globalThis);
