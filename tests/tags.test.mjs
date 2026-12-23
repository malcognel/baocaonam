// Tag đơn hàng (dữ liệu giả, không gọi ra ngoài)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
globalThis.SD = globalThis.SD || {};
const edits = require('../assets/js/daily-edits.js');
const daily = require('../assets/js/orders/model.js');
const actions = require('../assets/js/orders/actions.js');
const tags = require('../assets/js/orders/tags-model.js');
const sync = require('../assets/js/daily-sync.js');
const rules = { exports: {} };
new Function('module', readFileSync(new URL('../apps-script/Rules.gs', import.meta.url), 'utf8'))(rules);
const { permsOf, allowed } = rules.exports;

const KEY = 'KiotViet:DH1';
const order = () => ({ src: 'KiotViet', id: 'DH1', t: '2026-01-05T10:00', ch: 'Shopee', st: 'Hoàn thành', voucher: 0, lines: [{ sku: 'A', name: 'A', q: 1, price: 100, disc: 0, gross: 100, total: 100, unit: 100 }] });
const data = () => {
  let store = { orders: { [KEY]: order() }, edits: {}, files: [] };
  return { cached: () => store, save: async (next) => { store = next; } };
};

test('tạo, sửa, gắn, xóa tag; hoàn tác xóa thì đơn có lại tag', async () => {
  const d = data();
  await actions.commit(d, tags.saveChanges('a', ' Gấp ', '#e11d48'));
  await actions.commit(d, tags.assignChanges(KEY, ['a']));
  await actions.commit(d, tags.saveChanges('a', 'Rất gấp', 'xanh'));
  assert.deepEqual(tags.of(d.cached().edits, KEY), [{ id: 'a', name: 'Rất gấp', color: '#64748b' }]);
  const back = await actions.commit(d, tags.removeChanges('a'));
  assert.deepEqual(tags.of(d.cached().edits, KEY), []);
  await actions.commit(d, back);
  assert.equal(tags.of(d.cached().edits, KEY).length, 1);
  await actions.commit(d, tags.assignChanges(KEY, []));
  assert.equal(d.cached().edits['tags:' + KEY], undefined);
});

test('gắn tag không làm đơn thành "đã sửa", qua đồng bộ vẫn còn', async () => {
  const d = data();
  await actions.commit(d, tags.saveChanges('a', 'Gấp', '#e11d48'));
  await actions.commit(d, tags.assignChanges(KEY, ['a']));
  const store = d.cached();
  assert.equal(daily.orderRows(edits.apply(store.orders, store.edits))[0].edited, false);
  const after = sync.fromItems(sync.toItems(store));
  assert.deepEqual(after.edits, store.edits);
  assert.deepEqual(Object.keys(after.orders), [KEY]);
});

test('đơn nhập tay sửa lại không lưu kèm tag vào đơn', () => {
  const form = { t: '2026-01-06T09:00', ch: 'Zalo', st: 'Lưu tạm', voucher: 0, tags: [{ id: 'a' }], lines: [{ sku: 'C', name: 'C', q: 1, price: 10, disc: 0 }] };
  const { changes } = actions.saveChanges(data().cached(), null, form, 'T1');
  assert.equal('tags' in changes.orders['manual:T1'], false);
});

test('tên tag trống hoặc trùng thì báo lỗi', () => {
  const all = [{ id: 'a', name: 'Gấp' }];
  assert.ok(tags.nameError('  ', all));
  assert.ok(tags.nameError('gấp', all));
  assert.equal(tags.nameError('Gấp', all, 'a'), '');
});

test('máy chủ: Sales ghi và xóa được tag, Marketing không ghi được', () => {
  const changes = { 'edit:tag:a': null, ['edit:tags:' + KEY]: { ids: ['a'] } };
  const items = { 'edit:tag:a': { name: 'Gấp', color: '#e11d48' } };
  assert.deepEqual(allowed(permsOf('sales'), 'orders', changes, items), { changes, skipped: 0 });
  assert.equal(allowed(permsOf('marketing'), 'orders', changes, items), null);
});
