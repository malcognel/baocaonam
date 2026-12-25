/* Nhập lại file đơn hàng: so đơn file cũ với đơn file mới để phần sửa trên web bám đúng dòng,
   liệt kê ô đã sửa mà file ghi khác, và báo chỗ có vẻ trùng. Không đụng giao diện; test ở tests/reimport.test.mjs. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const NS = (SD.orders = SD.orders || {});

  const LABELS = {
    t: 'Ngày giờ', ch: 'Kênh bán', st: 'Trạng thái', voucher: 'Giảm giá phiếu', cust: 'Khách hàng', tel: 'Điện thoại', addr: 'Địa chỉ', note: 'Ghi chú',
    by: 'Thu ngân', seller: 'NV bán hàng', ship: 'Ngày giao', partner: 'Đối tác giao', fee: 'Phí trả đối tác', paid: 'Khách trả', cod: 'Thu hộ', inv: 'Mã hóa đơn',
    vk: 'Loại giảm giá phiếu', shipOff: 'Giảm phí giao', ck: 'Phân loại khách', other: 'Thu khác',
    sku: 'Mã SKU', name: 'Tên hàng', unitName: 'ĐVT', q: 'Số lượng', price: 'Đơn giá', disc: 'Khuyến mại', dk: 'Loại khuyến mại',
  };
  const same = (a, b) => (a || '') === (b || '');
  const lids = (lines) => { const seen = {}; return lines.map((l) => l.sku + '#' + (seen[l.sku] = (seen[l.sku] || 0) + 1)); };

  /* dòng file cũ → dòng file mới. Khớp chặt trước (mã, giá, số lượng) rồi mới nới, nên đảo thứ tự không làm lệch */
  const PASSES = [['sku', 'price', 'q', 'disc'], ['sku', 'price', 'q'], ['sku', 'price'], ['sku']];
  function matchLines(old, next) {
    const oldIds = lids(old), newIds = lids(next);
    const map = {};
    const used = new Set();
    for (const keys of PASSES) {
      old.forEach((l, i) => {
        if (map[oldIds[i]]) return;
        const fits = (x, j) => !used.has(j) && keys.every((k) => same(l[k], x[k]));
        const j = newIds[i] === oldIds[i] && next[i] && fits(next[i], i) ? i : next.findIndex(fits);
        if (j < 0) return;
        used.add(j);
        map[oldIds[i]] = newIds[j];
      });
    }
    return map;
  }

  /* một đơn đã sửa: trả phần sửa mới (null nếu không còn gì). choices: mã các chỗ người dùng chọn lấy theo file */
  function one(key, old, next, edit, choices, out) {
    const entry = Object.assign({}, edit);
    /* web đã bằng file thì bỏ phần sửa, để lần sau file đổi còn nhận được */
    const field = (target, k, was, now, id, label) => {
      if (same(target[k], now)) { delete target[k]; return; }
      if (same(was, now)) return; // file không đổi: giữ bản web
      out.conflicts.push({ id, who: old.id, field: label, web: target[k], file: now });
      if (choices.has(id)) delete target[k];
    };
    for (const k of Object.keys(LABELS)) if (k in entry) field(entry, k, old[k], next[k], `${key}|f|${k}`, LABELS[k]);

    if (entry.lines) {
      const map = matchLines(old.lines, next.lines);
      const oldById = Object.fromEntries(lids(old.lines).map((id, i) => [id, old.lines[i]]));
      const newById = Object.fromEntries(lids(next.lines).map((id, i) => [id, next.lines[i]]));
      const lines = {};
      for (const [lid, change] of Object.entries(entry.lines)) {
        const to = map[lid];
        if (!to) { if (!change.del && oldById[lid]) out.lost.push({ who: old.id, sku: oldById[lid].sku }); continue; }
        const d = Object.assign({}, change);
        if (!d.del) for (const k of Object.keys(d)) field(d, k, oldById[lid][k], newById[to][k], `${key}|l|${lid}|${k}`, `${LABELS[k] || k} (${newById[to].sku})`);
        if (Object.keys(d).length) lines[to] = d;
      }
      if (Object.keys(lines).length) entry.lines = lines; else delete entry.lines;
    }

    if (entry.add) {
      /* dòng thêm tay mà nay file cũng mới có: tính hai lần */
      const sig = (l) => `${l.sku}|${l.q}|${l.price}`;
      const fresh = {};
      for (const l of next.lines) fresh[sig(l)] = (fresh[sig(l)] || 0) + 1;
      for (const l of old.lines) if (fresh[sig(l)]) fresh[sig(l)]--;
      const add = entry.add.filter((a, i) => {
        if (!fresh[sig(a)]) return true;
        fresh[sig(a)]--;
        const id = `${key}|a|${i}`;
        out.conflicts.push({ id, who: old.id, field: `Dòng ${a.sku} × ${a.q}`, web: 'thêm tay (giữ là tính hai lần)', file: 'file đã có dòng này' });
        return !choices.has(id);
      });
      if (add.length) entry.add = add; else delete entry.add;
    }
    return Object.keys(entry).length ? entry : null;
  }

  const netOf = (o) => Math.round(o.lines.reduce((a, l) => a + l.total, 0) - (o.voucher || 0) + (o.other || 0));
  /* đơn gõ tay trùng đơn mới trong file: cùng ngày, cùng số tiền, cùng khách */
  function manualDups(orders, next, edits) {
    const phone = (o) => { const k = NS.customer.phoneKey(o.tel); return k === '*' ? '' : k; };
    const fresh = Object.entries(next).filter(([k, o]) => !orders[k] && o.src !== SD.daily.MANUAL && o.t);
    const out = [];
    for (const [key, m] of Object.entries(orders)) {
      if (m.src !== SD.daily.MANUAL || ((edits && edits[key]) || {}).del) continue;
      const hit = fresh.find(([, o]) => o.t.slice(0, 10) === m.t.slice(0, 10) && netOf(o) === netOf(m)
        && ((phone(o) && phone(o) === phone(m)) || (o.cust && o.cust === m.cust)));
      if (hit) out.push({ manual: m.id, file: hit[1].id });
    }
    return out;
  }

  /* orders: đơn đang có; next: đơn sau khi ghi file; trả { edits (bản mới, không đụng bản cũ), conflicts, lost, dups } */
  function reconcile(orders, next, edits, choices = new Set()) {
    const out = { edits: Object.assign({}, edits), conflicts: [], lost: [], dups: manualDups(orders, next, edits) };
    for (const [key, entry] of Object.entries(edits || {})) {
      const old = orders[key], now = next[key];
      if (!old || !now || old === now || entry.del || JSON.stringify(old) === JSON.stringify(now)) continue;
      const kept = one(key, old, now, entry, choices, out);
      if (kept) out.edits[key] = kept; else delete out.edits[key];
    }
    return out;
  }

  NS.reimport = { reconcile, matchLines };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.reimport;
})(typeof window !== 'undefined' ? window : globalThis);
