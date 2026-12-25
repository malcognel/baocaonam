/* Nhập lại file tháng (01 → nay) không được làm mất thao tác đã làm trên web: tag, sửa đơn, đơn nhập tay. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const need = createRequire(import.meta.url);
const edits = need('../assets/js/daily-edits.js');
const Y = need('../assets/js/orders/model.js');
const S = need('../assets/js/daily-sync.js');

const order = (id, t, st = 'Hoàn thành') => ({ src: 'KiotViet', id, t, st, ch: 'Shopee', voucher: 0, lines: [{ sku: 'A', name: 'A', q: 1, price: 100, disc: 0, total: 100 }] });
const file = (...list) => ({ src: 'KiotViet', orders: Object.fromEntries(list.map((o) => ['KiotViet:' + o.id, o])) });

const before = {
  orders: { 'KiotViet:1': order('1', '2026-12-01T10:00'), 'Nhập tay:9': Object.assign(order('9', '2026-12-02T10:00'), { src: 'Nhập tay' }) },
  edits: { 'tag:t1': { name: 'Gấp' }, 'tags:KiotViet:1': { ids: ['t1'] }, 'KiotViet:1': { note: 'gọi lại', st: 'Chờ giao hàng' } },
  files: [], updatedAt: 'a',
};
const next = () => Y.plan(before.orders, [{ res: file(order('1', '2026-12-01T10:00'), order('2', '2026-12-26T09:00')), include: true }], before.edits).next;

test('nhập file dài hơn: tag, sửa tay, đơn nhập tay còn nguyên', () => {
  const orders = next();
  assert.deepEqual(Object.keys(orders).sort(), ['KiotViet:1', 'KiotViet:2', 'Nhập tay:9']);
  const shown = edits.apply(orders, before.edits)['KiotViet:1'];
  assert.equal(shown.note, 'gọi lại');
  assert.equal(shown.st, 'Chờ giao hàng');
  assert.deepEqual(before.edits['tags:KiotViet:1'], { ids: ['t1'] });
});

test('hoàn tác lần nhập: chỉ trả lại phần file đã đổi, giữ tag và đơn gõ sau đó', () => {
  const after = { orders: next(), edits: before.edits, files: [{ at: 'x', name: 'f.xlsx' }], updatedAt: 'b' };
  const current = {
    orders: Object.assign({}, after.orders, { 'Nhập tay:10': order('10', '2026-12-26T11:00') }),
    edits: Object.assign({}, after.edits, { 'tags:Nhập tay:10': { ids: ['t1'] } }),
    files: after.files, updatedAt: 'c',
  };
  const back = S.revert(current, before, after);
  assert.deepEqual(Object.keys(back.orders).sort(), ['KiotViet:1', 'Nhập tay:10', 'Nhập tay:9']);
  assert.deepEqual(back.edits['tags:Nhập tay:10'], { ids: ['t1'] });
  assert.equal(back.files.length, 0);
});
