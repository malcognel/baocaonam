/**
 * Tài khoản nhân viên. Mỗi tài khoản là một thuộc tính tập lệnh ACC_<id>, chỉ người sửa được script mới xem.
 * Mật khẩu không gửi lên đây: trình duyệt gửi "proof" = PBKDF2(mật khẩu, id), máy chủ chỉ lưu HMAC của proof.
 * Quy tắc kiểm tra nằm ở Rules.gs.
 */

var TOKEN_DAYS = 30; // hết hạn thì đăng nhập lại
var MAX_FAILS = 5; // sai quá số này thì khóa ID 10 phút

function secret_() {
  var store = PropertiesService.getScriptProperties();
  var s = store.getProperty('ACCOUNT_SECRET');
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    store.setProperty('ACCOUNT_SECRET', s);
  }
  return s;
}
function hmac_(text) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(text, secret_(), Utilities.Charset.UTF_8)).replace(/=+$/, '');
}
function account_(id) {
  var raw = prop_('ACC_' + id);
  return raw ? JSON.parse(raw) : null;
}
function token_(a, now) {
  var body = a.id + '~' + a.ver + '~' + (now + TOKEN_DAYS * 86400000);
  return 'U~' + body + '~' + hmac_('tok|' + body);
}

/** ai đang gọi: { role, id, name } hoặc null. Mã cũ: API_KEY và Authenticator là quản lý, VIEW_KEY là chỉ xem */
function who_(key) {
  var old = role_(key);
  if (old) return { role: old === 'write' ? 'manager' : 'view', id: null, name: null };
  var t = readToken_(key);
  if (!t || t.exp < Date.now() || hmac_('tok|' + t.body) !== t.sig) return null;
  var a = account_(t.id);
  return a && a.active && a.ver === t.ver ? { role: a.role, id: a.id, name: a.name } : null;
}

function accountLogin_(rawId, proof) {
  var wrong = { ok: false, error: 'ID hoặc mật khẩu không đúng' };
  var id = cleanId_(rawId);
  if (!id) return wrong;
  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) { return { ok: false, error: 'Máy chủ đang bận, thử lại sau ít giây' }; }
  // đọc và tăng số lần sai trong khóa: gửi nhiều mật khẩu cùng lúc không lách được giới hạn
  try { return checkPassword_(id, proof, wrong); } finally { lock.releaseLock(); }
}

function checkPassword_(id, proof, wrong) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('fail_' + id) || 0);
  if (fails >= MAX_FAILS) return { ok: false, error: 'Nhập sai quá nhiều lần, thử lại sau 10 phút' };
  var a = account_(id);
  if (!a || !a.active || !proof || a.hash !== hmac_('pw|' + proof)) {
    cache.put('fail_' + id, String(fails + 1), 600);
    return wrong;
  }
  cache.remove('fail_' + id);
  return { ok: true, token: token_(a, Date.now()), role: a.role };
}

function accountList_() {
  var all = PropertiesService.getScriptProperties().getProperties();
  return Object.keys(all)
    .filter(function (k) { return k.indexOf('ACC_') === 0; })
    .map(function (k) { return publicAccount_(JSON.parse(all[k])); })
    .sort(function (a, b) { return a.id < b.id ? -1 : 1; });
}

/** tạo, sửa, khóa, mở, đặt lại mật khẩu. Không có xóa: khóa là đủ và mở lại được */
function accountSave_(input, meId) {
  var id = cleanId_(input.id);
  var old = id ? account_(id) : null;
  var plan = planAccount_(old, input, meId, new Date().toISOString());
  if (plan.error) return { ok: false, error: plan.error };
  var record = plan.record;
  record.hash = plan.proof ? hmac_('pw|' + plan.proof) : old.hash;
  PropertiesService.getScriptProperties().setProperty('ACC_' + record.id, JSON.stringify(record));
  if (plan.proof) CacheService.getScriptCache().remove('fail_' + record.id);
  return { ok: true, accounts: accountList_() };
}
