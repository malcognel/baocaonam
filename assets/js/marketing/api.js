/* Đọc số quảng cáo trên Drive (marketing.json) và bảo Apps Script kéo mới từ Meta. Máy giữ một bản để mở nhanh. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const KEY = 'cloud_marketing';
  const empty = () => ({ v: 1, updatedAt: null, days: {} });
  /* số theo ngày của agency cũ (lấy từ Excel) nằm ở history[tháng].days = { ngày: [chi Meta, tin nhắn] }.
     Ghép vào days để lịch nhiệt, biểu đồ và Theo ngày dùng chung; ngày đã có số Meta thì giữ số Meta.
     Excel không có lượt hiển thị, lượt bấm: để null (không biết), khác với 0 */
  const OLD_NAME = 'Facebook (agency cũ)';
  function withOld(doc) {
    const days = Object.assign({}, doc.days);
    let added = false;
    for (const month of Object.values(doc.history || {})) {
      for (const [d, [spend, msgs]] of Object.entries(month.days || {})) if (!days[d]) { days[d] = [[OLD_NAME, spend, null, null, msgs]]; added = true; }
    }
    return added ? Object.assign({}, doc, { days }) : doc;
  }

  const explain = (e) => new Error(/Thiếu "what"|không hỗ trợ/.test(e.message) ? 'Apps Script trên Drive chưa được cập nhật bản mới' : e.message);

  async function call(action) {
    const s = SD.cloud.cfg();
    if (!s) throw new Error('Chưa đăng nhập đồng bộ Google Drive');
    try {
      const r = await SD.data.cloudCall(s.cloudUrl, s.cloudKey, action, { what: 'marketing' });
      const doc = r.data && r.data.days ? r.data : empty();
      await SD.data.kvSet(KEY, doc).catch(() => {}); // lưu bản gốc, ghép lúc đọc ra
      return withOld(doc);
    } catch (e) { throw explain(e); }
  }

  const api = {
    cached: async () => withOld((await SD.data.kvGet(KEY).catch(() => null)) || empty()),
    withOld,
    pull: () => call('get'),
    sync: () => call('metaSync'),
  };
  SD.marketing = Object.assign(SD.marketing || {}, { api });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
