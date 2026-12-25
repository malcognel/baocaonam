/* Đọc số quảng cáo trên Drive (marketing.json) và bảo Apps Script kéo mới từ Meta. Máy giữ một bản để mở nhanh. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const KEY = 'cloud_marketing';
  const empty = () => ({ v: 1, updatedAt: null, days: {} });
  const explain = (e) => new Error(/Thiếu "what"|không hỗ trợ/.test(e.message) ? 'Apps Script trên Drive chưa được cập nhật bản mới' : e.message);

  async function call(action) {
    const s = SD.cloud.cfg();
    if (!s) throw new Error('Chưa đăng nhập đồng bộ Google Drive');
    try {
      const r = await SD.data.cloudCall(s.cloudUrl, s.cloudKey, action, { what: 'marketing' });
      const doc = r.data && r.data.days ? r.data : empty();
      await SD.data.kvSet(KEY, doc).catch(() => {});
      return doc;
    } catch (e) { throw explain(e); }
  }

  const api = {
    cached: async () => (await SD.data.kvGet(KEY).catch(() => null)) || empty(),
    pull: () => call('get'),
    sync: () => call('metaSync'),
  };
  SD.marketing = Object.assign(SD.marketing || {}, { api });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
