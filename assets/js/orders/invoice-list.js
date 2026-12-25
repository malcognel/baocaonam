/* Bảng kê hóa đơn và đơn hàng của mshopkeeper: có phí giao thu khách và ngày hóa đơn, file đơn hàng không có.
   Chỉ điền vào phần sửa (store.edits) theo số hóa đơn: không thay đơn, nhập lại file tháng vẫn giữ.
   Không đè "Thu khác" đã có, không đè ô đã sửa. Phí ghi vào "Thu khác" (o.other). */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  const clean = (v) => (v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim());
  const num = (v) => (typeof v === 'number' ? v : Number(clean(v).replace(/[.\s]/g, '').replace(',', '.')) || 0);

  /* tiêu đề hai tầng. rows: mảng dòng của sheet đầu. Không phải bảng kê thì trả null */
  function read(rows) {
    const hi = rows.slice(0, 15).findIndex((r) => { const h = (r || []).map(clean); return ['Ngày', 'Số hóa đơn', 'Trạng thái'].every((c) => h.includes(c)); });
    if (hi < 0) return null;
    const top = Array.from(rows[hi], clean), sub = Array.from(rows[hi + 1] || [], clean);
    const isFee = (c) => !!c && c.startsWith('Tiền phí');
    const fee = Math.max(sub.findIndex(isFee), top.findIndex(isFee));
    if (fee < 0) return null;
    const at = (name) => top.indexOf(name);
    const out = [];
    for (const r of rows.slice(hi + 2)) {
      const id = clean(r[at('Số hóa đơn')]);
      const stamp = SD.daily.stamp(r[at('Ngày')]);
      if (!id || !stamp) continue; // dòng tổng cuối file
      const time = at('Giờ') < 0 ? '' : SD.daily.stamp(r[at('Giờ')]).slice(11);
      out.push({ id, t: stamp.slice(0, 10) + 'T' + (time || stamp.slice(11)), fee: num(r[fee]), st: clean(r[at('Trạng thái')]) });
    }
    return out;
  }

  /* orders, edits: dữ liệu đang có; list: kết quả read. Trả phần sẽ điền (changes) và số liệu để xem trước */
  function plan(orders, edits, list) {
    const now = SD.dailyEdits.apply(orders, edits);
    const out = { n: list.length, changes: {}, fee: 0, feeSum: 0, date: 0, moved: 0, movedSum: 0, cancelled: 0, missing: [] };
    for (const x of list) {
      if (/hủy|huỷ/i.test(x.st)) { out.cancelled++; continue; }
      const key = 'mshopkeeper:' + x.id;
      const cur = now[key];
      if (!cur) { out.missing.push(x.id); continue; }
      const typed = (edits && edits[key]) || {};
      const patch = {};
      if (x.fee > 0 && !cur.other && !('other' in typed)) { patch.other = x.fee; out.fee++; out.feeSum += x.fee; }
      if (x.t.slice(0, 10) !== cur.t.slice(0, 10) && !('t' in typed)) {
        patch.t = x.t;
        out.date++;
        if (x.t.slice(0, 7) !== cur.t.slice(0, 7)) {
          out.moved++;
          out.movedSum += cur.lines.reduce((a, l) => a + l.total, 0) - (cur.voucher || 0) + (patch.other || cur.other || 0);
        }
      }
      if (Object.keys(patch).length) out.changes[key] = patch;
    }
    return out;
  }

  /* trả bản edits mới, không đụng bản cũ (để hoàn tác) */
  function apply(edits, changes) {
    const next = Object.assign({}, edits);
    for (const [k, patch] of Object.entries(changes)) next[k] = Object.assign({}, next[k], patch);
    return next;
  }

  SD.invoiceList = { read, plan, apply };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.invoiceList;
})(typeof window !== 'undefined' ? window : globalThis);
