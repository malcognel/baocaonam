/* Bảng của trang Tổng quan chung · Theo ngày: bán gì trong ngày (mỗi nguồn một bảng) và từng ngày trong tháng */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const V = SD.vc;
  const DM = SD.dayModel;
  const { SOURCES } = SD.total;
  const NS = (SD.tday = SD.tday || {});

  /* gộp món của ngày đang xem với trung bình các ngày mốc. Món bán ở ngày mốc mà hôm đó không bán vẫn có dòng */
  function merge(chain, cur, baseSums, info) {
    if (!cur) return [];
    const base = DM.mean(baseSums);
    const codes = new Set([...cur.keys(), ...(base ? base.bySku.keys() : [])]);
    return [...codes].map((code) => {
      const v = cur.get(code) || { q: 0, r: 0 }; // không bán hôm đó: km để trống, đừng thành 0 khi chưa có số khuyến mãi
      const b = base && base.bySku.get(code);
      return Object.assign({ chain, code, q: v.q, r: v.r, km: v.km === undefined ? null : v.km, bq: base ? (b ? b.q : 0) : null, dr: base ? v.r - (b ? b.r : 0) : null }, info(code, v, b));
    });
  }

  NS.merge = merge;
  NS.items = (S, cur, base) => {
    const sku = (code) => S.sales.products[code] || [code, 'Nhóm khác'];
    const sd = merge('SUNDAY', cur.sdSum && cur.sdSum.bySku, base.map((x) => x.sdSum).filter(Boolean), (code) => ({ name: sku(code)[0], group: sku(code)[1] }));
    /* moments có ngày chỉ lấy được tổng hóa đơn: ngày không có món thì không đem so món */
    const withItems = base.filter((x) => x.moItems && x.moItems.size);
    const names = new Map();
    for (const x of [cur, ...withItems]) if (x.moItems) for (const [code, o] of x.moItems) names.set(code, o.name);
    const mo = cur.moItems && cur.moItems.size ? merge('moments', cur.moItems, withItems.map((x) => ({ q: 0, r: 0, n: 0, bySku: x.moItems })), (code) => Object.assign({ name: names.get(code) || code, group: '' }, code === 'undefined' ? { code: '–' } : null)) : [];
    return [...sd, ...mo];
  };

  const byRevenue = (a, b) => b.r - a.r;
  const total = (list, k) => (list.every((x) => x[k] === null) ? null : list.reduce((a, x) => a + (x[k] || 0), 0));

  /* gộp mã hàng (màu, thuộc tính, size) về mã cha; kids giữ từng mã để bung ra */
  NS.byParent = (S, rows) => {
    const by = new Map();
    for (const x of rows) {
      const p = S.M.prod[x.code] ? S.M.prod[x.code].parent : SD.parse.parentOf(x.code);
      if (!by.has(p)) by.set(p, []);
      by.get(p).push(x);
    }
    return [...by].map(([code, list]) => {
      const kids = list.sort(byRevenue), P = S.M.parents[code];
      return { chain: kids[0].chain, code, name: P ? P.name : kids[0].name, group: P ? P.group : kids[0].group,
        q: total(kids, 'q'), r: total(kids, 'r'), km: total(kids, 'km'), bq: total(kids, 'bq'), dr: total(kids, 'dr'), kids };
    }).sort(byRevenue);
  };

  const hasKids = (x) => !!x.kids && (x.kids.length > 1 || x.kids[0].code !== x.code);
  /* khuyến mãi kèm tỷ lệ trên tiền hàng (doanh thu + khuyến mãi); chưa có số thì gạch */
  const kmShare = (km, r) => (km + r > 0 ? U.pct0(km / (km + r)) : '–');
  const kmCell = (km, x) => (km === null || km === undefined ? '–' : km ? [U.vnd(Math.round(km)), x.r === undefined ? null : SD.u.h('small', { class: 'mute', style: { display: 'block' } }, kmShare(km, x.r))] : '0'); // dòng tổng cộng không có r nên không kèm tỷ lệ
  NS.kmCol = { k: 'km', label: 'Khuyến mãi', num: true, title: 'Tiền giảm giá, khuyến mãi; phần trăm tính trên tiền hàng', get: (x) => x.km, fmt: kmCell };

  /* dòng đầu bảng: cả bảng so đúng ngày này năm trước (từng món mỗi năm một khác nên không so từng món).
     rows, ly: các dòng { r, km } của hai ngày; ly null = năm trước chưa có số theo món */
  NS.lastYear = (day) => (Number(day.slice(0, 4)) - 1) + day.slice(4);
  /* opt.partial: ngày chưa hết thì không báo tăng giảm. opt.bill = { now, then }: { r, km } tính theo hóa đơn, dùng cho moments
     vì CukCuk ghi giảm giá ở hóa đơn, không ghi ở món */
  NS.versus = (day, rows, ly, opt = {}) => {
    const lyDay = U.dateVN(NS.lastYear(day));
    const sum = (list) => ({ r: list.reduce((a, x) => a + (x.r || 0), 0), km: total(list, 'km') });
    const now = opt.bill ? opt.bill.now : sum(rows);
    const then = opt.bill ? opt.bill.then : ly && ly.length ? sum(ly) : null;
    const lyR = then ? then.r : 0;
    return SD.u.h('span', null, `Doanh thu ${U.short(now.r)} `,
      opt.partial ? '· ngày chưa hết, chưa so' : lyR ? [U.delta(SD.calc.pct(now.r, lyR)), ` so ${lyDay} (${U.short(lyR)})`] : `· chưa có số ngày ${lyDay}`,
      now.km === null ? (rows.length ? ' · chưa có số khuyến mãi (nhập lại file chi tiết hóa đơn)' : '') : ` · Khuyến mãi ${U.short(now.km)} (${kmShare(now.km, now.r)})`,
      now.km === null || !lyR ? '' : then.km === null ? ', năm trước chưa có số' : `, năm trước ${U.short(then.km)} (${kmShare(then.km, lyR)})`);
  };

  /* ô doanh thu bấm được khi có open(mã, dòng); dòng tổng cộng không có mã nên để chữ thường */
  const money = (v, x, open) => (open && x.code !== undefined ? SD.u.h('button', { type: 'button', class: 'linkbtn', title: 'Xem hóa đơn', onclick: (e) => { e.stopPropagation(); open(x.kids ? x.kids.map((k) => k.code) : [x.code], x); } }, U.vnd(v)) : U.vnd(v));
  NS.money = money;

  const kidTable = (x, open) => {
    const { h } = SD.u;
    const head = ['Mã hàng', 'Tên (màu, thuộc tính, size)', 'SL', 'Doanh thu', 'Khuyến mãi'];
    return h('div', { class: 'kidwrap' }, h('table', { class: 't kid' },
      h('thead', null, h('tr', null, head.map((t, i) => h('th', { class: i > 1 ? 'num' : '' }, t)))),
      h('tbody', null, x.kids.map((k) => h('tr', null, h('td', null, k.code), h('td', { class: 'wrap' }, k.name),
        [U.int(k.q), money(k.r, k, open), kmCell(k.km, k)].map((v) => h('td', { class: 'num' }, v)))))));
  };

  /* mã bán trong một ngày, gọn để nằm trong dòng bung: mã cha (từ SD.tday.byParent), bấm + hiện mã con ngay dưới */
  NS.soldList = soldList;
  function soldList(rows) {
    const h = U.h;
    const small = (...c) => h('small', { class: 'mute' }, ...c);
    const line = (x, btn, kid) => h('tr', null, h('td', null, btn), h('td', { class: kid ? 'name mute' : 'name' }, x.name, small(x.code)), h('td', { class: 'num' }, U.int(x.q)),
      h('td', { class: 'num' }, U.vnd(x.r), x.km ? small('KM ' + U.vnd(Math.round(x.km))) : null));
    const body = rows.flatMap((p) => {
      const kids = SD.tday.hasKids(p) ? p.kids.map((k) => line(k, null, true)) : [];
      kids.forEach((n) => { n.hidden = true; });
      const btn = kids.length ? h('span', Object.assign({ class: 'exp-btn', role: 'button', onclick: (e) => { const open = kids[0].hidden; kids.forEach((n) => { n.hidden = !open; }); e.currentTarget.textContent = open ? '–' : '+'; } }, SD.press), '+') : null;
      return [line(p, btn), ...kids];
    });
    const head = ['', 'Tên hàng', 'SL', 'Doanh thu'];
    return h('div', { class: 'kidwrap slim' }, h('table', { class: 't kid' }, h('thead', null, h('tr', null, head.map((c, i) => h('th', { class: i > 1 ? 'num' : '' }, c)))), h('tbody', null, body)));
  }

  /* mỗi nguồn một bảng vì là mô hình bán khác nhau; doanh thu cao nhất đứng trên */
  const SOLD = ['onl', 'off', 'kg', 'mo'];
  NS.soldBySource = ({ S, days, day, base, baseName, got, keep }) => {
    const baseDays = base.map((b) => days.find((x) => x.d === b.d));
    const last = days.find((x) => x.d === NS.lastYear(day.d));
    return SOLD.filter((k) => got.has(k)).map((k) => {
      const one = (x) => SD.totalDay.pick(x, new Set([k]), keep);
      const items = NS.items(S, one(day), baseDays.map(one));
      const rows = k === 'mo' ? items.sort(byRevenue) : NS.byParent(S, items); // món moments không có mã cha
      const name = SOURCES.find((c) => c.k === k).name;
      const ly = last ? NS.items(S, one(last), []) : null;
      const bill = (x) => (x && x.mo ? { r: x.mo.x, km: x.mo.disc } : null);
      const none = k === 'mo' && !(day.mo.items && day.mo.items.size);
      if (!rows.length && !none) return null;
      const at = SD.parse.CHANNELS.findIndex((c) => c.id === k); // moments không có hóa đơn từng món
      const open = at < 0 ? null : (codes, x) => SD.bills.open({ S, day: day.d, chans: new Set([at]), codes: codes && new Set(codes), title: name + (x ? ' · ' + x.name : ' · hóa đơn') });
      return SD.u.h('div', { style: { marginTop: '14px' } }, none ? V.banner('info', 'moments ngày này chỉ có tổng hóa đơn, chưa có chi tiết món.')
        : NS.itemTable(day.d, rows, ly, { title: name + ' · bán gì', pageSize: 10, partial: day.partial, bill: k === 'mo' ? { now: bill(day), then: bill(last) } : null, hide: k === 'mo' ? ['chain', 'group', 'km'] : ['chain'], csv: 'ban-ngay-' + k + '-' + day.d, open, openAll: open && (() => open(null)) }));
    });
  };

  /* ly: các dòng của đúng ngày này năm trước (null = chưa có). opt: title (mặc định "Bán gì"), pageSize, hide (khóa cột không dùng), csv (null = không cho xuất), partial, bill (xem versus), open(mã, dòng) khi bấm ô doanh thu, openAll khi bấm "Xem hóa đơn". Bảng cả kỳ (sold-period.js): head, sub thay tiêu đề và dòng đầu, day và ly để null */
  NS.kidTable = kidTable;
  NS.hasKids = hasKids;
  NS.itemTable = (day, all, ly, opt = {}) => {
    const sold = (x) => x.q || x.r || x.km; // món chỉ bán ở ngày mốc không thành dòng
    const rows = all.filter(sold).map((x) => (x.kids ? Object.assign({}, x, { kids: x.kids.filter(sold) }) : x));
    const tree = rows.some(hasKids);
    let sub = opt.sub || NS.versus(day, rows, ly, opt);
    if (opt.openAll) sub = SD.u.h('span', null, sub, ' · ', SD.u.h('button', { type: 'button', class: 'linkbtn', onclick: opt.openAll }, 'Xem hóa đơn'));
    return V.card(opt.head || (opt.title || 'Bán gì') + ' ' + U.dateVN(day), sub, U.dataTable({
      rows, sort: { k: 'r', dir: 'desc' }, pageSize: opt.pageSize || 30, csv: opt.csv === undefined ? 'ban-ngay-' + day : opt.csv, search: (x) => [x, ...(x.kids || [])].map((k) => k.code + ' ' + k.name).join(' ') + ' ' + x.chain, searchPh: 'Tìm mã, tên, chuỗi…',
      rowId: (x) => x.chain + ' ' + x.code, expand: tree ? (x) => kidTable(x, opt.open) : null, canExpand: hasKids,
      cols: [
        { k: 'chain', label: 'Chuỗi', get: (x) => x.chain },
        { k: 'code', label: 'Mã', get: (x) => x.code },
        { k: 'name', label: 'Tên hàng', get: (x) => x.name, cls: 'wrap' },
        { k: 'group', label: 'Nhóm', get: (x) => x.group },
        { k: 'q', label: 'SL', num: true, get: (x) => x.q, fmt: U.int },
        { k: 'r', label: 'Doanh thu', num: true, get: (x) => x.r, fmt: (v, x) => money(v, x, opt.open) },
        NS.kmCol,
      ].filter((c) => !(opt.hide || []).includes(c.k)) }).el);
  };

  /* rows: các ngày của tháng đang xem, đã cộng theo nguồn chọn, kèm lv (mức đông vắng) */
  /* cols: cột sau Tổng và các nguồn; mặc định số hóa đơn hai chuỗi */
  const BILLS = [
    { k: 'sdN', label: 'HĐ SUNDAY', num: true, get: (x) => x.sdN, fmt: (v) => (v === null ? '–' : U.int(v)) },
    { k: 'moN', label: 'HĐ moments', num: true, get: (x) => x.moN, fmt: (v) => (v === null ? '–' : U.int(v)) },
  ];
  /* opt: cols, hint, csv (null = không cho xuất), title, level (false = không có cột Mức), expand, footer */
  NS.dayTable = (month, rows, src, onDay, opt = {}) => V.card(opt.title || 'Từng ngày trong ' + U.monthVN(month), opt.hint || `Số ${SD.vat.word()}. ` + 'Bấm một dòng để xem ngày đó', U.dataTable({
    rows, sort: { k: 'd', dir: 'desc' }, pageSize: 31, csv: opt.csv === undefined ? 'tung-ngay-' + month : opt.csv, onRow: (x) => onDay(x.d), rowId: (x) => x.d, expand: opt.expand, footer: opt.footer,
    cols: [
      { k: 'd', label: 'Ngày', get: (x) => x.d, fmt: (v) => U.dateVN(v) },
      { k: 'lv', label: 'Mức', get: (x) => x.lv, fmt: (v) => NS.levelTag(v) },
      { k: 'v', label: 'Tổng', num: true, get: (x) => x.v, fmt: U.vnd },
      ...SOURCES.filter((c) => src.has(c.k)).map((c) => ({ k: c.k, label: c.name, num: true, get: (x) => x.ch[c.k], fmt: (v) => (v === null ? '–' : U.vnd(v)) })),
      ...(opt.cols || BILLS),
    ].filter((c) => opt.level !== false || c.k !== 'lv') }).el);
})();
