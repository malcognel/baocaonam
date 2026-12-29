// Chạy: node --test tests/*.test.mjs   (dữ liệu giả, không gọi ra ngoài)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.SD = {};
const edits = require('../assets/js/daily-edits.js');
const daily = require('../assets/js/orders/model.js');
const actions = require('../assets/js/orders/actions.js');

const line = (sku, q, price) => ({ sku, name: sku + ' tên', q, price, disc: 0, gross: q * price, total: q * price, unit: price });
const fileOrder = () => ({ src: 'KiotViet', id: 'DH1', t: '2026-01-05T10:00', ch: 'Shopee', st: 'Hoàn thành', voucher: 0, lines: [line('A', 1, 100), line('B', 2, 50)] });
const start = () => ({ orders: { 'KiotViet:DH1': fileOrder() }, edits: {}, files: [] });
const data = (fail) => {
  let store = start();
  return { cached: () => store, save: async (next) => { if (fail) throw new Error('đầy bộ nhớ'); store = next; } };
};
const view = (store) => daily.orderRows(edits.apply(store.orders, store.edits));
const manualForm = () => ({ t: '2026-01-06T09:00', ch: 'Zalo', st: 'Lưu tạm', voucher: 0, lines: [{ sku: 'C', name: 'C', q: 3, price: 10, disc: 0 }] });

test('thêm đơn nhập tay rồi hoàn tác', async () => {
  const d = data();
  const { id, changes } = actions.saveChanges(d.cached(), null, manualForm(), 'T1');
  const back = await actions.commit(d, changes);
  assert.equal(id, 'T1');
  assert.equal(d.cached().orders['manual:T1'].src, daily.MANUAL);
  assert.equal(view(d.cached()).length, 2);
  await actions.commit(d, back);
  assert.deepEqual(d.cached().orders, start().orders);
});

test('sửa đơn từ file chỉ lưu phần khác, hoàn tác về như cũ', async () => {
  const d = data();
  const form = { ...fileOrder(), st: 'Đã hủy', lines: view(d.cached())[0].lines.map((l) => ({ ...l })) };
  form.lines[0].q = 5;
  const back = await actions.commit(d, actions.saveChanges(d.cached(), 'KiotViet:DH1', form, 'x').changes);
  assert.deepEqual(d.cached().edits['KiotViet:DH1'], { st: 'Đã hủy', lines: { 'A#1': { q: 5 } } });
  assert.deepEqual(d.cached().orders, start().orders);
  assert.equal(view(d.cached())[0].net, 600);
  await actions.commit(d, back);
  assert.deepEqual(d.cached().edits, {});
});

test('lưu mà không đổi gì thì không để lại chỉnh sửa', async () => {
  const d = data();
  const form = { ...fileOrder(), lines: view(d.cached())[0].lines };
  await actions.commit(d, actions.saveChanges(d.cached(), 'KiotViet:DH1', form, 'x').changes);
  assert.deepEqual(d.cached().edits, {});
});

test('xóa đơn từ file là đánh dấu, đơn nhập tay bỏ hẳn; hoàn tác lấy lại cả hai', async () => {
  const d = data();
  await actions.commit(d, actions.saveChanges(d.cached(), null, manualForm(), 'T1').changes);
  const before = structuredClone(d.cached());
  const back = await actions.commit(d, actions.removeChanges(d.cached(), view(d.cached())));
  assert.equal(view(d.cached()).length, 0);
  assert.ok(d.cached().orders['KiotViet:DH1'], 'đơn file vẫn còn để nhập lại không sống lại đơn đã xóa');
  assert.equal(d.cached().orders['manual:T1'], undefined);
  await actions.commit(d, back);
  assert.deepEqual(d.cached(), before);
});

test('bỏ chỉnh sửa lấy lại số trong file', async () => {
  const d = data();
  await actions.commit(d, { edits: { 'KiotViet:DH1': { st: 'Đã hủy' } } });
  await actions.commit(d, { edits: { 'KiotViet:DH1': null } });
  assert.equal(view(d.cached())[0].st, 'Hoàn thành');
});

test('ghi lỗi: báo lỗi và dữ liệu giữ nguyên, với mọi hành động', async () => {
  for (const changes of [
    actions.saveChanges(start(), null, manualForm(), 'T1').changes,
    actions.saveChanges(start(), 'KiotViet:DH1', { ...fileOrder(), st: 'Đã hủy', lines: [] }, 'x').changes,
    actions.removeChanges(start(), view(start())),
    { edits: { 'KiotViet:DH1': null } },
  ]) {
    const d = data(true);
    await assert.rejects(actions.commit(d, changes), /đầy bộ nhớ/);
    assert.deepEqual(d.cached(), start());
  }
});

test('ghi đơn vá lên bản đọc lại từ máy, không đè đơn tab khác vừa thêm', async () => {
  const disk = { orders: { 'manual:A': { id: 'A' }, 'manual:B': { id: 'B' } }, edits: {} };
  const stale = { orders: { 'manual:A': { id: 'A' } }, edits: {} };
  let saved = null;
  await actions.commit({ cached: () => stale, fresh: async () => disk, save: async (n) => { saved = n; } }, { orders: { 'manual:C': { id: 'C' } } });
  assert.deepStrictEqual(Object.keys(saved.orders), ['manual:A', 'manual:B', 'manual:C']);
});

