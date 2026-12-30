/**
 * Marketing: kéo số quảng cáo từ Meta Marketing API về tệp marketing.json trên Drive.
 * Script Properties (tự đặt, không đưa lên repo):
 *   META_TOKEN        token của system user: quyền ads_read, thêm pages_read_engagement để lấy ảnh bài đăng sẵn
 *   META_AD_ACCOUNT   ID tài khoản quảng cáo (chỉ phần số)
 *   META_SINCE        (tùy chọn) ngày bắt đầu lấy (đổi sớm hơn thì lượt sau kéo bù), mặc định 2026-08-01
 *   META_API_VERSION  (tùy chọn) mặc định v27.0
 * Cài lần đầu: chạy testMeta để thử, syncMeta để kéo, setupMetaTrigger để tự kéo mỗi đêm.
 */

var META_MSG = 'onsite_conversion.messaging_conversation_started_7d';
var META_FIRST = '2026-08-01';
var META_REFRESH_DAYS = 7; // Meta còn chỉnh số vài ngày sau, nên lần nào cũng lấy lại

function metaShift_(day, n) {
  return new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
}

/** dòng API → { 'YYYY-MM-DD': [[tên, chi tiêu, hiển thị, bấm, tin nhắn]] } */
function metaRows_(data) {
  var out = {};
  data.forEach(function (r) {
    var msg = (r.actions || []).filter(function (a) { return a.action_type === META_MSG; })[0];
    (out[r.date_start] = out[r.date_start] || []).push([
      r.campaign_name || '(không tên)', Number(r.spend || 0), Number(r.impressions || 0),
      Number(r.inline_link_clicks || 0), Number(msg ? msg.value : 0),
    ]);
  });
  return out;
}

/** thay mọi ngày trong [since, until] bằng số mới; ngày ngoài khoảng giữ nguyên */
function metaMerge_(doc, since, until, days, currency, now) {
  var next = {};
  var old = (doc && doc.days) || {};
  var empty = !Object.keys(days).length; // Meta trả rỗng mà không báo lỗi: giữ số đang có, không xóa cả khoảng
  Object.keys(old).forEach(function (d) { if (empty || d < since || d > until) next[d] = old[d]; });
  Object.keys(days).forEach(function (d) { next[d] = days[d]; });
  var was = doc && doc.to ? doc.from || META_FIRST : since; // from: ngày sớm nhất đã kéo
  return { v: 1, from: since < was ? since : was, updatedAt: now, currency: currency || (doc && doc.currency) || null, to: until, days: next };
}

/** ngày bắt đầu của lượt này */
function metaSince_(doc, today, first) {
  if (!doc || !doc.to || first < (doc.from || META_FIRST)) return first; // META_SINCE lùi về thì kéo bù
  var from = metaShift_(doc.to < today ? doc.to : today, -META_REFRESH_DAYS);
  return from < first ? first : from;
}

function metaBase_() {
  var account = String(prop_('META_AD_ACCOUNT') || '').replace(/^act_/, '');
  if (!prop_('META_TOKEN') || !account) throw new Error('Chưa đặt META_TOKEN và META_AD_ACCOUNT trong Script Properties');
  return 'https://graph.facebook.com/' + (prop_('META_API_VERSION') || 'v27.0') + '/act_' + account;
}

/** đọc hết các trang của một địa chỉ Graph API */
function metaPages_(url) {
  var token = prop_('META_TOKEN');
  var out = [];
  for (var page = 0; url && page < 40; page++) {
    // token đi trong header để không nằm trong URL, log hay câu báo lỗi
    var res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
    var j = JSON.parse(res.getContentText());
    if (j.error) throw new Error('Meta: ' + j.error.message);
    out = out.concat(j.data || []);
    url = j.paging && j.paging.next;
  }
  if (url) throw new Error('Meta trả quá nhiều trang, rút ngắn META_SINCE');
  return out;
}

function metaFetch_(since, until) {
  return metaPages_(metaBase_() + '/insights?level=campaign&time_increment=1&limit=500'
    + '&fields=campaign_name,spend,impressions,inline_link_clicks,actions,account_currency'
    + '&time_range=' + encodeURIComponent(JSON.stringify({ since: since, until: until })));
}

function metaDoc_() {
  var f = file_(FILES.marketing, false);
  return f ? JSON.parse(f.getBlob().getDataAsString('UTF-8') || '{}') : {};
}

/** kéo từng khúc 31 ngày để Meta không từ chối vì khoảng quá dài */
function syncMeta() {
  var today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  var since = metaSince_(metaDoc_(), today, prop_('META_SINCE') || META_FIRST);
  var rows = [];
  for (var from = since; from <= today; from = metaShift_(from, 31)) {
    var to = metaShift_(from, 30);
    rows = rows.concat(metaFetch_(from, to < today ? to : today));
  }
  var ads = null;
  var adsError = null;
  try { ads = metaAdsFetch_(today); } catch (e) { adsError = String(e && e.message || e); } // lỗi phần từng bài không chặn số chiến dịch
  var lock = LockService.getScriptLock();
  lock.waitLock(60000);
  try {
    var cur = metaDoc_();
    var doc = metaMerge_(cur, since, today, metaRows_(rows), rows.length ? rows[0].account_currency : null, new Date().toISOString());
    doc.ads = ads || cur.ads || null;
    metaKeepViews_(doc.ads, cur.ads);
    if (adsError) doc.adsError = adsError;
    var f = file_(FILES.marketing, true);
    var was = f.getBlob().getDataAsString('UTF-8');
    if (was && was !== '{}') file_('marketing.prev.json', true).setContent(was);
    f.setContent(JSON.stringify(doc));
    stamp_('marketing', doc.updatedAt);
    return doc;
  } finally { lock.releaseLock(); }
}

/** nút "Cập nhật ngay" trên web: tối đa 1 lần mỗi phút */
function syncMetaNow_() {
  var cache = CacheService.getScriptCache();
  if (cache.get('meta_now')) return { ok: false, error: 'Vừa cập nhật xong, chờ khoảng 1 phút rồi bấm lại' };
  cache.put('meta_now', '1', 60);
  try { return { ok: true, data: withHistory_(syncMeta()) }; } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

/** chi phí quảng cáo theo tháng từ trước khi có Meta API: tệp riêng, syncMeta không ghi đè */
function withHistory_(doc) {
  var f = file_('marketing-history.json', false);
  if (f && doc) doc.history = JSON.parse(f.getBlob().getDataAsString('UTF-8')).months;
  return doc;
}

/** chạy một lần trong trình sửa: tự kéo mỗi ngày khoảng 6 giờ sáng */
function setupMetaTrigger() {
  var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'syncMeta'; });
  if (!has) ScriptApp.newTrigger('syncMeta').timeBased().everyDays(1).atHour(6).create();
}

/** thử token: in tiền tệ, số dòng và các loại action của 7 ngày gần nhất (không in token) */
function testMeta() {
  var today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  var rows = metaFetch_(metaShift_(today, -7), today);
  var types = {};
  rows.forEach(function (r) { (r.actions || []).forEach(function (a) { types[a.action_type] = true; }); });
  Logger.log('dòng: ' + rows.length + ', tiền: ' + (rows.length ? rows[0].account_currency : '-'));
  Logger.log('có tin nhắn: ' + Boolean(types[META_MSG]));
  Logger.log('action_type: ' + Object.keys(types).join(', '));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { rows: metaRows_, merge: metaMerge_, since: metaSince_ };
}
