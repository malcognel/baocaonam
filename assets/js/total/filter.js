/* Hàng chọn nguồn của Tổng quan chung và trang xu hướng của nó: Tất cả, SUNDAY, từng kênh/cửa hàng, moments, nhóm hàng SUNDAY.
   f = { src: Set nguồn đang chọn, groups: Set nhóm hàng hoặc null }, sửa thẳng vào f rồi gọi redraw. extra = nút đặt cuối hàng. */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  const V = SD.vc;
  const { CHAN, MOM, SOURCES } = SD.total;

  /* bấm một lần là xem riêng nguồn đó; null là vạch ngăn */
  const PICKS = [{ name: 'Tất cả', keys: SOURCES.map((x) => x.k) }, null,
    { name: 'SUNDAY', keys: CHAN.map((c) => c.k) }, ...CHAN.map((c) => ({ name: c.name, color: c.color, keys: [c.k] })), null,
    { name: MOM.name, color: MOM.color, keys: [MOM.k] }];

  const hasChan = (f) => CHAN.some((c) => f.src.has(c.k));

  /* tên nguồn đang chọn, để ghi chú dưới bộ lọc */
  const sourceName = (f) => (PICKS.find((p) => p && p.keys.length === f.src.size && p.keys.every((k) => f.src.has(k))) || {}).name || '';

  function sourceRow(S, f, redraw, extra) {
    const chips = PICKS.map((p) => {
      if (!p) return h('span', { style: { width: '1px', alignSelf: 'stretch', background: 'var(--ink3)', opacity: '.35' } });
      const on = p.keys.length === f.src.size && p.keys.every((k) => f.src.has(k));
      return V.chip(p.name, { on, dot: p.color, onClick: () => {
        f.src = new Set(p.keys);
        if (!hasChan(f)) f.groups = null; // moments không có nhóm hàng SUNDAY
        redraw();
      } });
    });
    return h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginTop: '10px' } },
      V.lbl('Nguồn'), chips, hasChan(f) ? V.groupBtn(S.M.groups, f.groups, (s) => { f.groups = s; redraw(); }) : null, extra || null);
  }

  Object.assign(SD.total, { sourceRow, sourceName, hasChan });
})();
