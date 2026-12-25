/* Trộn file hàng hóa vào danh sách đang có. product.file giữ giá trị trong file ở lần nhập trước,
   nên ô người dùng sửa trên web không bị đè; file ghi khác thì liệt kê để người dùng chọn. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const M = SD.products;

  const LABELS = { name: 'Tên hàng hóa', barcode: 'Mã vạch', group: 'Nhóm', unit: 'Đơn vị', brand: 'Thương hiệu', cost: 'Giá mua', price: 'Giá bán', vat: 'Thuế %', type: 'Loại', show: 'Hiển thị', active: 'Đang kinh doanh', color: 'Màu', size: 'Size' };
  const empty = (x) => x === undefined || x === null || x === '' || x === 0;
  const uniq = (list) => [...new Set(list.filter(Boolean))];
  const skus = (p) => [p.sku, ...p.variants.map((v) => v.sku)].map((s) => s.toUpperCase());
  const visible = (p) => JSON.stringify(Object.assign({}, p, { file: undefined, updatedAt: undefined }));

  /* ghi incoming vào target; was: giá trị file lần trước. ask(ô, web, file) trả true nếu lấy theo file. Trả bản ghi nhớ mới */
  function fields(target, incoming, was, ask) {
    const seen = Object.assign({}, was);
    for (const [k, v] of Object.entries(incoming)) {
      seen[k] = v;
      const cur = target[k];
      if (cur === v) continue;
      const untouched = was && k in was ? cur === was[k] : empty(cur);
      if (untouched) target[k] = v;
      else if (!(was && k in was && v === was[k]) && ask(k, cur, v)) target[k] = v;
    }
    return seen;
  }

  /* trộn với danh sách đang có: ô trống trong file không xóa dữ liệu đã nhập, biến thể cũ được giữ.
     choices: mã các chỗ người dùng chọn lấy theo file; gone: dấu hàng đã xóa trên web (doc.gone), không dựng lại */
  function plan(items, incoming, now, choices = new Set(), gone = {}) {
    const removed = new Set(Object.values(gone).flatMap((g) => g.skus || []));
    let skippedGone = 0;
    const changes = {};
    const skipped = [];
    const rows = [];
    const conflicts = [];
    let added = 0, updated = 0, same = 0;
    const owner = new Map();
    for (const p of Object.values(items)) for (const s of skus(p)) owner.set(s, p.id);
    for (let g of incoming) {
      const id = [g.sku, ...g.variants.map((v) => v.sku)].map((s) => owner.get(s.toUpperCase())).find(Boolean);
      const old = id ? changes[id] || items[id] : null;
      /* hàng đã xóa trên web: bỏ cả nhóm nếu mã cha đã xóa hoặc không còn mã nào; mã mới cùng nhóm vẫn vào */
      if (!old) {
        const left = g.variants.filter((v) => !removed.has(v.sku.toUpperCase()));
        if (removed.has(g.sku.toUpperCase()) || (g.variants.length && !left.length)) { skippedGone++; continue; }
        if (left.length < g.variants.length) { skippedGone += g.variants.length - left.length; g = Object.assign({}, g, { variants: left }); }
      }
      /* file chỉ có một dòng biến thể của hàng đã có: cập nhật đúng biến thể đó */
      if (old && !g.variants.length && g.sku.toUpperCase() !== old.sku.toUpperCase()) {
        const { barcode, cost, price, ...set } = g.set;
        g = { sku: old.sku, name: old.name, set, variants: [{ sku: g.sku, barcode, cost, price }] };
      }
      const next = old ? JSON.parse(JSON.stringify(old)) : Object.assign(M.blank(), { sku: g.sku, name: g.name });
      const before = next.file || {};
      const asker = (code) => (k, web, file) => {
        const cid = `${next.sku}|${code}|${k}`;
        conflicts.push({ id: cid, who: code || next.sku, field: LABELS[k] || k, web, file });
        return choices.has(cid);
      };
      /* tên chỉ đổi khi file có đúng dòng mang mã đó; tên suy từ biến thể không đè tên đang có.
         Hàng có biến thể thì giá lấy từ biến thể, không so ở hàng cha */
      const top = Object.assign({}, g.set, old && g.named && g.sku.toUpperCase() === old.sku.toUpperCase() ? { name: g.name } : {});
      if (next.variants.length || g.variants.length) { delete top.price; delete top.cost; }
      if (!old) Object.assign(next, g.set);
      const seen = fields(next, top, old ? before : null, asker(''));
      if (!old && g.named) seen.name = g.name;
      const kept = Object.assign({}, before.variants);
      for (const v of g.variants) {
        const code = v.sku.toUpperCase();
        const other = owner.get(code);
        if (other && other !== next.id) { skipped.push(`Mã ${v.sku} đang thuộc hàng hóa khác.`); continue; }
        const at = next.variants.findIndex((x) => x.sku.toUpperCase() === code);
        const value = Object.fromEntries(Object.entries(v).filter(([k, x]) => k !== 'sku' && x !== undefined && x !== ''));
        if (at >= 0) {
          const target = Object.assign({}, next.variants[at]);
          kept[code] = fields(target, value, kept[code] || {}, asker(v.sku));
          next.variants[at] = target;
        } else if (code !== next.sku.toUpperCase() && !(code in kept)) { // đã bỏ trên web thì không thêm lại
          next.variants.push(Object.assign({ sku: v.sku, barcode: '', color: '', size: '', cost: next.cost, price: next.price }, value));
          kept[code] = value;
        }
      }
      next.colors = uniq(next.variants.map((v) => v.color));
      next.sizes = uniq(next.variants.map((v) => v.size));
      if (next.variants.length) { next.price = next.variants[0].price; next.cost = next.variants[0].cost; }
      const error = M.validate(next, null, (k) => owner.has(k) && owner.get(k) !== next.id);
      if (error) { skipped.push(`${g.sku}: ${error}`); continue; }
      if (Object.keys(kept).length) seen.variants = kept;
      next.file = seen;
      const shown = !old || visible(old) !== visible(next);
      if (!shown) same++; else if (old) updated++; else added++;
      if (!shown && JSON.stringify(old.file) === JSON.stringify(next.file)) continue;
      next.updatedAt = now;
      changes[next.id] = next; // cả khi chỉ đổi bản ghi nhớ, để lần sau không hỏi lại
      for (const s of skus(next)) owner.set(s, next.id);
      if (shown) rows.push({ product: next, isNew: !old });
    }
    return { changes, rows, added, updated, same, skipped, conflicts, gone: skippedGone };
  }

  M.skusOf = skus;
  M.importer.plan = plan;
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof window !== 'undefined' ? window : globalThis);
