// Hồ sơ khách và chỉ số (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../assets/js/orders/model.js');
require('../assets/js/orders/customer.js');
require('../assets/js/orders/tags-model.js');
const C = require('../assets/js/customers/model.js');

let n = 0;
const order = (d, st, net, extra) => Object.assign({ key: 'k' + (n++), t: d + 'T09:00', d, st, net, q: net < 0 ? -1 : 1, ch: 'Facebook', cust: 'Khách Thử', tel: '0900000001', lines: [{ sku: 'A', name: 'Hàng A', q: net < 0 ? -1 : 1 }] }, extra);
const TODAY = '2026-12-25';

test('LTV trừ phiếu chuyển hoàn; đơn đang xử lý, đã hủy, tạm không tính tiền', () => {
  const m = C.metrics([
    order('2026-12-20', 'Hoàn thành', 100), order('2026-11-01', 'Hoàn thành', 300), order('2026-11-05', 'Đã chuyển hoàn', -300),
    order('2026-12-21', 'Chờ thu COD', 999), order('2026-12-22', 'Đã hủy', 999), order('2026-12-23', 'Lưu tạm', 999), order('2026-12-23', 'Thất bại', 999),
  ], TODAY);
  assert.deepEqual([m.ltv, m.orders, m.pending, m.cancelled, m.aov, m.lastAt, m.recency, m.freq, m.status], [100, 1, 1, 3, 100, '2026-12-20', 5, 1, 'active']);
});

test('trả một phần: tiền còn lại vẫn tính là đã mua', () => {
  const m = C.metrics([order('2026-12-20', 'Hoàn thành', 300), order('2026-12-21', 'Đã chuyển hoàn', -100)], TODAY);
  assert.deepEqual([m.ltv, m.orders, m.aov, m.status, m.freq], [200, 1, 200, 'active', 1]);
});

test('khách chưa có đơn thành công: không chia cho 0', () => {
  const m = C.metrics([order('2026-12-20', 'Đang giao hàng', 100)], TODAY);
  assert.deepEqual([m.ltv, m.orders, m.aov, m.recency, m.status], [0, 0, null, null, 'never']);
  assert.equal(C.metrics([], TODAY).aov, null);
});

test('lâu chưa mua sau 90 ngày; tần suất chỉ tính 12 tháng gần nhất', () => {
  const m = C.metrics([order('2026-09-01', 'Hoàn thành', 1), order('2024-01-01', 'Hoàn thành', 1)], TODAY);
  assert.deepEqual([m.status, m.orders, m.freq], ['idle', 2, 1]);
});

test('gom theo số điện thoại; số bị che không tạo hồ sơ; khách tạo tay chưa có đơn vẫn hiện', () => {
  const items = { 'kh:900000002': { name: 'Khách Tay', tags: ['t1'] }, 'tag:t1': { name: 'Quen', color: '#2563eb' }, 'kh:900000001': { name: 'Tên Sửa', addresses: ['1 Phố'] } };
  const res = C.build([
    order('2026-12-01', 'Hoàn thành', 100, { addr: '2 Phố', ch: 'Zalo' }), order('2026-12-10', 'Hoàn thành', 200, { tel: '+84 900 000 001' }),
    order('2026-12-10', 'Hoàn thành', 5, { tel: '(+84)90*****01' }), order('2026-12-10', 'Hoàn thành', 5, { tel: '' }),
  ], items, TODAY);
  assert.deepEqual([res.list.length, res.hidden, res.noPhone], [2, 1, 1]);
  const a = res.list.find((c) => c.key === '900000001');
  assert.deepEqual([a.name, a.phone, a.history.length, a.ltv, a.source], ['Tên Sửa', '0900000001', 2, 300, 'Zalo']);
  assert.deepEqual(a.addresses, ['1 Phố', '2 Phố']);
  const b = res.list.find((c) => c.key === '900000002');
  assert.deepEqual([b.name, b.history.length, b.aov, b.tags[0].name], ['Khách Tay', 0, null, 'Quen']);
});

test('sản phẩm hay mua: theo số lần mua, không tính đơn hoàn', () => {
  const two = [{ sku: 'B', name: 'Hàng B', q: 5 }];
  const top = C.topGoods([order('2026-12-01', 'Hoàn thành', 1), order('2026-12-02', 'Hoàn thành', 1), order('2026-12-03', 'Hoàn thành', 1, { lines: two }), order('2026-12-04', 'Đã chuyển hoàn', -1)]);
  assert.deepEqual(top.map((g) => [g.sku, g.q, g.times]), [['A', 2, 2], ['B', 5, 1]]);
});

test('lưu hồ sơ: bỏ ô trống; chặn số trùng, số che, email sai', () => {
  const r = C.record('900000003', { name: ' A ', email: '', addresses: ['x', ' x ', ''], fields: [{ label: 'Size', value: 'M' }, { label: '', value: 'bỏ' }], tags: [] }, null, 'now');
  assert.deepEqual(r, { phone: '0900000003', createdAt: 'now', updatedAt: 'now', name: 'A', addresses: ['x'], fields: [{ label: 'Size', value: 'M' }] });
  assert.match(C.validate({ phone: '09***' }), /bị che/);
  assert.match(C.validate({ phone: '0900000003' }, new Set(['900000003'])), /đã có/);
  assert.match(C.validate({ phone: '0900000003', email: 'a@b' }), /Email/);
  assert.equal(C.validate({ phone: '0900000003' }), '');
});

test('chi theo tháng và 90 ngày của một khách', () => {
  const row = (d, net) => ({ d, net, st: 'Hoàn thành', q: 1 });
  const t = SD.customers.trend([row('2026-12-10', 100), row('2026-09-10', 40), row('2025-01-01', 7)], '2026-12-25');
  assert.deepEqual([t.cur, t.base, t.months[11], t.months[8]], [100, 40, 100, 40]);
});
