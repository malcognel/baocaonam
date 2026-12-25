/* Sửa tay đơn hàng từ file: lưu riêng khỏi dữ liệu file (store.edits) nên nhập file mới không làm mất.
   edits = { khóaĐơn: { …ô của đơn đã đổi, lines: { 'SKU#thứ tự': { …ô đã đổi } | { del } }, add: [dòng thêm], del } } */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const ORDER_KEYS = ['t', 'ch', 'st', 'voucher', 'cust', 'tel', 'addr', 'note', 'by', 'seller', 'ship', 'partner', 'fee', 'paid', 'cod', 'inv', 'vk', 'shipOff', 'ck', 'other'];
  const LINE_KEYS = ['sku', 'name', 'unitName', 'q', 'price', 'disc', 'dk'];

  /* dòng hàng nhập hoặc sửa tay: tự tính tiền hàng, thành tiền, giá bán */
  const lineOf = (l) => {
    const gross = l.price * l.q, total = gross - l.disc;
    const out = { sku: l.sku, name: l.name, q: l.q, price: l.price, disc: l.disc, gross, total, unit: l.q ? total / l.q : 0 };
    if (l.unitName) out.unitName = l.unitName;
    if (l.dk) out.dk = l.dk;
    return out;
  };
  const ids = (lines) => { const seen = {}; return lines.map((l) => l.sku + '#' + (seen[l.sku] = (seen[l.sku] || 0) + 1)); };

  /* trả bản đơn đã áp chỉnh sửa (đơn đã xóa thì bỏ); mỗi dòng có thêm lid, edited */
  function apply(orders, edits) {
    const out = {};
    for (const [key, o] of Object.entries(orders)) {
      const e = (edits && edits[key]) || {};
      if (e.del) continue;
      const over = {};
      ORDER_KEYS.forEach((k) => { if (k in e) over[k] = e[k]; });
      const whole = Object.keys(over).length > 0;
      const lid = ids(o.lines);
      const lines = [];
      o.lines.forEach((l, i) => {
        const d = e.lines && e.lines[lid[i]];
        if (d && d.del) return;
        const n = Object.assign({}, l, d, { lid: lid[i], edited: !!d || whole });
        if (d && ('q' in d || 'price' in d || 'disc' in d)) Object.assign(n, { gross: n.price * n.q, total: n.price * n.q - n.disc, unit: n.q ? (n.price * n.q - n.disc) / n.q : 0 });
        lines.push(n);
      });
      (e.add || []).forEach((a, i) => lines.push(Object.assign(lineOf(a), { lid: 'add#' + (i + 1), edited: true })));
      out[key] = Object.assign({}, o, over, { lines });
    }
    return out;
  }

  const same = (a, b) => (a || '') === (b || '');
  /* base: đơn theo file; form: đơn người dùng muốn có. Trả phần khác (null nếu y hệt) */
  function diff(base, form) {
    const entry = {};
    ORDER_KEYS.forEach((k) => { if (!same(base[k], form[k])) entry[k] = form[k] === undefined ? '' : form[k]; });
    const lid = ids(base.lines);
    const lines = {};
    base.lines.forEach((l, i) => {
      const f = form.lines.find((x) => x.lid === lid[i]);
      if (!f) { lines[lid[i]] = { del: true }; return; }
      const d = {};
      LINE_KEYS.forEach((k) => { if (!same(l[k], f[k])) d[k] = f[k]; });
      if (Object.keys(d).length) lines[lid[i]] = d;
    });
    const add = form.lines.filter((x) => !lid.includes(x.lid)).map((x) => Object.fromEntries(LINE_KEYS.map((k) => [k, x[k]]).filter(([, v]) => v !== undefined)));
    if (Object.keys(lines).length) entry.lines = lines;
    if (add.length) entry.add = add;
    return Object.keys(entry).length ? entry : null;
  }

  SD.dailyEdits = { apply, diff, lineOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.dailyEdits;
})(typeof window !== 'undefined' ? window : globalThis);
