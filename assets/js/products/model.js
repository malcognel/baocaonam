/* Hàng hóa: cấu trúc bản ghi, sinh biến thể màu/size, nhân bản, kiểm tra. Không phụ thuộc DOM. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  /* trạng thái kinh doanh: nhãn dùng cho cả danh sách lẫn popup */
  const STATES = [['on', 'Đang kinh doanh'], ['off', 'Ngừng kinh doanh'], ['new', 'Chưa có trong danh sách']];
  const stateOf = (r) => (r.unlisted ? 'new' : r.active ? 'on' : 'off');
  const stateName = (v) => STATES.find((x) => x[0] === v)[1];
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
    return Object.assign({}, p, { file: undefined, id: newId(), sku, barcode: '', variants, colors: [...p.colors], sizes: [...p.sizes] });
  }

  /* trả câu báo lỗi, hoặc null nếu lưu được. taken(MÃ) thay cho items khi kiểm hàng loạt (đỡ quét lại cả danh sách) */
  function validate(p, items, taken) {
    if (!p.name.trim()) return 'Chưa nhập tên hàng hóa.';
    if (!p.sku.trim()) return 'Chưa nhập mã SKU.';
    const others = taken ? null : allSkus(items, p.id);
    const used = new Set();
    const isUsed = (k) => used.has(k) || (taken ? taken(k) : others.has(k));
    for (const sku of [p.sku, ...p.variants.map((v) => v.sku)]) {
      const k = sku.trim().toUpperCase();
      if (!k) return 'Có biến thể chưa có mã SKU.';
      if (isUsed(k)) return `Mã SKU ${sku} bị trùng.`;
      used.add(k);
    }
    const nums = [p.cost, p.price, p.vat, ...p.variants.flatMap((v) => [v.cost, v.price])];
    return nums.every((n) => Number.isFinite(n) && n >= 0) ? null : 'Giá và thuế suất phải là số từ 0 trở lên.';
  }

  const parentOf = (sku) => (SD.parse && SD.parse.parentOf ? SD.parse.parentOf(sku) : String(sku).split('-')[0]);
  const addSale = (to, l) => {
    if (!(l.q < 0)) to.keys.add(l.key); // phiếu chuyển hoàn (số âm) không phải một đơn
    to.orders = to.keys.size;
    to.q += l.q; to.gross += l.gross; to.disc += l.disc + l.voucher; to.net += l.net;
  };
  const newSale = () => ({ keys: new Set(), orders: 0, q: 0, gross: 0, disc: 0, net: 0 });

  /* "Tên (Màu/Size)" → ['Tên', 'Màu', 'Size'] */
  function splitName(name) {
    const m = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(name);
    if (!m) return [name, '', ''];
    const [a, b] = m[2].split('/').map((x) => x.trim());
    if (b) return [m[1], a, b];
    return /^(x*s|m|x*l|small|medium|large|free ?size)$/i.test(a) ? [m[1], '', a] : [m[1], a, ''];
  }

  /* bản nháp hàng hóa từ các dòng đơn của một mã cha chưa khai báo */
  function draftOf(code, lines) {
    const p = Object.assign(blank(), { sku: code, name: splitName(lines[0].name)[0], price: lines[0].price });
    const bySku = new Map(lines.map((l) => [l.sku, l]));
    if (bySku.size > 1 || !bySku.has(code)) {
      p.variants = [...bySku.values()].map((l) => { const [, color, size] = splitName(l.name); return { sku: l.sku, barcode: '', color, size, cost: 0, price: l.listPrice || l.price }; });
      p.colors = [...new Set(p.variants.map((v) => v.color).filter(Boolean))];
      p.sizes = [...new Set(p.variants.map((v) => v.size).filter(Boolean))];
    }
    return p;
  }

  /* gộp dòng đơn vào hàng hóa theo mã SKU (mã biến thể, rồi mã cha).
     Trả { stats: Map(id → số bán), unlisted: [{ key, draft, sale }] } */
  function salesRows(items, lines) {
    const owner = new Map();
    for (const p of Object.values(items)) for (const s of [p.sku, ...p.variants.map((v) => v.sku)]) owner.set(s.trim().toUpperCase(), p.id);
    const stats = new Map();
    const rest = new Map();
    for (const l of lines) {
      const id = owner.get(l.sku.toUpperCase()) || owner.get(parentOf(l.sku).toUpperCase());
      if (id) {
        if (!stats.has(id)) stats.set(id, newSale());
        addSale(stats.get(id), l);
      } else {
        const code = parentOf(l.sku);
        if (!rest.has(code)) rest.set(code, { lines: [], sale: newSale() });
        rest.get(code).lines.push(l);
        addSale(rest.get(code).sale, l);
      }
    }
    return { stats, unlisted: [...rest].map(([code, r]) => ({ key: 'sold:' + code, draft: draftOf(code, r.lines), sale: r.sale })) };
  }

  SD.products = { TYPES, STATES, stateOf, stateName, splitName, blank, newId, attrOf, variantName, genVariants, duplicate, validate, salesRows };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.products;
})(typeof window !== 'undefined' ? window : globalThis);
