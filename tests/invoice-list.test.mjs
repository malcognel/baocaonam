// Bảng kê hóa đơn mshopkeeper: điền phí giao và ngày hóa đơn (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const need = createRequire(import.meta.url);
need('../assets/js/daily-edits.js');
need('../assets/js/orders/model.js');
const L = need('../assets/js/orders/invoice-list.js');

const top = ['Ngày', 'Giờ', 'Số hóa đơn', 'Trạng thái', 'Doanh thu', null];
const sub = [null, null, null, null, 'Tiền hàng\n(3)', 'Tiền phí\n(4)'];
const row = (id, day, st, fee) => [day + ' 15:30', day + ' 15:30', id, st, 100, fee];
const order = (t, extra) => Object.assign({ src: 'mshopkeeper', id: 'A', t, st: 'Hoàn thành', voucher: 0, lines: [{ sku: 'S', q: 1, total: 100 }] }, extra);
const list = L.read([['Bảng kê'], top, sub, row('A', '02/12/2026', 'Hoàn thành', 25), [null, null, null, null, 100, 25]]);

test('đọc tiêu đề hai tầng, bỏ dòng tổng', () => {
  assert.deepEqual(list, [{ id: 'A', t: '2026-12-02T15:30', fee: 25, st: 'Hoàn thành' }]);
});

test('file khác loại thì trả null', () => {
  assert.equal(L.read([['Ngày', 'Số HĐ', 'Mã SKU']]), null);
});

test('điền phí và ngày hóa đơn, tính đơn chuyển tháng', () => {
  const orders = { 'mshopkeeper:A': order('2026-11-30T09:00') };
  const p = L.plan(orders, {}, list);
  assert.deepEqual(p.changes, { 'mshopkeeper:A': { other: 25, t: '2026-12-02T15:30' } });
  assert.deepEqual([p.fee, p.feeSum, p.date, p.moved, p.movedSum], [1, 25, 1, 1, 125]);
});

test('không đè thu khác đã có, không đè ô đã sửa, giữ phần sửa cũ', () => {
  const orders = { 'mshopkeeper:A': order('2026-11-30T09:00', { other: 7 }) };
  assert.deepEqual(L.plan(orders, {}, list).changes, { 'mshopkeeper:A': { t: '2026-12-02T15:30' } });
  const edits = { 'mshopkeeper:A': { t: '2026-12-01T10:00', other: 0 } };
  assert.deepEqual(L.plan({ 'mshopkeeper:A': order('2026-11-30T09:00') }, edits, list).changes, {});
  assert.deepEqual(L.apply({ 'mshopkeeper:A': { note: 'x' } }, { 'mshopkeeper:A': { other: 25 } }), { 'mshopkeeper:A': { note: 'x', other: 25 } });
});

test('nhập lại cùng bảng kê thì không còn gì để điền', () => {
  const orders = { 'mshopkeeper:A': order('2026-11-30T09:00') };
  const edits = L.apply({}, L.plan(orders, {}, list).changes);
  assert.deepEqual(L.plan(orders, edits, list).changes, {});
});

test('hóa đơn hủy bỏ qua, hóa đơn không có đơn thì liệt kê', () => {
  const p = L.plan({}, {}, [{ id: 'B', t: '2026-12-01T00:00', fee: 1, st: 'Đã hủy' }, { id: 'C', t: '2026-12-01T00:00', fee: 1, st: 'Hoàn thành' }]);
  assert.deepEqual([p.cancelled, p.missing], [1, ['C']]);
});
