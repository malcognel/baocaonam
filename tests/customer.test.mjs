// Phân loại khách (dữ liệu giả, không gọi ra ngoài)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.SD = globalThis.SD || {};
const edits = require('../assets/js/daily-edits.js');
require('../assets/js/orders/model.js');
const customer = require('../assets/js/orders/customer.js');

const row = (key, t, tel, extra) => ({ key, t, tel, st: 'Hoàn thành', ...extra });
const rows = [
  row('a', '2026-12-01T09:00', '0900000001'),
  row('b', '2026-12-05T09:00', '+84 900 000 001'),
  row('c', '2026-12-09T09:00', '900000001'),
  row('d', '2026-12-02T09:00', '0900000002', { st: 'Đã hủy' }),
  row('e', '2026-12-03T09:00', '0900000002'),
  row('f', '2026-12-04T09:00', '(+84)9*****12'),
  row('g', '2026-12-04T09:00', ''),
];

test('đơn đầu là khách mới, các đơn sau là khách cũ; đơn hủy không tính', () => {
  const kindOf = customer.classifier(rows);
  assert.deepEqual(rows.map(kindOf), ['Khách mới', 'Khách cũ', 'Khách cũ', 'Khách mới', 'Khách mới', 'Khách Shopee', '']);
});

test('chọn tay được ưu tiên; số bị ẩn theo quyền thì không đoán', () => {
  const kindOf = customer.classifier(rows);
  assert.equal(kindOf({ ...rows[0], ck: 'Khách cũ' }), 'Khách cũ');
  assert.equal(kindOf(row('h', '2026-12-10T09:00', '•••')), '');
});

test('Kiểm tra: đơn mới chưa lưu đếm được các đơn trước đó', () => {
  assert.deepEqual(customer.check(rows, { key: null, t: '2026-12-20T09:00', tel: '0900000001' }), { kind: 'Khách cũ', count: 3, last: '2026-12-09T09:00' });
  assert.deepEqual(customer.check(rows, { key: 'a', t: rows[0].t, tel: rows[0].tel }), { kind: 'Khách mới', count: 0, last: '' });
});

test('chọn tay trên đơn từ file được lưu và áp lại', () => {
  const base = { t: '2026-12-01T09:00', tel: '0900000001', lines: [] };
  const entry = edits.diff(base, { ...base, ck: 'Khách cũ', lines: [] });
  assert.deepEqual(entry, { ck: 'Khách cũ' });
  assert.equal(edits.apply({ x: base }, { x: entry }).x.ck, 'Khách cũ');
});
