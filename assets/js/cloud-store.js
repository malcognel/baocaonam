/* Kho bản ghi trên Google Drive (hàng hóa, sau này là đơn hàng).
   Đọc cả bộ; ghi chỉ gửi những bản ghi thay đổi (action "patch") để máy khác không bị đè;
   kèm base (bản đã thấy trước khi sửa) để máy chủ gộp theo từng ô.
   Máy giữ một bản sao trong IndexedDB để mở nhanh. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const empty = () => ({ v: 1, updatedAt: null, items: {} });

  /* bản ghi đã xóa được đánh dấu bằng khóa 'gone:<id>' để lần nhập file sau không dựng lại.
     split tách chúng sang doc.gone, nên chỗ đọc doc.items chỉ thấy bản ghi thật */
  const GONE = 'gone:';
  const split = (doc) => {
    const items = {}, gone = {};
    for (const [k, v] of Object.entries(doc.items)) (k.startsWith(GONE) ? gone : items)[k] = v;
    return Object.assign({}, doc, { items, gone });
  };
  /* changes xóa các id và ghi dấu; mark(id) trả nội dung cần nhớ của bản ghi */
  const removal = (ids, mark, now) => Object.fromEntries(ids.flatMap((id) => [[id, null], [GONE + id, Object.assign({ at: now }, mark(id))]]));

  /* changes = { id: bản ghi | null (xóa) }. inverse trả changes để quay lại trạng thái trước đó */
  const inverse = (doc, changes) => Object.fromEntries(Object.keys(changes).map((id) => [id, doc.items[id] || (doc.gone || {})[id] || null]));

  const explain = (e) => new Error(/Thiếu "what"|không hỗ trợ/.test(e.message) ? 'Apps Script trên Drive chưa được cập nhật bản mới' : e.message);

  const seen = {}; // mốc đổi của bản đã đọc, để live.js biết Drive có gì mới

  function store(what) {
    const key = 'cloud_' + what;
    async function call(action, payload) {
      const s = SD.cloud.cfg();
      if (!s) throw new Error('Chưa đăng nhập đồng bộ Google Drive');
      try {
        const r = await SD.data.cloudCall(s.cloudUrl, s.cloudKey, action, Object.assign({ what }, payload));
        const doc = split(r.data && r.data.items ? r.data : empty());
        seen[what] = doc.updatedAt;
        await SD.data.kvSet(key, doc).catch(() => {});
        return r.skipped ? Object.assign({}, doc, { skipped: r.skipped }) : doc; // số thay đổi máy chủ không cho ghi
      } catch (e) { throw explain(e); }
    }
    return {
      cached: async () => (await SD.data.kvGet(key).catch(() => null)) || empty(),
      pull: () => call('get'),
      save: (changes, opt) => call('patch', Object.assign({ changes }, opt)), // opt.base: inverse(doc, changes); opt.backup: máy chủ sao lưu tệp trước khi ghi
    };
  }

  SD.cloudStore = { store, empty, inverse, split, removal, seen };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.cloudStore;
})(typeof window !== 'undefined' ? window : globalThis);
