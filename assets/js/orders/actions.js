/* Dữ liệu đơn hàng thay đổi thế nào ở từng hành động (thêm, sửa, xóa, bỏ sửa, hoàn tác).
   Không đụng giao diện. changes = { orders: {khóa: đơn|null}, edits: {khóa: sửa|null} }, null là bỏ khóa. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const NS = (SD.orders = SD.orders || {});
  const COMPUTED = ['key', 'd', 'time', 'type', 'q', 'gross', 'disc', 'net', 'edited', 'tags', 'kinds', 'ckind', 'camp', 'campId', 'promos']; // chỉ để hiện bảng, không lưu

  const nowStamp = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  /* mã có giây trong ngày nên đơn tạo sau luôn xếp sau: hai đơn cùng số, cùng phút vẫn đúng thứ tự mới, cũ */
  const newId = () => {
    const d = new Date();
    const secs = (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()).toString(36).padStart(4, '0');
    return ('T' + nowStamp().slice(2, 10).replace(/-/g, '') + '-' + secs + Math.random().toString(36).slice(2, 4)).toUpperCase();
  };
  /* đơn trống và bản nhân bản */
  const blank = () => ({ t: nowStamp(), ch: 'Facebook', st: 'Lưu tạm', voucher: 0, lines: [] });
  const copyOf = (row) => {
    const out = Object.assign(blank(), { ch: row.ch, voucher: row.voucher || 0, other: row.other || 0, vk: row.vk, shipOff: row.shipOff, cust: row.cust, tel: row.tel, addr: row.addr, note: row.note, cod: row.cod });
    out.lines = row.lines.map((l) => ({ sku: l.sku, name: l.name, unitName: l.unitName, q: l.q, price: l.price, disc: l.disc, dk: l.dk }));
    return out;
  };

  /* trả bản mới và phần cũ (changes để hoàn tác) */
  function patch(store, changes) {
    const next = Object.assign({}, store);
    const back = {};
    for (const part of ['orders', 'edits']) {
      next[part] = Object.assign({}, store[part]);
      back[part] = {};
      for (const [k, v] of Object.entries(changes[part] || {})) {
        back[part][k] = next[part][k] || null;
        if (v === null) delete next[part][k]; else next[part][k] = v;
      }
    }
    return { next, back };
  }

  /* lưu popup đơn. key = null: đơn mới nhập tay với mã newId. Trả { id, key, changes } */
  function saveChanges(store, key, form, newId) {
    const old = key ? store.orders[key] : null;
    const id = old ? old.id : newId;
    const target = key || 'manual:' + id;
    if (old && old.src !== SD.daily.MANUAL) return { id, key: target, changes: { edits: { [target]: SD.dailyEdits.diff(old, form) } } };
    const record = Object.assign({}, form, { src: SD.daily.MANUAL, id, lines: form.lines.map(SD.dailyEdits.lineOf) });
    COMPUTED.forEach((k) => delete record[k]);
    return { id, key: target, changes: { orders: { [target]: record } } };
  }

  /* đơn nhập tay bỏ hẳn; đơn từ file chỉ đánh dấu xóa để nhập lại file không sống lại */
  function removeChanges(store, rows) {
    const changes = { orders: {}, edits: {} };
    for (const r of rows) {
      if (r.src === SD.daily.MANUAL) { changes.orders[r.key] = null; changes.edits[r.key] = null; }
      else changes.edits[r.key] = Object.assign({}, store.edits && store.edits[r.key], { del: true });
    }
    return changes;
  }

  /* lưu từ popup hay ô bảng: seen = bản người dùng đang nhìn lúc sửa. Chỉ ô mình đổi mới đè,
     ô tab khác hoặc máy khác đã đổi sau đó được giữ */
  const emptied = (v) => v === undefined || (!!v && typeof v === 'object' && !Object.keys(v).length);
  function keepOthers(changes, seen, now) {
    const out = {};
    for (const part of ['orders', 'edits']) {
      if (!changes[part]) continue;
      // sửa đơn file mà không còn khác file: coi là "bỏ mọi ô mình từng thấy", không xóa phần người khác vừa thêm
      const mine = Object.fromEntries(Object.entries(changes[part]).map(([k, v]) => [k, v === null && part === 'edits' ? {} : v]));
      const merged = SD.daily.rebase(mine, seen[part] || {}, now[part] || {});
      out[part] = Object.fromEntries(Object.entries(merged).map(([k, v]) => [k, emptied(v) ? null : v]));
    }
    return out;
  }

  /* data: { cached(), save(next), fresh() }. Trả phần cũ để hoàn tác; lỗi ghi thì ném ra, dữ liệu giữ nguyên.
     Vá lên bản đọc lại từ máy, không vá lên bản trong bộ nhớ của tab: ghi bản cũ thì đồng bộ sẽ xóa đơn của tab khác trên Drive */
  async function commit(data, changes, seen) {
    const now = data.fresh ? await data.fresh() : data.cached();
    const { next, back } = patch(now, seen ? keepOthers(changes, seen, now) : changes);
    await data.save(next);
    return back;
  }

  NS.actions = { blank, copyOf, newId, patch, saveChanges, removeChanges, commit };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.actions;
})(typeof window !== 'undefined' ? window : globalThis);
