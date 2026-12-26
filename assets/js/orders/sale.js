/* Kỳ sale và chương trình khuyến mãi: ô chọn cho từng đơn và khối báo cáo ở Tổng quan Online.
   Popup khai ở orders/sale-form.js, trang Khuyến mãi ở orders/promo-page.js. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const S = NS.sales;
  const NEW = '__new';
  const span = (s) => `${SD.u.dateS(s.from)}–${SD.u.dateS(s.to)}`;
  S.span = span;
  S.promoLabel = (p) => [p.name, p.value].filter(Boolean).join(' · ');

  /* [[mã, nhãn]] cho ô chọn kỳ của một đơn */
  S.options = (edits, date, current) => [['', 'Chưa chọn'], ...S.choices(S.list(edits), date, current).map((s) => [s.id, `${s.name} (${span(s)})`])];

  /* nút bật tắt từng chương trình của một kỳ. picked: Set mã chương trình */
  S.chips = (edits, sale, picked, onChange) => {
    const h = SD.u.h;
    const list = sale ? S.promos(edits, sale) : [];
    if (!list.length) return h('span', { class: 'mute' }, sale ? 'Kỳ này chưa khai chương trình' : 'Chọn kỳ sale trước');
    const box = h('div', { class: 'promochips' });
    const draw = () => box.replaceChildren(...list.map((p) => SD.vc.chip(S.promoLabel(p), {
      tag: 'span', on: picked.has(p.id), title: [NS.discount.KINDS[p.kind], p.note].filter(Boolean).join(' · '),
      onClick: () => { if (!picked.delete(p.id)) picked.add(p.id); if (onChange) onChange(); draw(); },
    })));
    draw();
    return box;
  };

  /* popup chọn kỳ sale và các chương trình của một đơn */
  S.pick = ({ row, edits, write }) => {
    const U = SD.u;
    const h = U.h;
    let id = S.of(edits(), row.key) ? S.idOf(edits(), row.key) : '';
    const picked = new Set(S.pickOf(edits(), row.key).p);
    const saleBox = h('div');
    const promoBox = h('div');
    const drawPromo = () => promoBox.replaceChildren(S.chips(edits(), id, picked));
    const drawSale = () => {
      saleBox.replaceChildren(SD.vc.select(S.options(edits(), row.d, id), id, (v) => { id = v; picked.clear(); drawPromo(); }));
      drawPromo();
    };
    const save = async () => {
      if (!confirm(`Lưu kỳ sale và chương trình khuyến mãi cho đơn ${row.id}?`)) return;
      const p = S.promos(edits(), id).filter((x) => picked.has(x.id)).map((x) => x.id);
      if (await write(S.assignChanges(row.key, id, p), `Đã lưu khuyến mãi của đơn ${row.id}`)) box.close();
    };
    drawSale();
    const add = () => S.editSale({ date: row.d, edits, write, onSaved: (v) => { id = v; picked.clear(); drawSale(); } });
    const box = U.modal(`Khuyến mãi của đơn ${row.id}`, h('div', null,
      U.formRow('Kỳ sale', saleBox),
      h('div', { class: 'frow' }, h('span', null, 'Chương trình'), promoBox),
      h('div', { class: 'mfoot' }, U.btn('check', 'Lưu', save, 'pri'), U.btn('plus', 'Thêm kỳ sale', add), U.btn('close', 'Đóng', () => box.close()))), { width: '520px' });
  };

  /* hai cột của bảng Đơn hàng. edits(): store.edits; write(changes, thông báo); canTag: được gắn */
  S.columns = ({ edits, write, canTag }) => {
    const h = SD.u.h;
    const sales = S.list(edits());
    const open = (r) => h('button', {
      class: 'otags', type: 'button', title: 'Chọn chương trình khuyến mãi',
      onclick: (e) => { e.stopPropagation(); S.pick({ row: r, edits, write }); },
    }, r.promos.length ? r.promos.join(', ') : h('span', { class: 'otag add' }, '+ Chọn'));
    return [{
      k: 'camp', label: 'Kỳ sale', filter: [...new Set(sales.map((s) => s.name))].map((v) => [v, v]), get: (r) => r.camp,
      fmt: (v, r) => (r && r.key && !v && canTag ? h('span', { class: 'mute' }, '+ Chọn') : v),
      edit: canTag ? {
        type: 'select', label: 'Kỳ sale', value: (r) => r.campId,
        options: (r) => [...S.options(edits(), r.d, r.campId), [NEW, '+ Thêm kỳ sale mới…']],
        save: (r, v) => {
          const put = (id) => {
            const now = S.pickOf(edits(), r.key);
            return write(S.assignChanges(r.key, id, id === now.id ? now.p : []), `Đã ${id ? 'chọn' : 'bỏ'} kỳ sale của đơn ${r.id}`);
          };
          if (v !== NEW) return put(v);
          S.editSale({ date: r.d, edits, write, onSaved: put });
          return Promise.resolve(true);
        },
      } : undefined,
    }, {
      k: 'promos', label: 'Chương trình KM', filter: 'text', get: (r) => r.promos.join(', '),
      fmt: (v, r) => (canTag && r && r.key ? open(r) : v),
    }];
  };

  /* khối báo cáo ở Tổng quan, chưa khai kỳ nào vẫn hiện để biết khai ở đâu. open(tiêu đề, khóa đơn) mở danh sách đơn */
  S.card = ({ lines, edits, last, open, csv }) => {
    const rows = S.report(lines, edits, last);
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const go = h('div', null, U.btn('calendar', rows.length ? 'Kỳ sale và chương trình' : 'Khai kỳ sale', () => { location.hash = 'd-promo'; }, rows.length ? '' : 'pri'));
    if (!rows.length) return V.card('Theo kỳ sale', 'Chưa khai kỳ sale nào. Khai ở trang Khuyến mãi, rồi chọn cho từng đơn ở trang Đơn hàng', go);
    const sold = rows.filter((r) => r.orders);
    const num = (k, label, fmt, more) => Object.assign({ k, label, num: true, get: (r) => r[k], fmt: (v) => (v === null || v === undefined || v === '' ? '–' : fmt(v)) }, more);
    const table = U.dataTable({
      rows: rows.slice().reverse(), csv, onRow: (r) => (r.keys.length ? open(`Đơn kỳ ${r.name}`, r.keys) : U.toast('Kỳ này chưa có đơn nào được chọn.')),
      cols: [
        { k: 'name', label: 'Kỳ sale', get: (r) => r.name, cls: 'wrap' },
        { k: 'from', label: 'Thời gian', get: (r) => r.from, fmt: (v, r) => (r && r.from ? span(r) : '') },
        num('orders', 'Số đơn', U.int), num('q', 'Sản phẩm', U.int), num('net', 'Doanh thu', U.vnd),
        num('aov', 'TB mỗi đơn', U.vnd, { sum: false }), num('perDay', 'Doanh thu mỗi ngày', U.vnd, { sum: false }),
        num('delta', 'Δ mỗi ngày so kỳ trước', (v) => U.delta(v), { sum: false }),
        num('off', 'Giảm giá', (v) => U.pct0(v), { sum: false }),
        num('loose', 'Đơn chưa chọn kỳ', U.int, { sum: false }),
      ],
    }).el;
    const chart = sold.length > 1 ? U.chart({
      type: 'bar',
      data: { labels: sold.map((r) => r.name), datasets: [{ label: 'Doanh thu', backgroundColor: '#7a6cff', data: sold.map((r) => Math.round(r.net)) }] },
      options: { plugins: { legend: { display: false }, tooltip: U.moneyTip }, scales: { y: { beginAtZero: true, ticks: { callback: U.shortAxis } } } },
    }) : null;
    return V.card('Theo kỳ sale', 'Tính trên đơn đã chọn kỳ, theo kênh và trạng thái đang lọc, không phụ thuộc ô Kỳ ở trên. Bấm một dòng để xem đơn. "Đơn chưa chọn kỳ" là đơn nằm trong những ngày của kỳ mà chưa được chọn', h('div', null, go, chart, table));
  };
})();
