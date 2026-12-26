/* Nhập lại file đơn hàng: so đơn file cũ với đơn file mới để phần sửa trên web bám đúng dòng,
   liệt kê ô đã sửa mà file ghi khác, và báo chỗ có vẻ trùng.
   Khi lệch: tiền, số lượng, trạng thái… theo phần mềm bán hàng (file thắng); thông tin người nhận và ghi chú giữ bản web. Không đụng giao diện; test ở tests/reimport-merge.test.mjs. */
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
  const WEB = ['cust', 'tel', 'addr', 'note', 'ck']; // thông tin bổ sung; ô khác của đơn là của phần mềm bán hàng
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

  /* một đơn đã sửa: trả phần sửa mới (null nếu không còn gì). choices: mã các chỗ người dùng đổi khác mặc định; def = mặc định lấy theo file */
  function one(key, old, next, edit, choices, out) {
    const entry = Object.assign({}, edit);
    /* ghi vào bảng lệch, trả true nếu chỗ này lấy theo file */
    const ask = (id, label, web, file, def) => {
      out.conflicts.push({ id, who: old.id, field: label, web, file, def });
      return choices.has(id) !== def;
    };
    /* web đã bằng file thì bỏ phần sửa, để lần sau file đổi còn nhận được */
    const field = (target, k, was, now, id, label, def) => {
      if (same(target[k], now)) { delete target[k]; return; }
      if (same(was, now)) return; // file không đổi: giữ bản web
      if (ask(id, label, target[k], now, def)) delete target[k];
    };
    for (const k of Object.keys(LABELS)) if (k in entry) field(entry, k, old[k], next[k], `${key}|f|${k}`, LABELS[k], !WEB.includes(k));

    if (entry.lines) {
      const map = matchLines(old.lines, next.lines);
      const oldById = Object.fromEntries(lids(old.lines).map((id, i) => [id, old.lines[i]]));
      const newById = Object.fromEntries(lids(next.lines).map((id, i) => [id, next.lines[i]]));
      const lines = {};
      for (const [lid, change] of Object.entries(entry.lines)) {
        const to = map[lid];
        if (!to) { if (!change.del && oldById[lid]) out.lost.push({ who: old.id, sku: oldById[lid].sku }); continue; }
        const d = Object.assign({}, change);
        const was = oldById[lid], now = newById[to];
        if (!d.del) for (const k of Object.keys(d)) field(d, k, was[k], now[k], `${key}|l|${lid}|${k}`, `${LABELS[k] || k} (${now.sku})`, true);
        else if (['q', 'price', 'disc'].some((k) => !same(was[k], now[k])) && ask(`${key}|l|${lid}|del`, `Dòng ${now.sku}`, 'đã xóa dòng', `${now.q} × ${now.price}`, true)) delete d.del;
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
        return !ask(`${key}|a|${i}`, `Dòng ${a.sku} × ${a.q}`, 'thêm tay (giữ là tính hai lần)', 'file đã có dòng này', true);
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

  /* đơn file mới không còn mà trên web đang gắn tag hoặc có sửa/bổ sung: đơn sẽ biến khỏi web, cần báo */
  function vanishing(orders, next, edits) {
    const all = edits || {};
    return Object.entries(orders).filter(([k]) => !next[k]).map(([key, o]) => {
      const sale = (all['sale:' + (all['saleof:' + key] || {}).id] || {}).name; // kỳ sale đã chọn cũng là thứ gắn trên web
      const tags = [...((all['tags:' + key] || {}).ids || []).map((id) => (all['tag:' + id] || {}).name), sale].filter(Boolean);
      const entry = all[key] || {};
      return { id: o.id, tags, edited: !entry.del && Object.keys(entry).length > 0 };
    }).filter((x) => x.tags.length || x.edited);
  }

  /* orders: đơn đang có; next: đơn sau khi ghi file; trả { edits (bản mới, không đụng bản cũ), conflicts, lost, gone, dups } */
  function reconcile(orders, next, edits, choices = new Set()) {
    const out = { edits: Object.assign({}, edits), conflicts: [], lost: [], gone: vanishing(orders, next, edits), dups: manualDups(orders, next, edits) };
    for (const [key, entry] of Object.entries(edits || {})) {
      const old = orders[key], now = next[key];
      if (!old || !now || old === now || entry.del || JSON.stringify(old) === JSON.stringify(now)) continue;
      const kept = one(key, old, now, entry, choices, out);
      if (kept) out.edits[key] = kept; else delete out.edits[key];
    }
    return out;
  }

  /* sửa đơn từ file trên web: tên các ô thuộc phần mềm bán hàng vừa đổi (để nhắc sửa cả ở đó) */
  function masterEdits(before, after) {
    const skip = [...WEB, 'vk']; // vk, dk chỉ là cách nhập giảm giá, số tiền đã nằm ở voucher và disc
    const keys = Object.keys(LABELS).filter((k) => !skip.includes(k) && k in after && !['sku', 'name', 'unitName', 'q', 'price', 'disc', 'dk'].includes(k));
    const out = keys.filter((k) => !same(before[k], after[k])).map((k) => LABELS[k]);
    const goods = (o) => JSON.stringify(o.lines.map((l) => [String(l.sku).trim(), l.q, l.price, l.disc || 0]));
    if (goods(before) !== goods(after)) out.push('Hàng hóa');
    return out;
  }

  NS.reimport = { reconcile, matchLines, masterEdits };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.reimport;
})(typeof window !== 'undefined' ? window : globalThis);
