/* Doanh số Online · Xu hướng & mùa vụ. Doanh thu đơn hàng đã bỏ đơn hủy, gồm đơn tạm; vẽ bằng common/trends.js. */
(function () {
  'use strict';
  const SD = window.SD;
  const flt = { metric: 'r', ch: [] };

  /* mỗi ngày từ đơn đầu đến đơn cuối một dòng, ngày không có đơn tính 0 để tháng không bị coi là thiếu ngày */
  function perDay(lines, orderKeys) {
    const by = {};
    for (const l of lines) (by[l.d] || (by[l.d] = [])).push(l);
    const have = Object.keys(by).sort();
    const out = [];
    if (!have.length) return out;
    for (let t = Date.parse(have[0] + 'T00:00:00Z'); t <= Date.parse(have[have.length - 1] + 'T00:00:00Z'); t += 86400000) {
      const d = new Date(t).toISOString().slice(0, 10);
      const list = by[d] || [];
      const r = list.reduce((a, l) => a + l.net, 0);
      out.push({ d, r, gross: SD.vat.other(r), q: orderKeys(list).length });
    }
    return out;
  }

  (SD.views = SD.views || {})['d-trends'] = () => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const root = h('div');
    const draw = () => {
      const store = SD.daily.cached();
      if (!store) { root.replaceChildren(V.banner('info', 'Đang tải đơn hàng…')); return; }
      U.destroyCharts();
      root.replaceChildren();
      const sync = SD.daily.syncNote();
      if (sync) root.append(sync);
      const all = SD.daily.reportLines(store.orders, store.edits).filter((l) => !SD.daily.dropped(l));
      if (!all.length) { root.append(V.banner('info', 'Chưa có đơn hàng nào.')); return; }
      const channels = SD.orders.analysis.group(all, (l) => l.ch).sort((a, b) => b.net - a.net).map((x) => x.key);
      flt.ch = flt.ch.filter((c) => channels.includes(c));
      const chip = (v, name) => V.chip(name, { on: v === 'all' ? !flt.ch.length : flt.ch.includes(v), onClick: () => { flt.ch = v === 'all' ? [] : SD.pickList(flt.ch, v, channels); draw(); } });
      root.append(V.filterCard(V.chipRow('Kênh', chip('all', 'Tất cả'), channels.map((c) => chip(c, c)))));
      const days = perDay(flt.ch.length ? all.filter((l) => flt.ch.includes(l.ch)) : all, SD.orders.analysis.orderKeys);
      V.trendReport(root, { days, metric: flt.metric, onMetric: (k) => { flt.metric = k; draw(); }, note: `Đã bỏ đơn hủy, gồm đơn tạm, ${SD.vat.word()}. Ô có dấu * là tháng chưa đủ ngày.`, gross: true,
        count: 'Số đơn', countShort: 'Số đơn', perCount: 'TB/đơn', csv: 'online-doanh-thu-theo-thang',
        guide: [SD.daily.vatNote(), 'Đã bỏ đơn hủy, gồm đơn tạm.', 'Ngày không có đơn tính là 0; ngày chưa nhập file cũng ra 0.'] });
    };
    draw();
    SD.daily.load().then(() => { if (root.isConnected) draw(); SD.daily.watch(root, () => { if (root.isConnected) draw(); }); });
    return root;
  };
})();
