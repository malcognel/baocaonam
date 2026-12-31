/* Bản đồ nhiệt theo tháng × năm: dùng ở trang Xu hướng & mùa vụ (common/trends.js) và Tổng quan chung theo kỳ.
   V.monthHeat(ser, { metric, H, label, guide, vat }): ser = [{ m, r, gross, q, days, perDay, partial, src }] xếp theo tháng (r chưa VAT; vat: hiện công tắc VAT),
   H = V.trendHover(ser, …) cho hộp rê chuột, guide = lưu ý riêng của nguồn */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;
  const { MON, mval } = V;
  const pad = (n) => String(n).padStart(2, '0');
  /* tháng gộp từ các nguồn khác nhau (src) thì không so được với nhau */
  const same = (a, b) => (a.src || '') === (b.src || '');

  V.monthHeat = (ser, o) => {
    const box = h('div');
    const draw = () => box.replaceChildren(monthCard(ser, o, draw));
    draw();
    return box;
  };

  function monthCard(raw, { metric = 'r', H, label = 'Doanh thu', guide, vat }, redraw) {
    /* gồm VAT thì đổi cả doanh thu và bình quân ngày theo cùng tỷ lệ; hộp rê chuột vẫn đọc số gốc */
    const withVat = vat && metric !== 'q' && V.vat.on();
    const src = new Map(raw.map((s) => [s.m, s]));
    const ser = withVat ? raw.map((s) => { const r = V.vat.of(s.r, s.gross); return Object.assign({}, s, { r, perDay: s.r ? (s.perDay * r) / s.r : s.perDay }); }) : raw;
    const byYM = Object.fromEntries(ser.map((s) => [s.m, s]));
    const years = [...new Set(ser.map((s) => s.m.slice(0, 4)))];
    const at = (y, mi) => byYM[y + '-' + pad(mi + 1)];
    const money = metric !== 'q';

    /* bản đồ nhiệt */
    let mx = 0;
    ser.forEach((s) => { if (!s.partial) mx = Math.max(mx, mval(s, metric)); });
    const heatBg = V.heatBg(mx);
    const head = V.heatHead(metric);
    const bold = { fontWeight: 700 };
    const body = years.map((y, yi) => {
      let tot = 0, days = 0, qq = 0;
      const tds = MON.map((_, mi) => {
        const s = at(y, mi);
        if (!s) return h('td', { class: 'h mute' }, '–');
        const v = mval(s, metric);
        tot += s.r; days += s.days; qq += s.q;
        return H.cell(h('td', { class: 'h', style: { background: heatBg(v) } }, money ? U.short(v) : U.int(v), s.partial ? '*' : ''), src.get(s.m));
      });
      const prev = years[yi - 1];
      let yoy = null;
      if (prev) {
        // so cùng các tháng đã có dữ liệu; tháng đang dở thì quy tháng năm trước về cùng số ngày
        let a = 0, b = 0;
        MON.forEach((_, mi) => {
          const s = at(y, mi), p = at(prev, mi);
          if (!s || (p && !same(s, p))) return;
          a += s.r;
          if (p) b += s.partial ? p.perDay * s.days : p.r;
        });
        yoy = b ? C.pct(a, b) : null;
      }
      const totShow = metric === 'r' ? tot : metric === 'q' ? qq : days ? tot / days : 0;
      return h('tr', null, h('td', { class: 'h', style: { textAlign: 'left', fontWeight: 700 } }, y), tds, h('td', { class: 'h', style: bold }, money ? U.short(totShow) : U.int(totShow)), h('td', { class: 'h' }, yoy === null ? '' : U.delta(yoy)));
    });
    const agg = V.heatAgg(metric);
    const fm = (v) => (money ? U.short(v) : U.int(v));
    const foot = h('tfoot', null, h('tr', null, h('td', { class: 'h', style: { textAlign: 'left', fontWeight: 700 } }, 'Tổng cộng'),
      MON.map((_, mi) => { const l = years.map((y) => at(y, mi)).filter(Boolean); return h('td', { class: 'h', style: bold }, l.length ? fm(agg(l)) : '–'); }),
      h('td', { class: 'h', style: bold }, fm(agg(ser))), h('td', { class: 'h' })));
    return V.card('Bản đồ nhiệt theo tháng × năm', `${label}${vat && money ? (withVat ? ' gồm VAT' : ' chưa VAT') : ''} — màu đậm = cao. Cột cuối so cùng số tháng đã có dữ liệu.`, [vat && money ? V.vat.chips(redraw) : null,
      h('div', { class: 'tw heat', style: { maxHeight: 'none', marginTop: '10px' } }, h('table', { class: 't' }, h('thead', null, head), h('tbody', null, body), foot))],
      V.trendGuide(['Màu càng đậm thì số càng cao.', 'Ô có dấu * là tháng chưa đủ ngày: tổng thấp hơn thực tế cả tháng.', 'Rê chuột hoặc chạm vào ô để xem so tháng trước, cùng kỳ, lũy kế.'].concat(guide || [])));
  };
})();
