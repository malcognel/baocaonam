/* Tìm nhanh và lọc theo cột cho bảng báo cáo của U.dataTable (bảng quản lý sheet đã khai bộ lọc riêng).
   U.quickTable(opt, rows) → { cols, search } hoặc null khi bảng quá ngắn, tắt bằng quick: false, hoặc đã khai filter. */
(function (root) {
  'use strict';
  const U = root.SD.u;
  const MIN_ROWS = 8;

  const rawOf = (c, r) => (c.val ? c.val(r) : c.get ? c.get(r) : r[c.k]);
  /* ô ngày, tháng tìm được theo cả cách đang hiện trên bảng */
  function textOf(v) {
    if (typeof v === 'number') return String(v);
    if (typeof v !== 'string') return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v + ' ' + U.dateVN(v);
    if (/^\d{4}-\d{2}$/.test(v)) return v + ' ' + U.monthVN(v);
    return v;
  }

  /* cột hiện phần trăm thì người dùng gõ số phần trăm */
  function scaleOf(c, sample) {
    if (!c.fmt) return 1;
    try {
      const shown = c.fmt(0.5, sample);
      return String((shown && shown.textContent) || shown).includes('%') ? 100 : 1;
    } catch (e) { return 1; }
  }

  U.quickTable = (opt, rows, st) => {
    /* bảng ngắn thì không cần ô lọc, trừ khi đang lọc dở: ô lọc phải còn để thấy và xóa */
    const filtering = !!(st && st.f && Object.values(st.f).some(Boolean));
    if (opt.sheet || opt.quick === false || !rows.length || (rows.length < MIN_ROWS && !filtering) || opt.cols.some((c) => c.filter)) return null;
    const cols = opt.cols.map((c) => {
      const raw = rawOf(c, rows[0]);
      if (!c.label || c.k === 'mix' || (raw !== null && typeof raw === 'object')) return c; // cột biểu đồ, cơ cấu, nút
      const k = c.num ? scaleOf(c, rows[0]) : 1;
      return Object.assign({}, c, { filter: c.num ? 'num' : 'text',
        fval: c.num ? (r) => (typeof rawOf(c, r) === 'number' ? rawOf(c, r) * k : NaN) : (r) => textOf(rawOf(c, r)) });
    });
    return { cols, search: (r) => cols.filter((c) => c.filter).map((c) => textOf(rawOf(c, r))).join(' · ') };
  };
})(typeof window !== 'undefined' ? window : globalThis);
