/* Popup một bài quảng cáo (bấm tên bài ở bảng Theo bài): chỉ số của bài, đề xuất,
   và các sản phẩm trong bài kèm tỷ trọng, số của từng sản phẩm. Sửa được nếu có quyền; lưu qua M.tags.save. */
(function () {
  'use strict';
  const SD = window.SD;
  const M = SD.marketing;

  /* ad: một dòng bảng Theo bài; advice: nhận xét hoặc null; stats(key): số của sản phẩm trong kỳ; when: chữ chỉ khoảng ngày */
  M.adPopup = ({ ad, advice, options, stats, when, redraw }) => {
    const U = SD.u;
    const h = U.h;
    const may = M.tags.mayEdit();
    const byName = new Map(options.map((o) => [SD.combo.norm(o.name), o]));
    let parts = ad.parts.map((p) => ({ key: p.key, name: p.name, pct: Math.round(p.share * 10000) / 100 }));
    let changed = false;
    const modal = U.editModal('Chi tiết bài quảng cáo');
    const opt = (v, fmt) => (v === null || v === undefined ? '–' : fmt(v));
    const money = (v) => U.vnd(v) + ' đ';
    const part = (v) => (Number.isInteger(v) ? U.int(v) : U.dec1(v)); // phần chia theo tỷ trọng có thể lẻ

    const figures = [
      ['Trạng thái', M.RUN[ad.run]],
      ['Chi Meta', money(ad.spend)], ['Hiển thị', U.int(ad.impr)], ['CTR', opt(ad.ctr, (v) => U.pct0(v, 2))],
      ['Tin nhắn', U.int(ad.msgs)], ['Chi mỗi tin', opt(ad.cpmsg, money)],
      ['Bấm link', U.int(ad.clicks)], ['Chi mỗi bấm', opt(ad.cpc, money)],
      ['Giá so 7 ngày trước', opt(ad.change, (v) => U.delta(v, { invert: true }))],
      ['SP đã bán', opt(ad.qty, U.int)],
      ad.born ? [ad.made ? 'Ngày tạo bài' : 'Bắt đầu chạy', U.dateVN(ad.born)] : null,
      ad.color ? ['Bán cùng màu ' + ad.color, opt(ad.colorSold, U.int)] : null,
    ].filter(Boolean);

    /* hai dòng số dưới mỗi sản phẩm: phần của bài chia cho nó, và nó bán được gì trong kỳ (mọi nguồn) */
    const fill = (box, p) => {
      if (!p.key) return box.replaceChildren();
      const share = (Number(p.pct) || 0) / 100;
      const s = stats(p.key) || { qty: 0, orders: 0, sale: 0 };
      return box.replaceChildren(
        h('div', null, `Phần của bài: chi ${money(ad.spend * share)} · ${part(ad.msgs * share)} tin nhắn · ${part(ad.clicks * share)} bấm link`),
        h('div', null, s.qty ? `Sản phẩm ${when}: bán ${U.int(s.qty)} · ${U.int(s.orders)} đơn · doanh thu ${money(s.sale)} (mọi nguồn)` : `Sản phẩm ${when}: chưa bán được`));
    };

    const list = h('div');
    const total = h('div', { class: 'mute', role: 'status' });
    const tally = () => { total.textContent = parts.length ? 'Tổng tỷ trọng: ' + Math.round(parts.reduce((a, p) => a + (Number(p.pct) || 0), 0) * 100) / 100 + '%' : 'Chưa gắn sản phẩm nào.'; };
    const touch = () => { changed = true; modal.touch(); tally(); };
    const draw = () => {
      list.replaceChildren(...parts.map((p, i) => {
        const info = h('small', { class: 'mute' });
        fill(info, p);
        if (!may) return h('div', { class: 'adprod' }, h('b', null, p.name), h('span', null, p.pct + '%'), h('span'), info);
        const pick = (name) => { const o = byName.get(SD.combo.norm(name)); p.name = o ? o.name : name; p.key = o ? o.key : ''; fill(info, p); touch(); };
        return h('div', { class: 'adprod' },
          U.combo({ value: p.name, options: options.map((o) => ({ value: o.name, sub: o.sub })), free: false, label: 'Sản phẩm ' + (i + 1), placeholder: 'Gõ để tìm sản phẩm', onPick: (o) => pick(o.value), onChange: pick }),
          h('input', { class: 'inp', type: 'number', min: '0', max: '100', inputmode: 'decimal', value: p.pct, 'aria-label': 'Tỷ trọng % của sản phẩm ' + (i + 1), placeholder: '%', oninput: (e) => { p.pct = e.target.value; fill(info, p); touch(); } }),
          U.btn('close', 'Bỏ', () => { parts.splice(i, 1); touch(); draw(); }),
          info);
      }));
      tally();
    };

    const save = () => {
      /* chỉ xem thì không biến bản tự nhận theo tên thành bản gắn tay; riêng bài mới thì Lưu là xác nhận đã xem */
      if (!changed && !(ad.isNew && !ad.manual && parts.length)) return modal.close();
      const wrong = M.tags.problem(parts);
      if (wrong) return U.toast(wrong);
      if (!confirm(parts.length ? 'Lưu sản phẩm cho bài này?' : 'Bỏ sản phẩm đã gắn, để web tự nhận theo tên bài?')) return undefined;
      modal.close();
      return M.tags.save(ad.id, parts, ad.name, redraw);
    };

    draw();
    const fault = M.tags.fault();
    modal.open(h('div', null,
      h('p', null, h('b', null, ad.name)),
      h('div', { class: 'mute' }, `${ad.campaign} · số ${when}`),
      M.adCard(ad.view, true),
      h('div', { class: 'adstats' }, figures.map(([label, value]) => h('div', null, h('span', null, label), h('b', null, value)))),
      advice ? h('div', { class: 'adnote ' + advice.level }, h('b', null, advice.title), advice.why ? h('div', null, advice.why) : null, advice.todo ? h('div', null, 'Nên làm: ' + advice.todo) : null) : null,
      h('h3', null, 'Sản phẩm trong bài'),
      fault ? SD.vc.banner('err', 'Chưa lấy được sản phẩm đã gắn: ' + fault) : null,
      h('p', { class: 'mute' }, M.tags.items()[ad.id] ? 'Đang dùng sản phẩm gắn tay.' : ad.parts.length ? 'Web tự nhận theo tên bài.' + (may ? ' Sửa và lưu thì dùng bản gắn tay.' : '') : 'Tên bài không ghi sản phẩm.', ' Không biết đơn nào đến từ bài này: doanh thu là của sản phẩm, tính mọi nguồn.'),
      list,
      may ? h('div', { class: 'adprod-bar' },
        U.btn('plus', 'Thêm sản phẩm', () => { parts.push({ key: '', name: '', pct: '' }); touch(); draw(); }),
        U.btn('copy', 'Chia đều phần còn lại', () => { parts = M.tags.spread(parts); touch(); draw(); }), total) : total,
      U.saveFoot({ readOnly: !may, single: true, save, leave: modal.leave })));
  };
})();
