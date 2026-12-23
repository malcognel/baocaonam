/* Nhập khẩu hàng hóa từ Excel: nhận cột, gộp mã biến thể vào mã cha, trộn với danh sách đang có.
   Không đụng giao diện; test ở tests/products-import.test.mjs. Không bao giờ xóa hàng hóa đã có. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const M = SD.products;

  /* [khóa, nhãn, tên cột thường gặp (đã bỏ dấu)] — thứ tự trong danh sách là thứ tự ưu tiên */
  const FIELDS = [
    ['sku', 'Mã SKU', ['ma sku', 'ma hang', 'ma hang hoa', 'sku', 'ma san pham']],
    ['name', 'Tên hàng hóa', ['ten hang hoa', 'ten hang', 'ten san pham', 'ten']],
    ['parent', 'Mã hàng cha', ['ma sku cha', 'ma sku mau ma', 'ma hang hoa cha', 'ma hang cha', 'ma mau ma', 'ma cha']],
    ['parentName', 'Tên hàng cha', ['ten mau ma', 'ten hang cha', 'ten hang hoa cha']],
    ['color', 'Màu sắc', ['mau sac', 'mau']],
    ['size', 'Size', ['size', 'kich co', 'kich thuoc']],
    ['barcode', 'Mã vạch', ['ma vach', 'barcode']],
    ['group', 'Nhóm hàng hóa', ['nhom hang hoa', 'ten nhom hang hoa', 'nhom hang', 'nhom']],
    ['unit', 'Đơn vị tính', ['don vi tinh', 'dvt', 'don vi']],
    ['brand', 'Thương hiệu', ['thuong hieu', 'ten thuong hieu']],
    ['cost', 'Giá mua', ['gia mua', 'gia mua tb', 'gia nhap', 'gia von']],
    ['price', 'Giá bán', ['gia ban', 'gia ban tb', 'gia ban sau thue', 'don gia ban']],
    ['vat', 'Thuế suất GTGT', ['thue suat gtgt', 'thue suat', 'vat']],
    ['type', 'Loại hàng hóa', ['loai hang hoa', 'loai hang', 'tinh chat']],
    ['show', 'Hiển thị trên MH bán hàng', ['hien thi tren man hinh ban hang', 'hien thi tren mh ban hang']],
    ['active', 'Trạng thái kinh doanh', ['trang thai kinh doanh', 'trang thai', 'ngung kinh doanh']],
  ];

  const clean = (v) => (v === null || v === undefined ? '' : String(v).trim());
  const key = (v) => clean(v).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const num = (v) => {
    if (typeof v === 'number') return v;
    const s = clean(v).replace(/[.\s%đ]/g, '').replace(',', '.');
    return s === '' || !Number.isFinite(Number(s)) ? null : Number(s);
  };

  const SKU_OR_NAME = FIELDS.slice(0, 2).flatMap((f) => f[2]);
  /* tên cột của dòng tiêu đề; tiêu đề hai tầng thì ô trống lấy chữ ở hai dòng trên */
  function headers(rows, header) {
    const own = rows[header] || [];
    if (!own.some((v) => SKU_OR_NAME.includes(key(v)))) return Array.from(own);
    const above = [rows[header - 1], rows[header - 2]].filter(Boolean);
    const width = Math.max(own.length, ...above.map((r) => r.length));
    return Array.from({ length: width }, (_, c) => [own, ...above].map((r) => r[c]).find((v) => clean(v)) || '');
  }

  /* dòng tiêu đề: trong 15 dòng đầu, dòng khớp nhiều tên cột nhất. map: { khóa: số cột } */
  function guess(rows) {
    let best = { header: 0, map: {} };
    rows.slice(0, 15).forEach((row, i) => {
      const names = headers(rows, i).map(key);
      const map = {};
      const used = new Set();
      for (const [k, , aliases] of FIELDS) {
        const at = aliases.map((a) => names.findIndex((n, c) => n === a && !used.has(c))).find((c) => c >= 0);
        if (at !== undefined) { map[k] = at; used.add(at); }
      }
      if (Object.keys(map).length > Object.keys(best.map).length) best = { header: i, map };
    });
    return best;
  }

  /* mỗi dòng file thành một mục; bỏ dòng thiếu mã hoặc tên, mã lặp */
  function readRows(rows, header, map) {
    const out = [];
    const skipped = [];
    const seen = new Set();
    /* cột "Ngừng kinh doanh" ghi ngược: "Có" là ngừng bán, để trống là đang bán */
    const stopColumn = map.active !== undefined && /^ngung/.test(key(headers(rows, header)[map.active]));
    rows.slice(header + 1).forEach((row, i) => {
      const get = (k) => (map[k] === undefined || map[k] === null ? '' : row[map[k]]);
      const sku = clean(get('sku'));
      const name = clean(get('name'));
      const line = header + i + 2;
      if (!sku && !name) return;
      if (!sku || !name) { skipped.push(`Dòng ${line}: thiếu ${sku ? 'tên hàng hóa' : 'mã SKU'}.`); return; }
      if (seen.has(sku.toUpperCase())) { skipped.push(`Dòng ${line}: mã ${sku} lặp trong file.`); return; }
      seen.add(sku.toUpperCase());
      const r = { sku, name, parent: clean(get('parent')), parentName: clean(get('parentName')), color: clean(get('color')), size: clean(get('size')), set: {} };
      for (const k of ['barcode', 'group', 'unit', 'brand']) if (clean(get(k))) r.set[k] = clean(get(k));
      for (const k of ['cost', 'price', 'vat']) { const n = num(get(k)); if (n !== null && n >= 0) r.set[k] = n; }
      const type = M.TYPES.find((t) => key(t) === key(get('type')));
      if (type) r.set.type = type;
      if (clean(get('show'))) r.set.show = !/^(khong|0|false|an)/.test(key(get('show')));
      if (stopColumn) r.set.active = !/^(co|x|1|true|ngung)/.test(key(get('active')));
      else if (clean(get('active'))) r.set.active = !/ngung|khong|false|^0/.test(key(get('active')));
      out.push(r);
    });
    return { list: out, skipped };
  }

  const words = (s) => s.split(/\s+/).filter(Boolean);
  /* phần đầu giống nhau (theo từ) của các tên */
  function commonName(names) {
    const lists = names.map(words);
    let n = 0;
    while (lists.every((l) => n < l.length && l[n].toLowerCase() === lists[0][n].toLowerCase())) n++;
    return lists[0].slice(0, n).join(' ').replace(/[\s\-–—,(/]+$/, '');
  }

  /* gom dòng thành hàng hóa. File có mã cha thì chỉ theo cột đó; không thì theo mã trước dấu "-" và 2 từ đầu của tên */
  function group(list, merge) {
    const groups = new Map();
    const hasParent = list.some((r) => r.parent);
    for (const r of list) {
      let id = 'one:' + r.sku;
      if (merge) {
        if (r.parent) id = 'p:' + r.parent.toUpperCase();
        else if (!hasParent) id = `a:${r.sku.split('-')[0].toUpperCase()}|${words(M.splitName(r.name)[0]).slice(0, 2).join(' ').toLowerCase()}`;
      }
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(r);
    }
    /* dòng mang đúng mã cha được gom chung với các biến thể của nó */
    for (const [id, rows] of groups) {
      if (!id.startsWith('p:')) continue;
      const own = [...groups].find(([other, x]) => other !== id && x.length === 1 && 'p:' + x[0].sku.toUpperCase() === id);
      if (own) { rows.unshift(own[1][0]); groups.delete(own[0]); }
    }
    const used = new Set();
    return [...groups].map(([id, rows]) => {
      const code = id.startsWith('p:') ? rows.find((r) => r.parent).parent : rows.length > 1 ? rows[0].sku.split('-')[0] : rows[0].sku;
      const head = rows.find((r) => r.sku.toUpperCase() === code.toUpperCase());
      const kids = rows.filter((r) => r !== head);
      let sku = code;
      for (let n = 2; used.has(sku.toUpperCase()); n++) sku = `${code}-${n}`;
      used.add(sku.toUpperCase());
      const set = Object.assign({}, (kids[0] || head).set, head && head.set);
      if (!kids.length) return { sku, name: head.name, named: true, set, variants: [] };
      const given = head ? head.name : (kids.find((r) => r.parentName) || {}).parentName;
      const name = given || commonName(kids.map((r) => M.splitName(r.name)[0])) || M.splitName(kids[0].name)[0];
      const variants = kids.map((r) => {
        const [base, color, size] = M.splitName(r.name);
        const rest = base.toLowerCase().startsWith(name.toLowerCase()) ? base.slice(name.length).replace(/^[\s\-–—,:/]+/, '') : '';
        return { sku: r.sku, barcode: r.set.barcode || '', color: r.color || color || (size ? '' : rest), size: r.size || size, cost: r.set.cost, price: r.set.price };
      });
      delete set.barcode;
      /* một mẫu mã chỉ "ngừng kinh doanh" hay "ẩn" khi mọi biến thể đều vậy */
      for (const k of ['active', 'show']) {
        const flags = rows.map((r) => r.set[k]).filter((v) => v !== undefined);
        if (flags.length) set[k] = head && head.set[k] !== undefined ? head.set[k] : flags.some(Boolean);
      }
      return { sku, name, named: !!given, set, variants };
    });
  }

  const uniq = (list) => [...new Set(list.filter(Boolean))];
  const skus = (p) => [p.sku, ...p.variants.map((v) => v.sku)].map((s) => s.toUpperCase());

  /* trộn với danh sách đang có: ô trống trong file không xóa dữ liệu đã nhập, biến thể cũ được giữ */
  function plan(items, incoming, now) {
    const changes = {};
    const skipped = [];
    const rows = [];
    let added = 0, updated = 0, same = 0;
    const owner = new Map();
    for (const p of Object.values(items)) for (const s of skus(p)) owner.set(s, p.id);
    for (let g of incoming) {
      const id = [g.sku, ...g.variants.map((v) => v.sku)].map((s) => owner.get(s.toUpperCase())).find(Boolean);
      const old = id ? changes[id] || items[id] : null;
      /* file chỉ có một dòng biến thể của hàng đã có: cập nhật đúng biến thể đó */
      if (old && !g.variants.length && g.sku.toUpperCase() !== old.sku.toUpperCase()) {
        const { barcode, cost, price, ...set } = g.set;
        g = { sku: old.sku, name: old.name, set, variants: [{ sku: g.sku, barcode, cost, price }] };
      }
      const next = old ? JSON.parse(JSON.stringify(old)) : Object.assign(M.blank(), { sku: g.sku, name: g.name });
      /* tên chỉ đổi khi file có đúng dòng mang mã đó; tên suy từ biến thể không đè tên đang có */
      Object.assign(next, g.set, old && g.named && g.sku.toUpperCase() === old.sku.toUpperCase() ? { name: g.name } : {});
      for (const v of g.variants) {
        const other = owner.get(v.sku.toUpperCase());
        if (other && other !== next.id) { skipped.push(`Mã ${v.sku} đang thuộc hàng hóa khác.`); continue; }
        const at = next.variants.findIndex((x) => x.sku.toUpperCase() === v.sku.toUpperCase());
        const value = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined && x !== ''));
        if (at >= 0) next.variants[at] = Object.assign({}, next.variants[at], value);
        else if (v.sku.toUpperCase() !== next.sku.toUpperCase()) next.variants.push(Object.assign({ barcode: '', color: '', size: '', cost: next.cost, price: next.price }, value));
      }
      next.colors = uniq(next.variants.map((v) => v.color));
      next.sizes = uniq(next.variants.map((v) => v.size));
      if (next.variants.length) { next.price = next.variants[0].price; next.cost = next.variants[0].cost; }
      const error = M.validate(next, null, (k) => owner.has(k) && owner.get(k) !== next.id);
      if (error) { skipped.push(`${g.sku}: ${error}`); continue; }
      if (old && JSON.stringify(old) === JSON.stringify(next)) { same++; continue; }
      next.updatedAt = now;
      if (old) updated++; else added++;
      changes[next.id] = next;
      for (const s of skus(next)) owner.set(s, next.id);
      rows.push({ product: next, isNew: !old });
    }
    return { changes, rows, added, updated, same, skipped };
  }

  M.importer = { FIELDS, headers, guess, readRows, group, plan };
  if (typeof module !== 'undefined' && module.exports) module.exports = M.importer;
})(typeof window !== 'undefined' ? window : globalThis);
