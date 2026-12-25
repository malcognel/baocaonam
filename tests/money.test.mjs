// Tiền đơn hàng: thu khác, chuyển hoàn, thất bại (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../assets/js/daily-edits.js');
const Y = require('../assets/js/orders/model.js');

const line = (q, total) => ({ sku: 'A', name: 'Hàng A', q, price: 100, gross: total, disc: 0, total, unit: 100 });

test('thu khác cộng vào tổng đơn và chia vào doanh thu từng dòng', () => {
  const orders = { k: { id: '1', src: 'KiotViet', t: '2026-12-01T09:00', st: 'Hoàn thành', voucher: 30, other: 15, lines: [line(1, 100), line(2, 200)] } };
  assert.equal(Y.orderRows(orders).find((r) => r.key === 'k').net, 285);
  assert.equal(Y.flatten(orders, {}).reduce((a, l) => a + l.net, 0), 285);
});

test('đọc cột Thu khác của KiotViet', () => {
  const head = ['Mã đặt hàng', 'Thời gian', 'Đối tác giao hàng', 'Mã hàng', 'Tên hàng', 'Số lượng', 'Đơn giá', 'Giảm giá', 'Giá bán', 'Thành tiền', 'Thu khác'];
  const res = Y.parse([head, ['D1', '01/12/2026 09:00', 'SHOPEE', 'A', 'Hàng A', 1, 100, 0, 100, 100, 7]]);
  assert.equal(res.orders['KiotViet:D1'].other, 7);
});

test('đơn thất bại, đã hủy bị bỏ; phiếu chuyển hoàn số âm vẫn trừ; đơn số dương đã chuyển hoàn bị bỏ', () => {
  assert.equal(Y.dropped({ st: 'Thất bại', q: 1 }), true);
  assert.equal(Y.dropped({ st: 'Đã hủy', q: 1 }), true);
  assert.equal(Y.dropped({ st: 'Đã chuyển hoàn', q: -1 }), false);
  assert.equal(Y.dropped({ st: 'Đã chuyển hoàn', q: 1 }), true);
  assert.equal(Y.dropped({ st: 'Chờ thu COD', q: 1 }), false);
});
