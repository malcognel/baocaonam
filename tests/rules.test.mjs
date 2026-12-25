/* Quy tắc quyền và tài khoản (apps-script/Rules.gs). Dữ liệu giả. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const R = createRequire(import.meta.url)('../apps-script/Rules.gs');
const perms = (role) => R.permsOf(role);
const PROOF = 'a'.repeat(43);

test('bảng quyền ba vai đúng như đã duyệt', () => {
  const m = perms('manager'), s = perms('sales'), k = perms('marketing');
  assert.deepEqual([m.data, m.manageData, m.accounts], [true, true, true]);
  assert.deepEqual([s.data, s.manageData, s.accounts], [false, false, false]);
  assert.deepEqual(s.pages, ['daily', 'd-products', 'd-orders', 'd-customers', 'd-import']);
  assert.deepEqual(k.pages, ['daily', 'd-products', 'd-orders', 'd-marketing', 'd-hub']);
  assert.deepEqual(['manager', 'view', 'marketing', 'sales'].map((r) => R.canRead(perms(r), 'marketing')), [true, true, true, false]);
  assert.deepEqual(s.orders, { add: true, edit: true, remove: false, export: false, import: true, pii: true });
  assert.deepEqual(k.orders, { add: false, edit: false, remove: false, export: false, import: false, pii: false });
  for (const p of [s, k]) assert.deepEqual(p.products, { edit: false, export: false, cost: false });
  assert.equal(R.permsOf('admin'), null);
});

test('vai bị ẩn cột thì không được ghi tệp đó (nên không xóa mất dữ liệu ẩn)', () => {
  for (const role of ['manager', 'sales', 'marketing', 'view']) {
    const p = perms(role);
    if (!p.orders.pii) assert.equal(R.allowed(p, 'orders', { a: {} }, {}), null, role);
    if (!p.products.cost) assert.equal(R.allowed(p, 'products', { a: {} }, {}), null, role);
  }
});

test('nhân viên không đọc được số liệu SUNDAY, moments', () => {
  for (const what of ['sales', 'inv', 'moments']) {
    assert.equal(R.canRead(perms('sales'), what), false);
    assert.equal(R.canRead(perms('marketing'), what), false);
    assert.equal(R.canRead(perms('manager'), what), true);
  }
  assert.equal(R.canRead(perms('marketing'), 'orders'), true);
});

test('marketing nhận đơn đã che người nhận; bản gốc giữ nguyên', () => {
  const doc = { v: 1, updatedAt: 'x', items: { a: { id: 'A', cust: 'Khách giả', tel: '000', addr: '', note: 'giao gấp', ch: 'Zalo' }, 'edit:a': { tel: '111' } } };
  const out = R.redact(perms('marketing'), 'orders', doc);
  assert.deepEqual(out.items.a, { id: 'A', cust: R.MASK, tel: R.MASK, addr: '', note: R.MASK, ch: 'Zalo' });
  assert.equal(out.items['edit:a'].tel, R.MASK);
  assert.equal(doc.items.a.cust, 'Khách giả');
  assert.equal(R.redact(perms('sales'), 'orders', doc), doc);
});

test('sales và marketing không nhận giá mua', () => {
  const doc = { v: 1, updatedAt: 'x', items: { p: { sku: 'S', cost: 10, price: 30, variants: [{ sku: 'S-1', cost: 11, price: 31 }] } } };
  for (const role of ['sales', 'marketing']) {
    const p = R.redact(perms(role), 'products', doc).items.p;
    assert.equal('cost' in p, false);
    assert.equal('cost' in p.variants[0], false);
    assert.equal(p.variants[0].price, 31);
  }
  assert.equal(doc.items.p.cost, 10);
});

test('sales: thêm, sửa được; xóa đơn bị bỏ qua', () => {
  const items = { 'kv|1': { id: '1' }, 'manual:T1': { id: 'T1' }, 'edit:kv|2': { del: true }, 'edit:kv|3': { note: 'a' } };
  const changes = {
    'manual:T2': { id: 'T2' }, // thêm
    'manual:T1': null, // xóa đơn nhập tay
    'edit:kv|1': { del: true }, // xóa đơn từ file
    'edit:kv|2': null, // khôi phục đơn quản lý đã xóa
    'edit:kv|3': null, // bỏ chỉnh sửa
    'edit:kv|4': { note: 'b' }, // sửa
  };
  const out = R.allowed(perms('sales'), 'orders', changes, items);
  assert.deepEqual(Object.keys(out.changes), ['manual:T2', 'edit:kv|3', 'edit:kv|4']);
  assert.equal(out.skipped, 3);
});

test('sales nhập lại file của tháng thì đơn file không còn được bỏ', () => {
  const out = R.allowed(perms('sales'), 'orders', { 'kv|1': null, 'log:t|f.xlsx': { name: 'f.xlsx' } }, { 'kv|1': {} });
  assert.equal(out.skipped, 0);
});

test('quản lý ghi được mọi thay đổi; marketing và link xem không ghi được', () => {
  const changes = { 'manual:T1': null, 'edit:a': { del: true } };
  assert.deepEqual(R.allowed(perms('manager'), 'orders', changes, {}), { changes, skipped: 0 });
  assert.equal(R.allowed(perms('marketing'), 'orders', changes, {}), null);
  assert.equal(R.allowed(perms('view'), 'orders', changes, {}), null);
  assert.equal(R.allowed(perms('sales'), 'products', { p: null }, {}), null);
  assert.equal(R.allowed(perms('manager'), 'sales', {}, {}), null);
});

test('tạo tài khoản: thành công và các lỗi nhập', () => {
  const input = { create: true, id: ' Lan.01 ', name: 'Lan', role: 'sales', proof: PROOF };
  const ok = R.planAccount(null, input, null, 'now');
  assert.deepEqual(ok.record, { id: 'lan.01', name: 'Lan', role: 'sales', active: true, ver: 1, createdAt: 'now' });
  const fail = (patch, old) => R.planAccount(old || null, Object.assign({}, input, patch), null, 'now').error;
  assert.match(fail({ id: 'a b' }), /ID gồm/);
  assert.match(fail({ name: ' ' }), /tên/);
  assert.match(fail({ role: 'view' }), /Vai/);
  assert.match(fail({ role: 'toString' }), /Vai/);
  assert.match(fail({ proof: '' }), /mật khẩu/);
  assert.match(fail({ proof: 'ngắn' }), /không hợp lệ/);
  assert.match(fail({}, ok.record), /đã có/);
  assert.match(fail({ create: false }), /Không có/);
});

test('đổi mật khẩu, vai hoặc khóa thì thẻ cũ mất hiệu lực; đổi tên thì không', () => {
  const old = { id: 'lan', name: 'Lan', role: 'sales', active: true, ver: 3, createdAt: 'c' };
  const save = (patch) => R.planAccount(old, Object.assign({ id: 'lan', name: 'Lan', role: 'sales', active: true }, patch), null, 'now').record.ver;
  assert.equal(save({ name: 'Lan Anh' }), 3);
  assert.equal(save({ proof: PROOF }), 4);
  assert.equal(save({ role: 'marketing' }), 4);
  assert.equal(save({ active: false }), 4);
});

test('không tự khóa hoặc hạ quyền tài khoản đang dùng', () => {
  const me = { id: 'sep', name: 'Sếp', role: 'manager', active: true, ver: 1, createdAt: 'c' };
  const save = (patch) => R.planAccount(me, Object.assign({}, me, patch), 'sep', 'now');
  assert.match(save({ active: false }).error, /Không tự khóa/);
  assert.match(save({ role: 'sales' }).error, /Không tự khóa/);
  assert.equal(save({ name: 'Chủ' }).error, undefined);
});

test('đọc thẻ đăng nhập', () => {
  assert.deepEqual(R.readToken('U~lan.01~2~99~sig'), { id: 'lan.01', ver: 2, exp: 99, body: 'lan.01~2~99', sig: 'sig' });
  for (const bad of ['', 'T.abc', 'U~lan~2~99', 'U~a b~1~1~s']) assert.equal(R.readToken(bad), null);
});

test('nhiều vai: quyền gộp lại, lưu theo thứ tự chuẩn, có Quản lý thì chỉ còn Quản lý', () => {
  const both = perms('sales,marketing'), sales = perms('sales');
  assert.deepEqual(both.pages, sales.pages.concat('d-marketing', 'd-hub')); // Marketing thêm trang quảng cáo
  for (const k of ['data', 'manageData', 'accounts', 'orders', 'products']) assert.deepEqual(both[k], sales[k], k);
  assert.equal(perms('marketing,manager').accounts, true);
  assert.equal(perms('sales,view'), null);
  assert.equal(perms(''), null);
  const input = { create: true, id: 'lan', name: 'Lan', proof: PROOF };
  const role = (value) => R.planAccount(null, Object.assign({ role: value }, input), null, 'now');
  assert.equal(role('marketing,sales,sales').record.role, 'sales,marketing');
  assert.equal(role('sales,manager').record.role, 'manager');
  assert.match(role('sales,view').error, /Vai/);
  assert.match(role('').error, /Vai/);
});

test('khách hàng: sales xem và sửa, không xóa; marketing không đọc được tệp', () => {
  const s = perms('sales'), k = perms('marketing');
  assert.deepEqual(s.customers, { view: true, edit: true, remove: false, export: false });
  assert.equal(R.canRead(k, 'customers'), false);
  assert.equal(R.allowed(k, 'customers', { 'kh:900000000': {} }, {}), null);
  assert.deepEqual(R.allowed(s, 'customers', { 'kh:1': null, 'kh:2': { name: 'A' } }, {}), { changes: { 'kh:2': { name: 'A' } }, skipped: 1 });
  assert.equal(R.allowed(perms('manager'), 'customers', { 'kh:1': null }, {}).skipped, 0);
  assert.equal(R.allowed(perms('view'), 'customers', { 'kh:1': {} }, {}), null);
  assert.equal(perms('sales,marketing').customers.edit, true);
});

test('mục tiêu tháng: quản lý ghi; chỉ xem và marketing đọc; sales không đọc, không ghi', () => {
  const roles = ['manager', 'view', 'marketing', 'sales'];
  assert.deepEqual(roles.map((r) => R.canRead(perms(r), 'targets')), [true, true, true, false]);
  const change = { '2026-12': { revenue: 1 } };
  assert.deepEqual(roles.map((r) => R.allowed(perms(r), 'targets', change, {}) !== null), [true, false, false, false]);
  assert.deepEqual(['manager', 'marketing', 'view', 'sales', 'sales,marketing'].map((r) => [R.canRead(perms(r), 'adtags'), R.allowed(perms(r), 'adtags', change, {}) !== null]),
    [[true, true], [true, true], [true, false], [false, false], [true, true]]);
});
