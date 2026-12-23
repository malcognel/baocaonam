/* Đăng nhập, tài khoản, ẩn trang theo vai và phiên đăng nhập trên máy. Máy chủ giả, dữ liệu giả. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const R = require('../apps-script/Rules.gs');
const perms = require('../assets/js/accounts/perms.js');
const api = require('../assets/js/accounts/api.js');
const session = require('../assets/js/accounts/session.js');
const SD = globalThis.SD;

/* máy chủ giả: ghi lại những gì web gửi, trả lời theo reply() */
function fake(reply, settings = {}) {
  const sent = [];
  const log = [];
  let saved = Object.assign({ cloudUrl: 'u', cloudKey: 'k' }, settings);
  SD.data = {
    getSettings: () => Object.assign({}, saved),
    setSettings: (s) => { saved = s; },
    cloudCall: async (url, key, action, payload) => { sent.push({ key, action, payload }); return reply(action, payload); },
    resetLocal: async () => { log.push('xóa bản lưu'); },
    saveOrders: async () => {},
  };
  SD.session.reload = () => log.push('tải lại');
  return { sent, log, settings: () => saved };
}

test('đăng nhập: gửi ID đã chuẩn hóa và proof, không gửi mật khẩu', async () => {
  const f = fake(() => ({ ok: true, token: 't', role: 'sales' }));
  const r = await api.login(' Lan ', 'mat-khau-gia');
  assert.equal(r.role, 'sales');
  const { key, payload } = f.sent[0];
  assert.equal(key, '');
  assert.equal(payload.id, 'lan');
  assert.match(payload.proof, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(JSON.stringify(f.sent).includes('mat-khau-gia'), false);
  assert.equal(payload.proof, await api.proof('LAN', 'mat-khau-gia'));
  assert.notEqual(payload.proof, await api.proof('hoa', 'mat-khau-gia'));
});

test('đăng nhập sai thì báo đúng lỗi; máy chủ bản cũ thì nói chưa cập nhật', async () => {
  fake(() => { throw new Error('ID hoặc mật khẩu không đúng'); });
  await assert.rejects(api.login('lan', 'x'), /không đúng/);
  fake(() => { throw new Error('Mã xác thực không đúng'); });
  await assert.rejects(api.login('lan', 'x'), /chưa được cập nhật/);
  await assert.rejects(api.loginCode('000000'), /Mã xác thực/);
  fake(() => { throw new Error('Thiếu "what"'); });
  await assert.rejects(api.list(), /chưa được cập nhật/);
});

test('danh sách và lưu tài khoản: thành công và thất bại', async () => {
  const f = fake(() => ({ ok: true, accounts: [{ id: 'lan' }] }));
  assert.deepEqual(await api.list(), [{ id: 'lan' }]);
  await api.save({ create: true, id: 'Lan', name: 'Lan', role: 'sales', active: true }, 'mat-khau-gia');
  assert.equal(f.sent[1].action, 'accountSave');
  assert.equal(f.sent[1].key, 'k');
  assert.equal(f.sent[1].payload.id, 'lan');
  assert.ok(f.sent[1].payload.proof);
  await api.save({ id: 'lan', name: 'Lan', role: 'sales', active: false }, '');
  assert.equal('proof' in f.sent[2].payload, false);
  fake(() => { throw new Error('ID này đã có'); });
  await assert.rejects(api.save({ create: true, id: 'lan' }, 'mat-khau-gia'), /đã có/);
});

test('menu theo vai', () => {
  const routes = [{ id: 'total' }, { line: true }, { id: 'daily' }, { id: 'd-products' }, { id: 'd-orders' }, { id: 'd-import' }, { sep: 'Hệ thống' }, { id: 'data' }, { id: 'accounts' }];
  const names = (role) => perms.menu(R.permsOf(role), routes).map((r) => r.id || r.sep || '-');
  assert.deepEqual(names('manager'), ['total', '-', 'daily', 'd-products', 'd-orders', 'd-import', 'Hệ thống', 'data', 'accounts']);
  assert.deepEqual(names('sales'), ['daily', 'd-products', 'd-orders', 'd-import']);
  assert.deepEqual(names('marketing'), ['daily', 'd-products', 'd-orders']);
  assert.deepEqual(names('view'), ['total', '-', 'daily', 'd-products', 'd-orders']);
  assert.equal(perms.home(R.permsOf('sales')), 'daily');
  assert.equal(perms.home(R.permsOf('manager')), 'total');
});

test('máy chủ bản cũ không gửi bảng quyền: write đủ quyền như quản lý, view chỉ xem; vai nhân viên ít nhất', () => {
  const same = (role, server) => {
    const local = perms.of(role), theirs = R.permsOf(server);
    for (const k of ['data', 'manageData', 'accounts', 'orders', 'products']) assert.deepEqual(local[k], theirs[k], `${role}.${k}`);
  };
  same('write', 'manager');
  same('view', 'view');
  assert.equal(perms.of('marketing').products.cost, false);
  assert.equal(perms.of('sales').orders.add, false);
  assert.deepEqual(perms.of('sales', R.permsOf('sales')), R.permsOf('sales'));
});

test('đổi người thì xóa bản lưu tạm; cùng người đăng nhập lại thì giữ', async () => {
  let f = fake(() => ({}), { cloudOwner: 'manager' });
  await session.signIn('t', 'sales', 'acc:lan');
  assert.deepEqual(f.log, ['xóa bản lưu', 'tải lại']);
  assert.equal(f.settings().cloudOwner, 'acc:lan');
  f = fake(() => ({}), { cloudOwner: 'acc:lan', cloudPerms: { old: true } });
  await session.signIn('t2', 'sales', 'acc:lan');
  assert.deepEqual(f.log, ['tải lại']);
  assert.equal(f.settings().cloudPerms, null);
  f = fake(() => ({})); // máy chưa từng ghi chủ, quản lý đăng nhập lại
  await session.signIn('t3', 'write', 'manager');
  assert.deepEqual(f.log, ['tải lại']);
});

test('meta của máy chủ đổi quyền thì báo vẽ lại, y như cũ thì không', () => {
  const f = fake(() => ({}));
  const S = {};
  const meta = { role: 'sales', perms: R.permsOf('sales'), user: { id: 'lan', name: 'Lan' } };
  assert.equal(session.apply(S, meta), true);
  assert.equal(S.perms.orders.remove, false);
  assert.equal(f.settings().cloudUser.name, 'Lan');
  assert.equal(session.apply(S, meta), false);
  assert.equal(session.apply(S, {}), false);
});

test('bật tắt vai: chọn được nhiều, Quản lý đứng một mình', () => {
  assert.equal(perms.toggleRole('sales', 'marketing'), 'sales,marketing');
  assert.equal(perms.toggleRole('marketing', 'sales'), 'sales,marketing');
  assert.equal(perms.toggleRole('sales,marketing', 'sales'), 'marketing');
  assert.equal(perms.toggleRole('sales,marketing', 'manager'), 'manager');
  assert.equal(perms.toggleRole('manager', 'sales'), 'sales');
  assert.equal(perms.toggleRole('sales', 'sales'), '');
  assert.equal(perms.roleName('sales,marketing'), 'Sales, Marketing');
  assert.equal(perms.of('sales,marketing').accounts, false);
});
