/* Dữ liệu đơn hàng thay đổi thế nào ở từng hành động (thêm, sửa, xóa, bỏ sửa, hoàn tác).
   Không đụng giao diện. changes = { orders: {khóa: đơn|null}, edits: {khóa: sửa|null} }, null là bỏ khóa. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const NS = (SD.orders = SD.orders || {});
  const COMPUTED = ['key', 'd', 'time', 'type', 'q', 'gross', 'disc', 'net', 'edited', 'tags', 'kinds', 'ckind']; // chỉ để hiện bảng, không lưu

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

  /* data: { cached(), save(next) }. Trả phần cũ để hoàn tác; lỗi ghi thì ném ra, dữ liệu giữ nguyên */
  async function commit(data, changes) {
    const { next, back } = patch(data.cached(), changes);
    await data.save(next);
    return back;
  }

  NS.actions = { patch, saveChanges, removeChanges, commit };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.actions;
})(typeof window !== 'undefined' ? window : globalThis);
