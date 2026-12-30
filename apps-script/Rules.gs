/**
 * Quy tắc quyền và tài khoản: chỗ duy nhất quyết định ai được làm gì.
 * Máy chủ chặn theo bảng này; web ẩn trang và nút theo bảng máy chủ gửi về.
 * File này không gọi dịch vụ Google nên chạy được test bằng node (tests/rules.test.mjs).
 */

var ROLE_NAMES = { manager: 'Quản lý', sales: 'Sales', marketing: 'Marketing' };
var STAFF_PAGES = ['daily', 'd-products', 'd-orders'];
var PII = ['cust', 'tel', 'addr', 'note']; // người nhận, điện thoại, địa chỉ; ghi chú hay chép lại cả ba
var MASK = '•••';

/** vai ghép "sales,marketing" → ['sales', 'marketing'] theo thứ tự chuẩn, có Quản lý thì chỉ còn Quản lý. Có vai lạ hoặc trống: null */
function rolesOf_(role) {
  var known = Object.keys(ROLE_NAMES);
  var list = String(role || '').split(',');
  if (!list.every(function (r) { return known.indexOf(r) >= 0; })) return null;
  if (list.indexOf('manager') >= 0) return ['manager'];
  return known.filter(function (r) { return list.indexOf(r) >= 0; });
}

/** gộp quyền hai vai: vai nào cho thì được. pages null = mọi trang */
function union_(a, b) {
  if (a === null || b === null) return null;
  if (typeof a === 'boolean') return a || b;
  if (Array.isArray(a)) return a.concat(b.filter(function (x) { return a.indexOf(x) < 0; }));
  var out = {};
  Object.keys(a).forEach(function (k) { out[k] = union_(a[k], b[k]); });
  return out;
}

/** role: vai, hoặc nhiều vai cách nhau dấu phẩy, hoặc 'view' (link chỉ xem). Vai lạ trả null */
function permsOf_(role) {
  var roles = role === 'view' ? ['view'] : rolesOf_(role);
  if (!roles) return null;
  var out = roles.map(oneRole_).reduce(function (a, b) {
    return {
      pages: union_(a.pages, b.pages), data: union_(a.data, b.data), manageData: union_(a.manageData, b.manageData),
      accounts: union_(a.accounts, b.accounts), orders: union_(a.orders, b.orders), products: union_(a.products, b.products),
      customers: union_(a.customers, b.customers),
    };
  });
  return Object.assign({ role: role }, out);
}

function oneRole_(role) {
  var boss = role === 'manager';
  var view = role === 'view';
  var sales = role === 'sales';
  return {
    pages: boss || view ? null : STAFF_PAGES.concat(sales ? ['d-customers', 'd-import'] : [], role === 'marketing' ? ['d-marketing', 'd-hub'] : []), // null = mọi trang
    data: boss || view, // SUNDAY, moments, Tổng quan chung
    manageData: boss, // trang Dữ liệu & Import, ghi đè cả tệp
    accounts: boss,
    orders: { add: boss || sales, edit: boss || sales, remove: boss, export: boss || view, import: boss || sales, pii: role !== 'marketing' },
    products: { edit: boss, export: boss || view, cost: boss || view },
    // hồ sơ khách ghi theo số điện thoại nên che từng ô không đủ: không được xem người nhận thì không nhận tệp này
    customers: { view: role !== 'marketing', edit: boss || sales, remove: boss, export: boss || view },
  };
}

function canRead_(perms, what) {
  if (what === 'customers') return perms.customers.view;
  if (what === 'marketing') return perms.data || perms.pages.indexOf('d-marketing') >= 0;
  if (what === 'targets') return !perms.pages || perms.pages.indexOf('d-hub') >= 0; // mục tiêu tháng của Executive Ads Hub
  if (what === 'adtags') return canRead_(perms, 'marketing'); // sản phẩm gắn tay cho bài quảng cáo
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
  Object.keys(doc.items).forEach(function (id) {
    var shared = what === 'orders' && /^edit:(promo|voucher|sale):/.test(id); // khai báo khuyến mãi, không có thông tin khách
    items[id] = shared ? doc.items[id] : clean(doc.items[id]);
  });
  return { v: doc.v, updatedAt: doc.updatedAt, items: items };
}

/**
 * Vai không được xóa đơn mà có quyền thêm, sửa, nhập file.
 * id: khóa đơn, "edit:<khóa>" (chỉnh sửa đơn từ file) hoặc "log:…" (nhật ký nhập file).
 */
function orderChangeOk_(p, id, next, old) {
  if (p.remove) return true;
  // nhật ký nhập file: chỉ gỡ được lần nhập trong ngày (Hoàn tác)
  if (next === null && id.indexOf('log:') === 0) return p.import && Date.now() - Date.parse(id.slice(4).split('|')[0]) < 86400000;
  if (id.indexOf('edit:') === 0) return !!(next && next.del) === !!(old && old.del); // không xóa, không khôi phục đơn đã xóa
  if (next !== null) return true;
  return p.import && id.indexOf('manual:') !== 0; // nhập lại file của tháng thì đơn không còn trong file được bỏ
}

/** phần thay đổi được phép ghi: { changes, skipped }. null = vai này không ghi được tệp đó */
function allowed_(perms, what, changes, items) {
  if (what === 'products') return perms.products.edit ? { changes: changes, skipped: 0 } : null;
  if (what === 'customers') {
    if (!perms.customers.edit) return null;
    var kept = {};
    var dropped = 0;
    Object.keys(changes).forEach(function (id) {
      if (changes[id] !== null || perms.customers.remove) kept[id] = changes[id]; // không được xóa thì bỏ lệnh xóa
      else dropped++;
    });
    return { changes: kept, skipped: dropped };
  }
  if (what === 'targets') return perms.manageData ? { changes: changes, skipped: 0 } : null;
  if (what === 'adtags') { // Quản lý và Marketing (pages null của link chỉ xem không tính)
    return perms.manageData || (!!perms.pages && perms.pages.indexOf('d-marketing') >= 0) ? { changes: changes, skipped: 0 } : null;
  }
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
  var roles = rolesOf_(input.role);
  if (!roles) return { error: 'Vai không hợp lệ' };
  var role = roles.join(',');
  var proof = input.proof || null;
  if (proof && !/^[A-Za-z0-9_-]{43}$/.test(proof)) return { error: 'Mật khẩu gửi lên không hợp lệ' };
  if (!old && !proof) return { error: 'Chưa đặt mật khẩu' };
  var active = input.active !== false;
  if (id === meId && (!active || role !== 'manager')) return { error: 'Không tự khóa hoặc hạ quyền tài khoản đang dùng' };
  var changed = !!old && (!!proof || old.role !== role || old.active !== active);
  return {
    record: { id: id, name: name, role: role, active: active, ver: old ? old.ver + (changed ? 1 : 0) : 1, createdAt: old ? old.createdAt : now },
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
