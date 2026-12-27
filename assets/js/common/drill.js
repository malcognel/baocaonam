/* Popup chi tiết một con số, dùng chung mọi dashboard: con số, cách tính, bảng tách theo nguồn/kênh, rồi các bảng phụ.
   Số, tiêu đề và % ở đầu popup lấy từ chính thẻ nên luôn khớp. Bảng: U.sheet.table; phép gộp: drill-model.js */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const { h } = U;
  const V = SD.vc;
  const M = SD.drillModel;
  const NS = (SD.drill = {});
  const opened = [];

  NS.closeAll = () => { while (opened.length) opened.pop().close(); };

  const small = (...kids) => h('small', { class: 'mute' }, ...kids);
  const row = (r) => h('tr', r.open ? { class: 'click', tabindex: '0', onclick: r.open, onkeydown: (e) => { if (e.key === 'Enter') r.open(); } } : null,
    r.cells.map((c, i) => h('td', { class: i ? 'num' : 'wrap' }, c, !i && r.open ? ' ›' : null)));
  const section = (s) => h('section', { class: s.cmp ? 'dsec cmp' : 'dsec' }, h('h3', null, s.title), s.hint ? h('div', { class: 'mute dhint' }, s.hint) : null,
    s.rows.length ? U.sheet.table(s.head, s.rows.map(row)) : h('div', { class: 'mute' }, 'Không có số.'));

  /* điện thoại: khối báo cáo gập lại còn tiêu đề, bấm mới mở, để popup không dài */
  const fold = (box) => {
    if (!matchMedia('(max-width:900px)').matches) return;
    box.querySelectorAll('.card > .head').forEach((head) => {
      const card = head.parentElement;
      const flip = () => head.setAttribute('aria-expanded', card.classList.toggle('open'));
      card.classList.add('fold');
      Object.entries({ role: 'button', tabindex: '0', 'aria-expanded': 'false' }).forEach(([k, v]) => head.setAttribute(k, v));
      head.addEventListener('click', (e) => { if (!e.target.closest('button, a, select, input')) flip(); });
      head.addEventListener('keydown', (e) => { if (e.target === head && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); flip(); } });
    });
  };

  /* o: title, value, unit, delta, cmpText, invert (lấy từ thẻ); full, note, sections, actions: [[nhãn, hàm]];
     reports(lay): vẽ lại các khối báo cáo của trang vào popup, lọc theo con số. Có reports thì chỉ giữ bảng tách đầu tiên, các bảng phụ đã có trong báo cáo */
  NS.open = (o) => {
    const more = o.reports ? h('div', { class: 'drep' }) : null;
    const body = h('div', { class: 'drill' },
      h('div', { class: 'dnum' }, o.value, o.unit ? h('small', null, ' ' + o.unit) : null),
      o.full ? h('div', { class: 'mute' }, o.full) : null,
      o.delta !== undefined ? h('div', { class: 'dcmp' }, U.delta(o.delta, { invert: o.invert }), ' ', h('span', { class: 'mute' }, o.cmpText || '')) : null,
      o.note ? h('p', { class: 'dnote' }, o.note) : null,
      (o.sections || []).filter(Boolean).slice(0, more ? 1 : undefined).map(section),
      o.actions && o.actions.length ? h('div', { class: 'dact' }, o.actions.map(([label, fn]) => h('button', { type: 'button', class: 'btn pri', onclick: fn }, label))) : null,
      more);
    opened.push(U.modal(o.title, body, { width: more ? '1100px' : '760px' }));
    if (more) { o.reports(V.page(more)); fold(more); }
  };

  /* thẻ số bấm được: build() trả phần còn lại của popup. Thẻ không có số thì không bấm được */
  NS.kpi = (o, build) => V.kpi(o.value === '–' || !build ? o : Object.assign({}, o, {
    onClick: () => NS.open(Object.assign({ title: o.title, value: o.value, unit: o.unit, delta: o.delta, cmpText: o.cmpText, invert: o.invert }, build())),
  }));

  /* bảng tách: rows từ SD.drillModel.split, thêm open nếu bấm được. o: name, label, fmt, baseName, hint, sub(dòng), perDay (% tính theo bình quân/ngày).
     Có mốc so thì mốc đứng trước, cột đang xem đứng cuối, in đậm và mang % tăng giảm */
  NS.split = (title, rows, o) => {
    const fmt = (v) => (v === null || v === undefined ? 'không có số' : o.fmt(v));
    const withBase = rows.some((r) => r.base !== null && r.base !== undefined);
    const label = o.label || 'Doanh thu';
    const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    const change = (r) => (r.chg === null ? small('–') : h('small', null, U.delta(r.chg, { invert: o.invert }), o.perDay ? ' theo ngày' : ''));
    return {
      title, hint: o.hint, cmp: withBase,
      head: [[o.name || 'Nguồn'], ...(withBase ? [[cap(o.baseName || 'Mốc so'), 1]] : []), [withBase ? label + ' đang xem' : label, 1]],
      rows: rows.map((r) => ({ open: r.open, cells: [r.name,
        ...(withBase ? [fmt(r.base)] : []),
        [fmt(r.v), withBase ? change(r) : null, r.share === null || r.share === undefined ? null : small(U.pct0(r.share) + ' của tổng'), o.sub ? small(o.sub(r)) : null]] })),
    };
  };

  /* danh sách hai cột: rows [{ name, value, sub, open }] */
  NS.list = (title, rows, o = {}) => ({
    title, hint: o.hint, head: [[o.name || 'Mục'], [o.label || 'Doanh thu', 1]],
    rows: rows.map((r) => ({ open: r.open, cells: [r.name, [r.value, r.sub ? small(r.sub) : null]] })),
  });

  /* theo giờ: hours { 'HH': [hóa đơn, tiền] }; không có thì bỏ cả mục */
  NS.hours = (hours, o = {}) => {
    const rows = M.hourRows(hours);
    return rows.length ? NS.list('Theo giờ', rows.map((x) => ({ name: x.hh + 'h', value: U.vnd(x.r), sub: U.int(x.n) + ' ' + (o.unit || 'hóa đơn') })), { name: 'Giờ', hint: o.hint }) : null;
  };

  /* thẻ "7 ngày qua". o: note (nguồn số), onDay(ngày) */
  NS.week = (series, day, partial, back, o) => {
    const w = M.weekRows(series, day, partial, back);
    const rows = w.rows.map((x) => ({ name: U.dateS(x.d), v: x.v, base: x.bv, bd: x.bd, open: o.onDay && x.v !== null ? () => { NS.closeAll(); o.onDay(x.d); } : null }));
    return {
      full: U.vnd(w.total) + ' đ · mốc ' + U.vnd(w.other) + ' đ',
      note: `Cộng 7 ngày đến ${U.dateVN(w.end)}, so 7 ngày cách đó ${back} ngày. ${o.note || ''}`,
      sections: [NS.split('Từng ngày', M.split(w.total, rows, { additive: false }), { name: 'Ngày', fmt: U.vnd, baseName: 'Ngày mốc' })],
    };
  };

  /* thẻ "Ngày này": giá trị của ngày so ngưỡng 28 ngày trước */
  NS.level = (series, day, o = {}) => {
    const s = M.levelStats(series, day);
    const money = (v) => (v === null ? 'không có số' : U.vnd(v));
    return {
      note: `So doanh thu ngày ${U.dateVN(day)} với ${s.n} ngày đã bán xong trong 28 ngày trước. ${o.note || ''}`,
      sections: [NS.list('Ngưỡng xếp', [['Ngày đang xem', s.cur], ['Đông: từ', s.p75], ['Trung bình', s.avg], ['Vắng: đến', s.p25]].map(([name, v]) => ({ name, value: money(v) })))],
    };
  };
})();
