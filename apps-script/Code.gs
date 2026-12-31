/**
 * SUNDAY · Báo cáo điều hành — kho dữ liệu trên Google Drive.
 *
 * Web app này làm: báo ngày cập nhật (meta, rev), trả dữ liệu (get), ghi cả tệp (put), ghi từng bản ghi (patch).
 * Dữ liệu nằm trong thư mục Drive "SUNDAY-BaoCao-Data" (hoặc thư mục có ID đặt ở FOLDER_ID).
 *
 * Quyền theo vai nằm ở Rules.gs, tài khoản nhân viên ở Accounts.gs.
 *
 * CÀI ĐẶT (làm một lần, bằng tài khoản Google sở hữu Drive):
 *  1. script.google.com → Dự án mới → dán file này vào Code.gs, thêm Rules.gs, Accounts.gs, CukCuk.gs cùng nội dung.
 *  2. Cài đặt dự án (bánh răng) → Thuộc tính tập lệnh → thêm:
 *       API_KEY   = một chuỗi bí mật dài, tự đặt (ví dụ 32 ký tự ngẫu nhiên): mã GHI, chỉ chủ dùng
 *       VIEW_KEY  = (tùy chọn) mã XEM, chỉ đọc, đưa cho người xem qua link .../#k=MÃ_XEM
 *       TOTP_SECRET = (tùy chọn) khóa Google Authenticator (base32, 32 ký tự). Người xem nhập mã 6 số
 *                     trong app Authenticator một lần trên mỗi trình duyệt, máy nhớ mãi (đổi khóa này = đăng xuất mọi máy)
 *       FOLDER_ID = (tùy chọn) ID thư mục Drive muốn lưu; bỏ trống để tự tạo
 *  3. Triển khai → Triển khai mới → Loại: Ứng dụng web
 *       Thực thi với tư cách: Tôi
 *       Ai có quyền truy cập: Bất kỳ ai   (dữ liệu vẫn được bảo vệ bằng API_KEY)
 *     Cho phép các quyền Drive khi được hỏi. Copy "URL ứng dụng web" (kết thúc bằng /exec).
 *  4. Trong web báo cáo → Dữ liệu & Import → Đồng bộ Google Drive → dán URL + API_KEY.
 *
 * Sửa file này xong phải "Triển khai → Quản lý triển khai → Sửa → Phiên bản mới" thì mới có hiệu lực.
 */

const FILES = { sales: 'sales.json', inv: 'inventory.json', moments: 'moments-sales.json', products: 'products.json', orders: 'orders.json', customers: 'customers.json', marketing: 'marketing.json', targets: 'targets.json', adtags: 'ad-tags.json' };
/* hóa đơn SUNDAY: mỗi tháng một tệp bills-YYYY-MM.json, chỉ đọc khi bấm xem hóa đơn */
const BILLS = /^bills-\d{4}-(0[1-9]|1[0-2])$/;
function fileName_(what) { return FILES[what] || (BILLS.test(what) ? what + '.json' : null); }
const RECORDS = ['products', 'orders', 'customers', 'targets', 'adtags']; // tệp dạng { items: { id: bản ghi } }, ghi từng bản ghi bằng "patch"

/* ---------- hai máy sửa cùng một bản ghi: gộp theo từng ô ---------- */
function same_(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function plain_(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
/** was: bản máy gửi đã thấy trước khi sửa; mine: bản máy đó muốn ghi; now: bản đang có. Cùng một ô: người lưu sau thắng */
function merge3_(was, mine, now) {
  if (same_(now, was)) return mine;
  if (same_(mine, was)) return now;
  if (!plain_(mine) || !plain_(now)) return mine;
  const base = plain_(was) ? was : {};
  const out = {};
  Object.keys(Object.assign({}, now, mine)).forEach(function (k) {
    const v = merge3_(base[k], mine[k], now[k]);
    if (v !== undefined) out[k] = v;
  });
  return Object.keys(out).length ? out : undefined;
}
/** changes dựng lại trên bản đang có. base { id: bản ghi | null } do web gửi kèm; web bản cũ không gửi thì ghi như trước */
function rebase_(what, changes, base, items) {
  const out = {};
  Object.keys(changes).forEach(function (id) {
    const mine = changes[id];
    if (mine === null || !base || !(id in base)) { out[id] = mine; return; }
    const v = merge3_(base[id] === null ? undefined : base[id], mine, items[id]);
    // mục tiêu: tổng SUNDAY là tổng 3 cửa hàng, gộp xong phải cộng lại
    if (what === 'targets' && v && v.off > 0 && v.kg > 0 && v.onl > 0) v.sd = v.off + v.kg + v.onl;
    out[id] = v === undefined ? null : v;
  });
  return out;
}

/** áp changes { id: bản ghi | null (xóa) } lên tệp bản ghi */
function applyPatch_(doc, changes, now) {
  const items = Object.assign({}, doc && doc.items);
  Object.keys(changes).forEach(function (id) {
    if (changes[id] === null) delete items[id];
    else items[id] = changes[id];
  });
  return { v: 1, updatedAt: now, items: items };
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function prop_(k) {
  return PropertiesService.getScriptProperties().getProperty(k);
}
function folder_() {
  const id = prop_('FOLDER_ID');
  if (id) return DriveApp.getFolderById(id);
  const it = DriveApp.getFoldersByName('SUNDAY-BaoCao-Data');
  return it.hasNext() ? it.next() : DriveApp.createFolder('SUNDAY-BaoCao-Data');
}
function file_(name, create) {
  const f = folder_();
  const it = f.getFilesByName(name);
  if (it.hasNext()) return it.next();
  return create ? f.createFile(name, '{}', MimeType.PLAIN_TEXT) : null;
}

/** bản sao có ngày giờ; digits 10 = mỗi ngày tối đa một bản, 16 = mỗi phút một bản. Đã có thì thôi */
function keepCopy_(what, tag, content, digits) {
  if (!content || content === '{}') return;
  const at = new Date().toISOString().slice(0, digits).replace(/[:T]/g, '-');
  const name = FILES[what].replace('.json', '.' + tag + '-' + at + '.json');
  if (!file_(name, false)) file_(name, true).setContent(content);
}

/* ---------- Google Authenticator (TOTP, RFC 6238: SHA-1, 6 số, 30 giây) ---------- */
function b32decode_(str) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (let i = 0; i < clean.length; i++) bits += ('00000' + A.indexOf(clean[i]).toString(2)).slice(-5);
  const out = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.substr(i, 8), 2));
  return out;
}
function signed_(arr) { return arr.map(function (b) { return b > 127 ? b - 256 : b; }); }
function totpAt_(secret, step) {
  const msg = [0, 0, 0, 0, (step >>> 24) & 255, (step >>> 16) & 255, (step >>> 8) & 255, step & 255];
  const h = Utilities.computeHmacSignature(Utilities.MacAlgorithm.HMAC_SHA_1, signed_(msg), signed_(b32decode_(secret))).map(function (b) { return b & 255; });
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return ('000000' + (n % 1000000)).slice(-6);
}
function totpOk_(secret, code, nowMs) {
  const step = Math.floor((nowMs || Date.now()) / 30000);
  const c = String(code || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(c)) return false;
  for (let d = -1; d <= 1; d++) if (totpAt_(secret, step + d) === c) return true;
  return false;
}
/** Thẻ đăng nhập vĩnh viễn (đọc + ghi), ký bằng TOTP_SECRET: đổi TOTP_SECRET là mọi thẻ cũ mất hiệu lực. */
function viewToken_() {
  const sec = prop_('TOTP_SECRET');
  if (!sec) return null;
  return 'T.' + Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature('sunday-view-v1', sec)).replace(/=+$/, '');
}
const MAX_DAY_FAILS = 40; // xóa thuộc tính LOGIN_FAILS_DAY trong trình sửa nếu cần mở khóa ngay
function login_(code) {
  const sec = prop_('TOTP_SECRET');
  if (!sec) return { ok: false, error: 'Chưa bật Google Authenticator' };
  const cache = CacheService.getScriptCache();
  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) { return { ok: false, error: 'Máy chủ đang bận, thử lại sau ít giây' }; }
  // đọc và tăng số lần sai trong khóa: gửi nhiều mã cùng lúc không lách được giới hạn
  try {
    // trần theo ngày (giờ VN): giới hạn 10 phút thôi thì dò mã 6 số cả năm vẫn trúng
    const store = PropertiesService.getScriptProperties();
    const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    const seen = String(store.getProperty('LOGIN_FAILS_DAY') || '').split(':');
    const dayFails = seen[0] === today ? Number(seen[1]) : 0;
    if (dayFails >= MAX_DAY_FAILS) return { ok: false, error: 'Hôm nay nhập sai mã quá nhiều. Đăng nhập bằng ID và mật khẩu, hoặc thử lại vào ngày mai' };
    const fails = Number(cache.get('login_fails') || 0);
    if (fails >= 8) return { ok: false, error: 'Nhập sai quá nhiều lần, thử lại sau 10 phút' };
    if (!totpOk_(sec, code)) {
      cache.put('login_fails', String(fails + 1), 600);
      store.setProperty('LOGIN_FAILS_DAY', today + ':' + (dayFails + 1));
      return { ok: false, error: 'Mã xác thực không đúng' };
    }
    cache.remove('login_fails');
    return { ok: true, token: viewToken_(), role: 'write' };
  } finally { lock.releaseLock(); }
}

function role_(k) {
  if (!k || typeof k !== 'string') return null;
  const w = prop_('API_KEY');
  if (w && k === w) return 'write';
  const v = prop_('VIEW_KEY');
  if (v && k === v) return 'view';
  if (k.indexOf('T.') === 0) {
    const t = viewToken_();
    if (t && k === t) return 'write';
  }
  return null;
}

/** ghi mốc đổi của một tệp: vào thuộc tính (bền) và cache (để "rev" trả lời nhanh, đỡ tốn hạn mức) */
function stamp_(what, at) {
  PropertiesService.getScriptProperties().setProperty('UPDATED_' + what, at);
  CacheService.getScriptCache().put('rev_' + what, at, 60);
}
/** web hỏi vài giây một lần: các tệp đổi lúc nào. Quyền được nhớ 10 phút trong cache. */
function rev_(key) {
  const cache = CacheService.getScriptCache();
  const ck = 'role_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(key)));
  if (!cache.get(ck)) {
    const who = who_(key);
    if (!who) return { ok: false, error: 'Sai mã bí mật' };
    cache.put(ck, who.role, 600);
  }
  const names = Object.keys(FILES);
  const got = cache.getAll(names.map(function (n) { return 'rev_' + n; }));
  let props = null;
  const rev = {};
  names.forEach(function (n) {
    let v = got['rev_' + n];
    if (v === undefined || v === null) {
      props = props || PropertiesService.getScriptProperties().getProperties();
      v = props['UPDATED_' + n] || '';
      cache.put('rev_' + n, v, 60);
    }
    rev[n] = v || null;
  });
  return { ok: true, rev: rev };
}

function doGet() {
  return ContentService.createTextOutput('SUNDAY báo cáo — API đang chạy. Dùng POST kèm mã bí mật.');
}

function doPost(e) {
  let req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return out_({ ok: false, error: 'Dữ liệu gửi lên không hợp lệ' });
  }
  if (req.action === 'login') {
    const q = req.payload || {};
    return out_(q.id !== undefined ? accountLogin_(q.id, q.proof) : login_(q.code)); // ID + mật khẩu, hoặc mã Authenticator
  }
  if (req.action === 'rev') return out_(rev_(req.key)); // chỉ đọc mốc, không cần khóa chung
  // API_KEY và Authenticator = quản lý. VIEW_KEY = chỉ xem. Còn lại là thẻ của tài khoản nhân viên.
  const who = who_(req.key);
  if (!who) return out_({ ok: false, error: 'Sai mã bí mật' });
  const perms = permsOf_(who.role);
  const denied = { ok: false, error: 'Tài khoản này không có quyền làm việc đó' };
  if (req.action === 'put' && !perms.manageData) return out_(denied);
  // nút "Cập nhật ngay" (moments): chạy ngoài khóa chung vì momPut_ tự khóa
  const writer = who.role !== 'view'; // link chỉ xem không kích được việc ghi
  if (req.action === 'sync') return out_(writer && perms.data ? syncNow_() : denied);
  if (req.action === 'metaSync') return out_(writer && canRead_(perms, 'marketing') ? syncMetaNow_() : denied); // tự khóa khi ghi

  const p = req.payload || {};
  if (req.action === 'get') { // đọc không cần khóa: tệp lớn đọc lâu sẽ chặn mọi lần ghi
    const name = fileName_(p.what);
    if (!name) return out_({ ok: false, error: 'Thiếu "what"' });
    if (!canRead_(perms, p.what)) return out_(denied);
    try {
      const f = file_(name, false);
      if (!f) return out_({ ok: true, data: null });
      const found = JSON.parse(f.getBlob().getDataAsString('UTF-8'));
      return out_({ ok: true, data: redact_(perms, p.what, p.what === 'marketing' ? withHistory_(found) : found) });
    } catch (err) { return out_({ ok: false, error: String(err) }); }
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000); // trong try: máy chủ bận thì trả câu báo, không trả trang lỗi
    if (req.action === 'meta') {
      const meta = { ok: true, role: who.role === 'manager' ? 'write' : who.role, perms: perms, user: who.id ? { id: who.id, name: who.name } : null };
      if (perms.data) {
        meta.sales = { updatedAt: prop_('UPDATED_sales') || null };
        meta.inv = { updatedAt: prop_('UPDATED_inv') || null };
      }
      return out_(meta);
    }
    if (req.action === 'accounts') return out_(perms.accounts ? { ok: true, accounts: accountList_() } : denied);
    if (req.action === 'accountSave') return out_(perms.accounts ? accountSave_(p, who.id) : denied);
    if (!fileName_(p.what)) return out_({ ok: false, error: 'Thiếu "what"' });
    if (req.action === 'put') {
      if (!p.data || typeof p.data !== 'object') return out_({ ok: false, error: 'Thiếu dữ liệu' });
      if (BILLS.test(p.what)) { // dựng lại được từ file Excel nên không giữ bản lùi
        file_(fileName_(p.what), true).setContent(JSON.stringify(p.data));
        return out_({ ok: true });
      }
      const f = file_(FILES[p.what], true);
      // giữ lại một bản trước đó để lỡ ghi nhầm còn lùi được
      const prevName = FILES[p.what].replace('.json', '.prev.json');
      const old = f.getBlob().getDataAsString('UTF-8');
      if (old && old !== '{}') {
        const pf = file_(prevName, true);
        pf.setContent(old);
      }
      keepCopy_(p.what, 'truoc-nhap', old, 10); // một bản mỗi ngày: nhập nhầm hai lần liền vẫn còn bản tốt
      f.setContent(JSON.stringify(p.data));
      stamp_(p.what, p.data.updatedAt || new Date().toISOString());
      return out_({ ok: true });
    }
    if (req.action === 'patch') {
      if (RECORDS.indexOf(p.what) < 0 || !p.changes || typeof p.changes !== 'object') return out_({ ok: false, error: 'Thiếu dữ liệu' });
      const f = file_(FILES[p.what], true);
      const old = f.getBlob().getDataAsString('UTF-8');
      const before = old ? JSON.parse(old) : {};
      const mine = rebase_(p.what, p.changes, p.base, before.items || {}); // đang trong khóa nên không ai chen vào giữa
      const ok = allowed_(perms, p.what, mine, before.items || {}); // chặn theo vai, xét trên bản đã gộp
      if (!ok) return out_(denied);
      const had = before.items || {};
      if (!Object.keys(ok.changes).length) return out_({ ok: true, data: redact_(perms, p.what, { v: 1, updatedAt: before.updatedAt || null, items: had }), skipped: ok.skipped }); // không ghi gì thì không đè bản lùi
      const doc = applyPatch_(before, ok.changes, new Date().toISOString());
      if (old && old !== '{}') file_(FILES[p.what].replace('.json', '.prev.json'), true).setContent(old);
      // lần ghi do nhập file hoặc xóa nhiều: giữ thêm một bản có ngày giờ, không bị lần ghi sau đè
      const removed = Object.keys(ok.changes).filter(function (id) { return ok.changes[id] === null && id in had; }).length;
      if (p.backup || removed > 20) keepCopy_(p.what, p.backup ? 'truoc-nhap' : 'truoc-xoa', old, 16);
      f.setContent(JSON.stringify(doc));
      stamp_(p.what, doc.updatedAt);
      return out_({ ok: true, data: redact_(perms, p.what, doc), skipped: ok.skipped });
    }
    return out_({ ok: false, error: 'Hành động không hỗ trợ' });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { rebase: rebase_, applyPatch: applyPatch_, fileName: fileName_ };
