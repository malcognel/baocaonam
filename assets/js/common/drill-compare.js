/* Khối so sánh trong popup: mỗi nguồn một khối, số chênh và %, hai thanh (đang xem, đối chiếu), dòng cùng kỳ năm trước.
   rows [{ name, v, base, chg, share, ly, lyChg, sub, baseName, open }]; o: fmt, curName, baseName, invert, perDay, lyName */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const { h } = U;

  const has = (v) => v !== null && v !== undefined;
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  SD.drillCompare = (rows, o) => {
    const fmt = (v) => (has(v) ? o.fmt(v) : 'không có số');
    const max = Math.max(...rows.map((r) => Math.max(Math.abs(r.v || 0), Math.abs(r.base || 0))), 1);
    /* tiền thì số chênh viết gọn; đang so bình quân ngày thì không ghi số chênh tổng */
    const diff = (r) => {
      if (o.perDay || !has(r.v) || !has(r.base) || r.v === r.base) return '';
      const d = r.v - r.base;
      return ` · ${d > 0 ? '+' : '−'}${(o.fmt === U.vnd ? U.short : o.fmt)(Math.abs(d))}`;
    };
    const bar = (label, v, cur) => h('div', { class: cur ? 'cmpbar cur' : 'cmpbar' },
      h('span', null, label), h('b', null, fmt(v)), h('i', { style: { width: (Math.abs(v || 0) / max * 100).toFixed(1) + '%' } }));
    const block = (r) => h('div', Object.assign({ class: 'cmprow' + (r.open ? ' click' : '') }, r.open ? {
      role: 'button', tabindex: '0', onclick: r.open, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); r.open(); } },
    } : {}),
      h('div', { class: 'cmphead' }, h('strong', null, r.name, r.open ? ' ›' : null),
        r.chg === null ? h('small', { class: 'mute' }, '–') : h('small', null, U.delta(r.chg, { invert: o.invert }), o.perDay ? ' theo ngày' : diff(r))),
      bar(o.curName || 'Đang xem', r.v, true),
      bar(cap(r.baseName || o.baseName || 'mốc so'), r.base),
      has(r.ly) ? h('div', { class: 'cmpfoot' }, `${o.lyName}: ${fmt(r.ly)} `, has(r.lyChg) ? U.delta(r.lyChg, { invert: o.invert }) : null) : null,
      has(r.share) || r.sub ? h('div', { class: 'cmpfoot' }, [has(r.share) ? U.pct0(r.share) + ' của tổng' : '', r.sub || ''].filter(Boolean).join(' · ')) : null);
    return h('div', { class: 'cmplist' }, rows.map(block));
  };
})();
