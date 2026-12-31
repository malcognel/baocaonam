/* Bản đồ nhiệt tháng × ngày (dùng chung trang Theo ngày của SUNDAY và Tổng quan chung).
   SD.vc.dayHeat({ rows: [{ d, r, g, partial }], day: ngày đang chọn, onDay, hint: ghi chú thêm, vat: r theo công tắc VAT chung, hộp rê chuột ghi cả hai (g: số còn lại nếu nguồn có) }). Số trong ô tính bằng triệu đồng.
   Chọn chip Tháng hoặc Năm để chỉ xem các tháng đó, có cột Tổng. SD.vc.dayHeatMonths có test. */
(function () {
  'use strict';
  const SD = window.SD;
  const { h } = SD.u;
  const U = SD.u;
  const V = SD.vc;

  const SHOWN = 12; // tháng gần nhất hiện sẵn, tháng cũ hơn bấm mới bung
  let open = false; // giữ lựa chọn khi trang vẽ lại
  const pick = { m: new Set(), y: new Set() }; // tháng '01'–'12', năm 'YYYY' đang chọn để so

  /* o.title, o.sub, o.paint(r), o.text(dòng), o.tip(dòng), o.total(các dòng của tháng) → { text, title }, o.legend: đổi cách tô và chữ cho số khác doanh thu */
  /** months 'YYYY-MM' mới trước; lọc theo tháng, năm và giữ thứ tự thời gian, để năm và các tháng liền kề đứng cạnh nhau */
  V.dayHeatMonths = (months, m, y) => months.filter((k) => (!m.size || m.has(k.slice(5))) && (!y.size || y.has(k.slice(0, 4))));

  V.dayHeat = (o) => {
    const months = [...new Set(o.rows.map((x) => x.d.slice(0, 7)))].sort().reverse();
    let rows, by, paint; // theo số đang chọn xem, tính lại mỗi lần đổi công tắc VAT
    const read = () => {
      rows = o.vat ? o.rows.map((x) => { const g = x.g === undefined ? SD.vat.other(x.r) : x.g; return Object.assign({}, x, SD.vat.on() ? { net: g, gross: x.r } : { net: x.r, gross: g }); }) : o.rows;
      by = new Map(rows.map((x) => [x.d, x]));
      paint = o.paint || V.heatBg(Math.max(1, ...rows.map((x) => x.r)));
    };
    const years = [...new Set(months.map((k) => k.slice(0, 4)))];
    const has = [...new Set(months.map((k) => k.slice(5)))].sort();
    const dates = o.rows.map((x) => x.d).sort();
    const first = dates[0] || '';
    const last = dates[dates.length - 1] || '';
    /* tổng cả tháng; * khi tháng chưa đủ ngày (tháng đầu, tháng cuối của dữ liệu) */
    const total = (m) => {
      const list = rows.filter((x) => x.d.startsWith(m));
      const end = m + '-' + String(new Date(+m.slice(0, 4), +m.slice(5), 0).getDate()).padStart(2, '0');
      const short = list.some((x) => x.partial) || (last.startsWith(m) && last < end) || (first.startsWith(m) && first > m + '-01');
      const sum = list.reduce((a, x) => a + x.r, 0);
      const t = o.total ? o.total(list) : { text: U.int(sum / 1e6), title: `${U.vnd(sum)} đ` };
      return h('td', { class: 'num', style: { fontWeight: '700' }, title: `${U.monthVN(m)}: ${t.title}${short ? ' (chưa đủ tháng)' : ''}` }, t.text + (short ? '*' : ''));
    };
    const cell = (m, day) => {
      const d = m + '-' + String(day).padStart(2, '0');
      const x = by.get(d);
      if (!x) return h('td', { class: 'num' });
      const both = o.vat ? `chưa VAT ${U.vnd(x.net)} đ · gồm VAT ${U.vnd(x.gross)} đ · chênh ${U.vnd(x.gross - x.net)} đ` : U.vnd(x.r) + ' đ';
      const tip = `${U.dateVN(d)}: ${o.tip ? o.tip(x) : both}${x.partial ? ' (chưa hết ngày)' : ''}`;
      return h('td', { class: 'num', style: { background: paint(x.r), cursor: 'pointer', fontWeight: d === o.day ? '800' : '' }, title: tip, onclick: () => o.onDay(d) }, (o.text ? o.text(x) : Math.round(x.r / 1e6)) + (x.partial ? '*' : ''));
    };
    const nums = Array.from({ length: 31 }, (_, i) => i + 1);
    const older = months.slice(SHOWN);
    let all = open || older.includes(String(o.day || '').slice(0, 7)); // đang xem ngày cũ thì bung sẵn
    const picker = h('div', { class: 'heatpick' });
    const head = h('thead', null);
    const body = h('tbody', null);
    const more = older.length ? h('button', { class: 'btn', type: 'button', style: { marginTop: '10px' }, onclick: () => { all = open = !all; paintRows(); } }) : null;

    const paintRows = () => {
      read();
      /* bỏ lựa chọn không có trong dữ liệu của trang này, để không lọc bởi một chip không nhìn thấy */
      const m = new Set([...pick.m].filter((v) => has.includes(v)));
      const y = new Set([...pick.y].filter((v) => years.includes(v)));
      const on = m.size + y.size > 0;
      const chip = (set, key, text) => V.chip(text, { tag: 'button', on: set.has(key), onClick: () => { if (!pick[set === m ? 'm' : 'y'].delete(key)) pick[set === m ? 'm' : 'y'].add(key); paintRows(); } });
      picker.replaceChildren(
        h('div', { class: 'sfrow' }, V.lbl('Tháng'), has.map((v) => chip(m, v, 'T' + +v))),
        h('div', { class: 'sfrow' }, V.lbl('Năm'), years.map((v) => chip(y, v, v)), on ? V.clearBtn(() => { pick.m.clear(); pick.y.clear(); paintRows(); }) : null));
      const list = on ? V.dayHeatMonths(months, m, y) : all ? months : months.slice(0, SHOWN);
      head.replaceChildren(h('tr', null, h('th', null, 'Tháng'), on ? h('th', { class: 'num' }, 'Tổng') : null, nums.map((n) => h('th', { class: 'num' }, n))));
      body.replaceChildren(...(list.length ? list.map((k) => h('tr', null, h('td', null, U.monthVN(k)), on ? total(k) : null, nums.map((n) => cell(k, n))))
        : [h('tr', null, h('td', { colspan: 33 }, 'Không có tháng nào khớp lựa chọn'))]));
      if (more) { more.style.display = on ? 'none' : ''; more.textContent = all ? 'Thu gọn, chỉ 12 tháng gần nhất' : `Xem thêm ${older.length} tháng cũ`; more.setAttribute('aria-expanded', String(all)); }
    };
    paintRows();
    const sub = o.sub || 'Triệu đồng. Màu đậm là ngày bán nhiều. * là ngày hoặc tháng chưa đủ. Chọn Tháng, Năm để so. Bấm ô để xem ngày đó';
    return V.card(o.title || 'Bản đồ nhiệt theo ngày', sub + (o.hint || ''), [o.legend || null, picker, h('div', { class: 'tw heat', style: { maxHeight: 'none', marginTop: '10px' } }, h('table', { class: 't' }, head, body)), more]);
  };
})();
