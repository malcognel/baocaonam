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
      const v = cur.get(code) || { q: 0, r: 0 };
      const b = base && base.bySku.get(code);
      return Object.assign({ chain, code, q: v.q, r: v.r, bq: base ? (b ? b.q : 0) : null, dr: base ? v.r - (b ? b.r : 0) : null }, info(code, v, b));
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
        q: total(kids, 'q'), r: total(kids, 'r'), bq: total(kids, 'bq'), dr: total(kids, 'dr'), kids };
    }).sort(byRevenue);
  };

  const hasKids = (x) => !!x.kids && (x.kids.length > 1 || x.kids[0].code !== x.code);
  const one = (n) => (n === null ? '–' : Number.isInteger(n) ? U.int(n) : n.toFixed(1).replace('.', ','));
  const signed = (v) => (v === null ? '–' : (v > 0 ? '+' : '') + U.vnd(Math.round(v)));
  const kidTable = (x) => {
    const { h } = SD.u;
    const head = ['Mã hàng', 'Tên (màu, thuộc tính, size)', 'SL', 'Doanh thu', 'SL mốc', 'Chênh doanh thu'];
    return h('div', { class: 'kidwrap' }, h('table', { class: 't kid' },
      h('thead', null, h('tr', null, head.map((t, i) => h('th', { class: i > 1 ? 'num' : '' }, t)))),
      h('tbody', null, x.kids.map((k) => h('tr', null, h('td', null, k.code), h('td', { class: 'wrap' }, k.name),
        [U.int(k.q), U.vnd(k.r), one(k.bq), signed(k.dr)].map((v) => h('td', { class: 'num' }, v)))))));
  };

  /* mỗi nguồn một bảng vì là mô hình bán khác nhau; doanh thu cao nhất đứng trên */
  const SOLD = ['onl', 'off', 'kg', 'mo'];
  NS.soldBySource = ({ S, days, day, base, baseName, got, keep }) => {
    const baseDays = base.map((b) => days.find((x) => x.d === b.d));
    return SOLD.filter((k) => got.has(k)).map((k) => {
      const one = (x) => SD.totalDay.pick(x, new Set([k]), keep);
      const items = NS.items(S, one(day), baseDays.map(one));
      const rows = k === 'mo' ? items.sort(byRevenue) : NS.byParent(S, items); // món moments không có mã cha
      const name = SOURCES.find((c) => c.k === k).name;
      const none = k === 'mo' && !(day.mo.items && day.mo.items.size);
      if (!rows.length && !none) return null;
      return SD.u.h('div', { style: { marginTop: '14px' } }, none ? V.banner('info', 'moments ngày này chỉ có tổng hóa đơn, chưa có chi tiết món.')
        : NS.itemTable(day.d, rows, baseName, { title: name + ' · bán gì', pageSize: 10, hide: k === 'mo' ? ['chain', 'group'] : ['chain'], csv: 'ban-ngay-' + k + '-' + day.d }));
    });
  };

  /* opt: title (mặc định "Bán gì"), pageSize, hide (khóa cột không dùng), csv (null = không cho xuất) */
  NS.itemTable = (day, rows, baseName, opt = {}) => {
    const tree = rows.some(hasKids);
    return V.card((opt.title || 'Bán gì') + ' ' + U.dateVN(day), baseName ? 'So với ' + baseName : 'Chưa có ngày làm mốc', U.dataTable({
      rows, sort: { k: 'r', dir: 'desc' }, pageSize: opt.pageSize || 30, csv: opt.csv === undefined ? 'ban-ngay-' + day : opt.csv, search: (x) => [x, ...(x.kids || [])].map((k) => k.code + ' ' + k.name).join(' ') + ' ' + x.chain, searchPh: 'Tìm mã, tên, chuỗi…',
      rowId: (x) => x.chain + ' ' + x.code, expand: tree ? kidTable : null, canExpand: hasKids,
      cols: [
        { k: 'chain', label: 'Chuỗi', get: (x) => x.chain },
        { k: 'code', label: 'Mã', get: (x) => x.code },
        { k: 'name', label: 'Tên hàng', get: (x) => x.name, cls: 'wrap' },
        { k: 'group', label: 'Nhóm', get: (x) => x.group },
        { k: 'q', label: 'SL', num: true, get: (x) => x.q, fmt: U.int },
        { k: 'r', label: 'Doanh thu', num: true, get: (x) => x.r, fmt: U.vnd },
        { k: 'bq', label: 'SL mốc', num: true, get: (x) => x.bq, fmt: one },
        { k: 'dr', label: 'Chênh doanh thu', num: true, get: (x) => x.dr, fmt: signed },
      ].filter((c) => !(opt.hide || []).includes(c.k)) }).el);
  };

  /* rows: các ngày của tháng đang xem, đã cộng theo nguồn chọn, kèm lv (mức đông vắng) */
  /* cols: cột sau Tổng và các nguồn; mặc định số hóa đơn hai chuỗi */
  const BILLS = [
    { k: 'sdN', label: 'HĐ SUNDAY', num: true, get: (x) => x.sdN, fmt: (v) => (v === null ? '–' : U.int(v)) },
    { k: 'moN', label: 'HĐ moments', num: true, get: (x) => x.moN, fmt: (v) => (v === null ? '–' : U.int(v)) },
  ];
  /* opt: cols, hint, csv (null = không cho xuất) */
  NS.dayTable = (month, rows, src, onDay, opt = {}) => V.card('Từng ngày trong ' + U.monthVN(month), opt.hint || 'Số chưa VAT. Bấm một dòng để xem ngày đó', U.dataTable({
    rows, sort: { k: 'd', dir: 'desc' }, pageSize: 31, csv: opt.csv === undefined ? 'tung-ngay-' + month : opt.csv, onRow: (x) => onDay(x.d),
    cols: [
      { k: 'd', label: 'Ngày', get: (x) => x.d, fmt: (v) => U.dateVN(v) },
      { k: 'lv', label: 'Mức', get: (x) => x.lv, fmt: (v) => NS.levelTag(v) },
      { k: 'v', label: 'Tổng', num: true, get: (x) => x.v, fmt: U.vnd },
      ...SOURCES.filter((c) => src.has(c.k)).map((c) => ({ k: c.k, label: c.name, num: true, get: (x) => x.ch[c.k], fmt: (v) => (v === null ? '–' : U.vnd(v)) })),
      ...(opt.cols || BILLS),
    ] }).el);
})();
