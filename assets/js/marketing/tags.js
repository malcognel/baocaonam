/* Sản phẩm gắn tay cho từng bài quảng cáo, kèm tỷ trọng (ad-tags.json trên Drive).
   Bản ghi: { id bài: { parts: [{ key, name, pct }], at } }. Gắn một lần, dùng cho mọi ngày bài chạy.
   Phần đầu không đụng DOM (chạy test được); phần sau là kho bản ghi. Popup ở ad-popup.js. */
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
  let undo = null; // { message, changes, sent }
  const store = () => SD.cloudStore.store('adtags');

  async function commit(changes, message, redraw, base) {
    const back = SD.cloudStore.inverse(doc || SD.cloudStore.empty(), changes);
    try {
      doc = await store().save(changes, { base: base || back });
      undo = message ? { message, changes: back, sent: changes } : null;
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
      return SD.vc.undoBanner([undo.message], () => { const u = undo; undo = null; commit(u.changes, '', redraw, u.sent); });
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

    fault: () => fault,
    /* parts đã kiểm bằng problem(); trống = bỏ gắn */
    save(adId, parts, name, redraw) {
      const record = parts.length ? { parts: parts.map((p) => ({ key: p.key, name: p.name, pct: Number(p.pct) })), at: new Date().toISOString() } : null;
      return commit({ [adId]: record }, 'Đã lưu sản phẩm cho bài ' + name, redraw);
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
