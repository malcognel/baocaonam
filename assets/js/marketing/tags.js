/* Sản phẩm gắn tay cho từng bài quảng cáo, kèm tỷ trọng (ad-tags.json trên Drive).
   Bản ghi: { id bài: { parts: [{ key, name, pct }], at } }. Gắn một lần, dùng cho mọi ngày bài chạy.
   Phần đầu không đụng DOM (chạy test được); phần sau là kho bản ghi và popup. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const M = SD.marketing || (SD.marketing = {});

  /* parts đang nhập → câu báo lỗi, hoặc '' nếu lưu được. parts trống = bỏ gắn, lưu được */
  function problem(parts) {
    if (!parts.length) return '';
    if (parts.some((p) => !p.key)) return 'Có dòng chưa chọn sản phẩm trong danh sách';
    if (new Set(parts.map((p) => p.key)).size < parts.length) return 'Một sản phẩm đang được chọn hai lần';
    if (parts.some((p) => !(Number(p.pct) > 0))) return 'Mỗi sản phẩm cần tỷ trọng lớn hơn 0';
    const total = parts.reduce((a, p) => a + Number(p.pct), 0);
    return Math.abs(total - 100) > 0.001 ? `Tổng tỷ trọng đang là ${Math.round(total * 100) / 100}%, phải đúng 100%` : '';
  }

  /* chia phần còn lại cho các dòng chưa điền; số nguyên, phần lẻ dồn cho các dòng đầu */
  function spread(parts) {
    const empty = parts.filter((p) => !(Number(p.pct) > 0));
    const left = 100 - parts.reduce((a, p) => a + (Number(p.pct) > 0 ? Number(p.pct) : 0), 0);
    if (!empty.length || left <= 0) return parts;
    const base = Math.floor(left / empty.length);
    let extra = left - base * empty.length;
    return parts.map((p) => {
      if (Number(p.pct) > 0) return p;
      const add = Math.min(1, extra);
      extra -= add;
      return Object.assign({}, p, { pct: Math.round((base + add) * 100) / 100 });
    });
  }

  M.tags = { problem, spread };
  if (typeof module !== 'undefined' && module.exports) module.exports = M.tags;
  if (!root.document) return;

  let doc = null;
  let goods = null; // danh mục hàng, để chọn được cả món chưa bán lần nào
  let fault = null;
  let undo = null; // { message, changes }
  const store = () => SD.cloudStore.store('adtags');

  async function commit(changes, message, redraw) {
    const back = SD.cloudStore.inverse(doc || SD.cloudStore.empty(), changes);
    try {
      doc = await store().save(changes);
      undo = message ? { message, changes: back } : null;
    } catch (e) { SD.u.toast('Chưa lưu được: ' + e.message, 7000); }
    redraw();
  }

  Object.assign(M.tags, {
    items: () => (doc ? doc.items : {}),
    mayEdit: () => { const p = SD.state.perms; return !!(p.manageData || (p.pages && p.pages.includes('d-marketing'))); },
    cached: async () => {
      if (!doc) doc = await store().cached();
      if (!goods) goods = await SD.cloudStore.store('products').cached();
    },
    async pull() {
      try { doc = await store().pull(); fault = null; } catch (e) { fault = e.message; }
      try { goods = await SD.cloudStore.store('products').pull(); } catch (e) { /* không có danh mục thì chọn trong hàng đã bán */ }
    },
    watch: (host, redraw) => SD.live.watch('adtags', host, async () => { doc = await store().pull(); redraw(); }),
    undoBanner(redraw) {
      if (!undo) return null;
      return SD.vc.undoBanner([undo.message], () => { const u = undo; undo = null; commit(u.changes, '', redraw); });
    },
    /* danh sách chọn: hàng đã bán online (bán nhiều đứng trước), rồi hàng trong danh mục chưa có đơn online */
    options(names) {
      const out = names.keys.map((key) => ({ key, name: names.label[key] }));
      const seen = new Set(out.map((o) => SD.combo.norm(o.name)));
      for (const g of Object.values((goods && goods.items) || {})) {
        const name = M.day.productName(g.name), n = SD.combo.norm(name);
        if (name && !seen.has(n)) { seen.add(n); out.push({ key: M.day.norm(name), name, sub: 'chưa có đơn online' }); }
      }
      return out;
    },

    /* popup gắn sản phẩm. ad: một dòng bảng Theo bài (có parts đang dùng); period: chữ chỉ khoảng ngày */
    edit({ ad, options, period, redraw }) {
      const U = SD.u;
      const h = U.h;
      const manual = !!M.tags.items()[ad.id];
      const byName = new Map(options.map((o) => [SD.combo.norm(o.name), o]));
      let parts = ad.parts.map((p) => ({ key: p.key, name: p.name, pct: Math.round(p.share * 10000) / 100, sold: p.sold }));
      const modal = U.editModal('Sản phẩm trong bài');
      const list = h('div');
      const total = h('div', { class: 'mute', role: 'status' });
      const tally = () => { total.textContent = parts.length ? 'Tổng: ' + Math.round(parts.reduce((a, p) => a + (Number(p.pct) || 0), 0) * 100) / 100 + '%' : 'Chưa gắn sản phẩm nào.'; };
      const touch = () => { modal.touch(); tally(); };
      const draw = () => {
        list.replaceChildren(...parts.map((p, i) => {
          const pick = (name) => { const o = byName.get(SD.combo.norm(name)); p.name = name; p.key = o ? o.key : ''; if (o) p.name = o.name; p.sold = undefined; touch(); };
          return h('div', { class: 'adprod' },
            U.combo({ value: p.name, options: options.map((o) => ({ value: o.name, sub: o.sub })), free: false, label: 'Sản phẩm ' + (i + 1), placeholder: 'Gõ để tìm sản phẩm', onPick: (o) => pick(o.value), onChange: pick }),
            h('input', { class: 'inp', type: 'number', min: '0', max: '100', inputmode: 'decimal', value: p.pct, 'aria-label': 'Tỷ trọng % của sản phẩm ' + (i + 1), placeholder: '%', oninput: (e) => { p.pct = e.target.value; touch(); } }),
            U.btn('close', 'Bỏ', () => { parts.splice(i, 1); touch(); draw(); }),
            p.sold === undefined ? null : h('small', { class: 'mute' }, p.sold ? `Đã bán ${U.int(p.sold)} trong ${period}` : `Chưa bán được trong ${period}`));
        }));
        tally();
      };

      const save = () => {
        const wrong = problem(parts);
        if (wrong) return U.toast(wrong);
        if (!confirm(parts.length ? 'Lưu sản phẩm cho bài này?' : 'Bỏ sản phẩm đã gắn, để web tự nhận theo tên bài?')) return undefined;
        modal.close();
        const record = parts.length ? { parts: parts.map((p) => ({ key: p.key, name: p.name, pct: Number(p.pct) })), at: new Date().toISOString() } : null;
        return commit({ [ad.id]: record }, 'Đã lưu sản phẩm cho bài ' + ad.name, redraw);
      };

      draw();
      modal.open(h('div', null,
        h('p', null, h('b', null, ad.name)),
        fault ? SD.vc.banner('err', 'Chưa lấy được sản phẩm đã gắn: ' + fault) : null,
        h('p', { class: 'mute' }, manual ? 'Đang dùng sản phẩm gắn tay.' : ad.parts.length ? 'Web tự nhận theo tên bài. Sửa và lưu thì dùng bản gắn tay.' : 'Tên bài không ghi sản phẩm.', ' Tiền chi và tin nhắn được chia theo tỷ trọng; doanh thu vẫn là đơn thật của từng sản phẩm.'),
        list,
        h('div', { class: 'adprod-bar' },
          U.btn('plus', 'Thêm sản phẩm', () => { parts.push({ key: '', name: '', pct: '' }); touch(); draw(); }),
          U.btn('copy', 'Chia đều phần còn lại', () => { parts = spread(parts); touch(); draw(); }), total),
        U.saveFoot({ single: true, save, leave: modal.leave })));
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
