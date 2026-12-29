/* Hàng chọn nguồn của Tổng quan chung và trang xu hướng của nó: Tất cả, SUNDAY, từng kênh/cửa hàng, moments, nhóm hàng SUNDAY.
   f = { src: Set nguồn đang chọn, groups: Set nhóm hàng hoặc null }, sửa thẳng vào f rồi gọi redraw. extra = nút đặt cuối hàng. */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  const V = SD.vc;
  const { CHAN, MOM, SOURCES } = SD.total;

  const ALL = SOURCES.map((x) => x.k);
  /* mục có one = một nguồn, bấm thêm để cộng gộp; mục còn lại là nhóm chọn sẵn; null là vạch ngăn */
  const picks = () => [{ name: 'Tất cả', keys: ALL }, null,
    { name: 'SUNDAY', keys: CHAN.map((c) => c.k) }, ...SD.total.ranked().map((c) => ({ name: c.name, color: c.color, one: c.k })), null,
    { name: MOM.name, color: MOM.color, one: MOM.k }, { name: 'Hội An', keys: ['off', MOM.k], title: 'Offline Hội An + moments' }];

  const hasChan = (f) => CHAN.some((c) => f.src.has(c.k));
  const same = (f, keys) => keys.length === f.src.size && keys.every((k) => f.src.has(k));

  /* tên nguồn đang chọn, để ghi chú dưới bộ lọc */
  const sourceName = (f) => {
    const group = picks().find((p) => p && p.keys && same(f, p.keys));
    return group ? group.name : picks().filter((p) => p && p.one && f.src.has(p.one)).map((p) => p.name).join(' + ');
  };

  function sourceRow(S, f, redraw, extra) {
    const chips = picks().map((p) => {
      if (!p) return h('span', { style: { width: '1px', alignSelf: 'stretch', background: 'var(--ink3)', opacity: '.35' } });
      const on = p.one ? f.src.size < ALL.length && f.src.has(p.one) : same(f, p.keys);
      return V.chip(p.name, { on, dot: p.color, title: p.one ? 'Bấm thêm nguồn khác để xem gộp' : p.title, onClick: () => {
        f.src = p.one ? SD.pickMany(f.src, p.one, ALL) : new Set(p.keys);
        if (!hasChan(f)) f.groups = null; // moments không có nhóm hàng SUNDAY
        redraw();
      } });
    });
    return V.chipRow('Nguồn', chips,
       hasChan(f) ? V.groupBtn(S.M.groups, f.groups, (s) => { f.groups = s; redraw(); }) : null, extra || null);
  }

  Object.assign(SD.total, { sourceRow, sourceName, hasChan });
})();
