// Lưu từ màn hình cũ không được đè thay đổi của tab khác; đơn gõ tay của máy mới đồng bộ lần đầu không bị bỏ
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const S = require('../assets/js/daily-sync.js');
globalThis.SD = Object.assign(globalThis.SD || {}, { daily: { rebase: S.rebase, MANUAL: 'Nhập tay' } });
const A = require('../assets/js/orders/actions.js');

const data = (now) => ({ fresh: async () => now, save: async (next) => { data.saved = next; } });

test('sửa trạng thái trên màn hình cũ giữ ghi chú tab khác vừa thêm', async () => {
  const seen = { orders: {}, edits: {} };
  const now = { orders: {}, edits: { k: { note: 'gọi trước' } } };
  await A.commit(data(now), { edits: { k: { st: 'Hoàn thành' } } }, seen);
  assert.deepEqual(data.saved.edits.k, { note: 'gọi trước', st: 'Hoàn thành' });
});

test('trả ô mình thấy về như file: chỉ bỏ ô đó; không còn ô nào thì bỏ cả mục', async () => {
  const seen = { orders: {}, edits: { k: { st: 'x' }, m: { st: 'x' } } };
  const now = { orders: {}, edits: { k: { st: 'x', note: 'n' }, m: { st: 'x' } } };
  await A.commit(data(now), { edits: { k: null, m: null } }, seen);
  assert.deepEqual(data.saved.edits, { k: { note: 'n' } });
});

test('đơn gõ tay sửa từ màn hình cũ: chỉ ô đã đổi đè lên', async () => {
  const seen = { orders: { 'manual:1': { note: '', st: 'mới' } }, edits: {} };
  const now = { orders: { 'manual:1': { note: 'gói quà', st: 'mới' } }, edits: {} };
  await A.commit(data(now), { orders: { 'manual:1': { note: '', st: 'xong' } } }, seen);
  assert.deepEqual(data.saved.orders['manual:1'], { note: 'gói quà', st: 'xong' });
});

test('máy đồng bộ lần đầu: đơn gõ tay luôn đưa lên, đơn từ file của tháng Drive đã có thì không', () => {
  const o = { src: 'Nhập tay', t: '2026-12-30T10:00' };
  const local = { 'manual:2': o, 'kv:9': { src: 'KiotViet', t: '2026-12-01T10:00' } };
  const server = { 'manual:1': o, 'kv:1': { src: 'KiotViet', t: '2026-12-02T10:00' } };
  assert.deepEqual(Object.keys(S.firstChanges(local, server)), ['manual:2']);
});

test('khách chưa có hồ sơ, sửa hai ô liền: ô đầu không bị ô sau trả về cũ', () => {
  const C = require('../assets/js/customers/model.js');
  const server = require('../apps-script/Code.gs');
  const row = { phone: '0900000000', name: 'A', source: 'Zalo', addresses: [], fields: [], tags: [] };
  const seen = { items: {} };
  const one = C.change('0900000000', { ...row, source: 'Shopee' }, seen, row, '2026-12-30T01:00:00Z');
  const two = C.change('0900000000', { ...row, email: 'a@b.test' }, seen, row, '2026-12-30T01:00:01Z');
  const items = server.applyPatch(null, server.rebase('customers', one.changes, one.base, {}), 'x').items;
  const merged = Object.values(server.rebase('customers', two.changes, two.base, items))[0];
  assert.deepEqual([merged.source, merged.email], ['Shopee', 'a@b.test']);
});
