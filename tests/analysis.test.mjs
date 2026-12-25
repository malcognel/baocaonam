// Số liệu phân tích trang Doanh số Online (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const A = createRequire(import.meta.url)('../assets/js/orders/analysis.js');
const line = (key, d, net, extra) => Object.assign({ key, d, sku: 'A', q: net < 0 ? -1 : 1, gross: net, disc: 0, voucher: 0, net }, extra);
const kind = { a: 'Khách mới', b: 'Khách cũ', c: 'Khách cũ', d: 'Khách Shopee' };
const kindOf = (k) => kind[k] || '';

test('% giảm giá trên tiền hàng; % khách mới, cũ chỉ tính đơn nhận ra được khách', () => {
  const m = A.measure([line('a', '2026-12-01', 80, { gross: 100, disc: 20 }), line('b', '2026-12-01', 100), line('c', '2026-12-01', 100), line('d', '2026-12-01', 100)], kindOf);
  assert.deepEqual([m.orders, m.net, m.gross, m.off, m.aov], [4, 380, 400, 0.05, 95]);
  assert.deepEqual([m.newPct, m.oldPct], [1 / 3, 2 / 3]);
});

test('phiếu chuyển hoàn trừ tiền nhưng không tính là một đơn; không có gì thì không chia cho 0', () => {
  const m = A.measure([line('a', '2026-12-01', 100), line('x', '2026-12-02', -100, { gross: -100 })], kindOf);
  assert.deepEqual([m.orders, m.net, m.off, m.aov], [1, 0, null, 0]);
  const e = A.measure([], kindOf);
  assert.deepEqual([e.off, e.aov, e.newPct, e.oldPct], [null, null, null, null]);
});

test('gom nhóm bỏ khóa trống; top theo doanh thu; theo thứ trong tuần bắt đầu từ thứ 2', () => {
  const list = [line('a', '2026-12-06', 10), line('b', '2026-12-07', 30), line('c', '2026-12-14', 50, { sku: '' })];
  assert.deepEqual(A.group(list, (l) => l.sku).map((r) => [r.key, r.net]), [['A', 40]]);
  assert.deepEqual(A.top(A.group(list, (l) => l.d), 2).map((r) => r.key), ['2026-12-14', '2026-12-07']);
  assert.deepEqual(A.byWeekday(list).map((r) => [r.label, r.days, r.net, r.perDay]), [['Thứ 2', 2, 80, 40], ['Chủ nhật', 1, 10, 10]]);
});
