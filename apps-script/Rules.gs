/**
 * Quy tắc quyền và tài khoản: chỗ duy nhất quyết định ai được làm gì.
 * Máy chủ chặn theo bảng này; web ẩn trang và nút theo bảng máy chủ gửi về.
 * File này không gọi dịch vụ Google nên chạy được test bằng node (tests/rules.test.mjs).
 */

var ROLE_NAMES = { manager: 'Quản lý', sales: 'Sales', marketing: 'Marketing' };
var STAFF_PAGES = ['daily', 'd-products', 'd-orders'];
var PII = ['cust', 'tel', 'addr', 'note']; // người nhận, điện thoại, địa chỉ; ghi chú hay chép lại cả ba
var MASK = '•••';

/** role: 'manager' | 'sales' | 'marketing' | 'view' (link chỉ xem). Vai lạ trả null */
function permsOf_(role) {
  var boss = role === 'manager';
  var view = role === 'view';
  var sales = role === 'sales';
  if (!boss && !view && !sales && role !== 'marketing') return null;
  return {
    role: role,
    pages: boss || view ? null : STAFF_PAGES.concat(sales ? ['d-import'] : []), // null = mọi trang
    data: boss || view, // SUNDAY, moments, Tổng quan chung
    manageData: boss, // trang Dữ liệu & Import, ghi đè cả tệp
    accounts: boss,
    orders: { add: boss || sales, edit: boss || sales, remove: boss, export: boss || view, import: boss || sales, pii: role !== 'marketing' },
    products: { edit: boss, export: boss || view, cost: boss || view },
  };
}

function canRead_(perms, what) {
  return what === 'orders' || what === 'products' || perms.data;
}

function copyWithout_(obj, key) {
  var out = Object.assign({}, obj);
  delete out[key];
  return out;
}
function maskOrder_(record) {
  var out = Object.assign({}, record);
  PII.forEach(function (k) { if (out[k]) out[k] = MASK; });
  return out;
}
function dropCost_(product) {
  var out = copyWithout_(product, 'cost');
  if (out.variants) out.variants = out.variants.map(function (v) { return copyWithout_(v, 'cost'); });
  return out;
}

/** bỏ phần vai này không được thấy khỏi tệp bản ghi. Trả bản mới, không sửa bản gốc */
function redact_(perms, what, doc) {
  var clean = what === 'orders' && !perms.orders.pii ? maskOrder_ : what === 'products' && !perms.products.cost ? dropCost_ : null;
  if (!clean || !doc || !doc.items) return doc;
  var items = {};
  Object.keys(doc.items).forEach(function (id) { items[id] = clean(doc.items[id]); });
  return { v: doc.v, updatedAt: doc.updatedAt, items: items };
}

/**
 * Vai không được xóa đơn mà có quyền thêm, sửa, nhập file.
 * id: khóa đơn, "edit:<khóa>" (chỉnh sửa đơn từ file) hoặc "log:…" (nhật ký nhập file).
 */
function orderChangeOk_(p, id, next, old) {
  if (p.remove) return true;
  if (id.indexOf('edit:') === 0) return !!(next && next.del) === !!(old && old.del); // không xóa, không khôi phục đơn đã xóa
  if (next !== null) return true;
  return p.import && id.indexOf('manual:') !== 0; // nhập lại file của tháng thì đơn không còn trong file được bỏ
}

/** phần thay đổi được phép ghi: { changes, skipped }. null = vai này không ghi được tệp đó */
function allowed_(perms, what, changes, items) {
  if (what === 'products') return perms.products.edit ? { changes: changes, skipped: 0 } : null;
  var p = perms.orders;
  if (what !== 'orders' || !(p.add || p.edit || p.import)) return null;
  var out = {};
  var skipped = 0;
  Object.keys(changes).forEach(function (id) {
    if (orderChangeOk_(p, id, changes[id], items[id])) out[id] = changes[id];
    else skipped++;
  });
  return { changes: out, skipped: skipped };
}

/* ---------- tài khoản ---------- */
function cleanId_(id) {
  var out = String(id || '').trim().toLowerCase();
  return /^[a-z0-9._-]{3,20}$/.test(out) ? out : null;
}
function publicAccount_(a) {
  return { id: a.id, name: a.name, role: a.role, active: a.active, createdAt: a.createdAt };
}

/**
 * input: { create, id, name, role, active, proof? }; meId: tài khoản đang thao tác (null nếu vào bằng mã Authenticator).
 * Trả { error } hoặc { record, proof }. ver tăng thì thẻ đăng nhập cũ mất hiệu lực.
 */
function planAccount_(old, input, meId, now) {
  var id = cleanId_(input.id);
  if (!id) return { error: 'ID gồm 3–20 ký tự: chữ không dấu, số, dấu . _ -' };
  if (input.create && old) return { error: 'ID này đã có' };
  if (!input.create && !old) return { error: 'Không có tài khoản này' };
  var name = String(input.name || '').trim().slice(0, 60);
  if (!name) return { error: 'Chưa nhập tên' };
  if (!ROLE_NAMES.hasOwnProperty(input.role)) return { error: 'Vai không hợp lệ' };
  var proof = input.proof || null;
  if (proof && !/^[A-Za-z0-9_-]{43}$/.test(proof)) return { error: 'Mật khẩu gửi lên không hợp lệ' };
  if (!old && !proof) return { error: 'Chưa đặt mật khẩu' };
  var active = input.active !== false;
  if (id === meId && (!active || input.role !== 'manager')) return { error: 'Không tự khóa hoặc hạ quyền tài khoản đang dùng' };
  var changed = !!old && (!!proof || old.role !== input.role || old.active !== active);
  return {
    record: { id: id, name: name, role: input.role, active: active, ver: old ? old.ver + (changed ? 1 : 0) : 1, createdAt: old ? old.createdAt : now },
    proof: proof,
  };
}

/** thẻ đăng nhập "U~id~ver~hạn~chữ ký" */
function readToken_(key) {
  var p = String(key || '').split('~');
  if (p.length !== 5 || p[0] !== 'U' || !cleanId_(p[1])) return null;
  return { id: p[1], ver: Number(p[2]), exp: Number(p[3]), body: p.slice(1, 4).join('~'), sig: p[4] };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ROLE_NAMES: ROLE_NAMES, MASK: MASK, permsOf: permsOf_, canRead: canRead_, redact: redact_, allowed: allowed_, cleanId: cleanId_, publicAccount: publicAccount_, planAccount: planAccount_, readToken: readToken_ };
}
