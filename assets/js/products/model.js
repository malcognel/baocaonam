/* Hàng hóa: cấu trúc bản ghi, sinh biến thể màu/size, nhân bản, kiểm tra. Không phụ thuộc DOM. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const TYPES = ['Hàng hóa', 'Combo', 'Dịch vụ'];

  const newId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const blank = () => ({ id: newId(), sku: '', name: '', group: '', unit: 'Cái', brand: '', barcode: '', cost: 0, price: 0, vat: 8, active: true, show: true, type: TYPES[0], colors: [], sizes: [], variants: [] });

  const plain = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').trim();
  /* màu: chữ cái đầu mỗi từ (một từ thì 2 chữ đầu); size: Small/Medium/Large thành S/M/L */
  const colorCode = (c) => { const w = plain(c).split(/\s+/); return w.length > 1 ? w.map((x) => x[0]).join('') : w[0].slice(0, 2); };
  const sizeCode = (s) => ({ SMALL: 'S', MEDIUM: 'M', LARGE: 'L' }[plain(s)] || plain(s).replace(/\s+/g, ''));

  const attrOf = (v) => [v.color, v.size].filter(Boolean).join('/');
  const variantName = (p, v) => (attrOf(v) ? `${p.name} (${attrOf(v)})` : p.name);

  const allSkus = (items, skipId) => new Set(Object.values(items).filter((p) => p.id !== skipId)
    .flatMap((p) => [p.sku, ...p.variants.map((v) => v.sku)]).map((s) => s.toUpperCase()));
  const freeSku = (base, used) => { let s = base, n = 2; while (used.has(s.toUpperCase())) s = `${base}-${n++}`; return s; };

  /* tổ hợp màu × size; giữ nguyên biến thể đã có, chỉ tạo thêm cái còn thiếu */
  function genVariants(p, colors, sizes) {
    if (!colors.length && !sizes.length) return [];
    const have = new Map(p.variants.map((v) => [v.color + '|' + v.size, v]));
    const used = new Set(p.variants.map((v) => v.sku.toUpperCase()));
    const out = [];
    for (const color of colors.length ? colors : ['']) {
      for (const size of sizes.length ? sizes : ['']) {
        let v = have.get(color + '|' + size);
        if (!v) {
          const sku = freeSku([p.sku, color && colorCode(color), size && sizeCode(size)].filter(Boolean).join('-'), used);
          used.add(sku.toUpperCase());
          v = { sku, barcode: '', color, size, cost: p.cost, price: p.price };
        }
        out.push(v);
      }
    }
    return out;
  }

  function duplicate(p, items) {
    const used = allSkus(items);
    const sku = freeSku(p.sku + '-COPY', used);
    const variants = p.variants.map((v) => {
      const tail = v.sku.startsWith(p.sku) ? v.sku.slice(p.sku.length) : '-' + v.sku;
      return Object.assign({}, v, { sku: freeSku(sku + tail, used), barcode: '' });
    });
    return Object.assign({}, p, { id: newId(), sku, barcode: '', variants, colors: [...p.colors], sizes: [...p.sizes] });
  }

  /* trả câu báo lỗi, hoặc null nếu lưu được */
  function validate(p, items) {
    if (!p.name.trim()) return 'Chưa nhập tên hàng hóa.';
    if (!p.sku.trim()) return 'Chưa nhập mã SKU.';
    const used = allSkus(items, p.id);
    for (const sku of [p.sku, ...p.variants.map((v) => v.sku)]) {
      const k = sku.trim().toUpperCase();
      if (!k) return 'Có biến thể chưa có mã SKU.';
      if (used.has(k)) return `Mã SKU ${sku} bị trùng.`;
      used.add(k);
    }
    const nums = [p.cost, p.price, p.vat, ...p.variants.flatMap((v) => [v.cost, v.price])];
    return nums.every((n) => Number.isFinite(n) && n >= 0) ? null : 'Giá và thuế suất phải là số từ 0 trở lên.';
  }

  SD.products = { TYPES, blank, newId, attrOf, variantName, genVariants, duplicate, validate };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.products;
})(typeof window !== 'undefined' ? window : globalThis);
