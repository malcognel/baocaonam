/* Ô chọn có tìm kiếm, gợi ý của form đơn hàng và bộ lọc chi tiết. Dữ liệu giả. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const combo = require('../assets/js/common/combo.js');
const filters = require('../assets/js/common/filter-panel.js');
const options = require('../assets/js/orders/options.js');
const orderFields = require('../assets/js/orders/filters.js');
const productFields = require('../assets/js/products/filters.js');

test('tìm không dấu, mọi từ đều phải có, chữ đầu khớp thì lên trước', () => {
  const list = ['Váy đỏ', 'Áo đỏ dài', { value: 'SKU1', sub: 'Áo xanh' }];
  assert.deepEqual(combo.search(list, 'do').map((o) => o.value), ['Váy đỏ', 'Áo đỏ dài']);
  assert.deepEqual(combo.search(list, 'ao xanh').map((o) => o.value), ['SKU1']);
  assert.deepEqual(combo.search(list, 'áo đỏ').map((o) => o.value), ['Áo đỏ dài']);
  assert.equal(combo.search(list, '').length, 3);
});

test('gợi ý khách: mỗi khách một dòng, lấy địa chỉ gần nhất; tìm được theo số điện thoại', () => {
  const orders = [
    { t: '2026-12-01T09:00', cust: 'Khách A', tel: '1', addr: 'cũ' },
    { t: '2026-12-09T09:00', cust: 'Khách A', tel: '1', addr: '' },
    { t: '2026-12-05T09:00', cust: 'Khách B', tel: '', addr: 'b' },
    { t: '2026-12-06T09:00', cust: '', tel: '3' },
  ];
  const list = options.customers(orders);
  assert.deepEqual(list.map((c) => [c.value, c.tel, c.addr]), [['Khách A', '1', 'cũ'], ['Khách B', '', 'b']]);
  assert.deepEqual(options.phones(list), [{ value: '1', sub: 'Khách A', cust: 'Khách A', addr: 'cũ' }]);
});

test('gợi ý hàng: danh sách hàng hóa đè lên giá đã bán; mã chỉ có trong đơn vẫn chọn được', () => {
  const orders = [{ lines: [{ sku: 'A', name: 'cũ', price: 1 }, { sku: 'Z', name: 'Z', price: 9 }] }];
  const catalog = { items: { p: { sku: 'A', name: 'Áo', price: 5, unit: 'Cái', variants: [] } } };
  const map = options.skuMap(catalog, orders, () => '');
  assert.deepEqual(map.get('A'), { name: 'Áo', price: 5, unitName: 'Cái' });
  assert.equal(map.get('Z').price, 9);
});

const row = (x) => Object.assign({ id: 'HD1', cust: 'Khách A', tel: '0900', ch: 'Zalo', st: 'Hoàn thành', net: 500, q: 2, disc: 0, voucher: 0, cod: false, edited: false, lines: [{ sku: 'A', name: 'Áo' }] }, x);
const ids = (rows) => rows.map((r) => r.id);

test('lọc đơn: nhiều trường cùng lúc, khoảng số, có/không, nhóm hàng', () => {
  const fields = orderFields({ pii: true, goods: () => new Map([['A', { group: 'Áo' }]]) });
  const rows = [row(), row({ id: 'HD2', ch: 'Shopee', net: 2000, disc: 10, lines: [{ sku: 'B', name: 'Váy' }] })];
  const run = (values) => ids(filters.apply(rows, fields, values));
  assert.deepEqual(run({}), ['HD1', 'HD2']);
  assert.deepEqual(run({ ch: ['Shopee', 'TikTok'] }), ['HD2']);
  assert.deepEqual(run({ sku: ['A'] }), ['HD1']);
  assert.deepEqual(run({ group: ['Áo'] }), ['HD1']);
  assert.deepEqual(run({ group: [filters.EMPTY] }), ['HD2']);
  assert.deepEqual(run({ net: { min: '1000', max: '' } }), ['HD2']);
  assert.deepEqual(run({ net: { min: '', max: '1000' }, sale: 'no' }), ['HD1']);
  assert.deepEqual(run({ find: 'khach a 0900' }), ['HD1', 'HD2']);
  assert.deepEqual(run({ ch: [], net: { min: '', max: '' }, sale: '', find: '' }), ['HD1', 'HD2']);
});

test('vai không xem được người nhận thì không có bộ lọc khách, ô tìm chỉ tìm mã đơn', () => {
  const fields = orderFields({ pii: false, goods: () => new Map() });
  assert.equal(fields.some((f) => f.k === 'cust'), false);
  assert.deepEqual(filters.apply([row()], fields, { find: 'khach' }), []);
});

test('lọc hàng hóa: giá vốn chỉ có khi được xem; lọc màu, biến thể, số bán', () => {
  assert.equal(productFields({ cost: false }).some((f) => f.k === 'cost'), false);
  const fields = productFields({ cost: true });
  const p = (x) => Object.assign({ id: 'p1', sku: 'A', barcode: '', name: 'Áo', colors: ['Đỏ'], sizes: ['M'], price: 100, cost: 40, variants: [], sale: { q: 0, net: 0 }, show: true }, x);
  const rows = [p(), p({ id: 'p2', sku: 'B', colors: [], variants: [{ sku: 'B-X', barcode: '8', price: 300, cost: 60 }], sale: { q: 3, net: 900 } })];
  const run = (values) => ids(filters.apply(rows, fields, values));
  assert.deepEqual(run({ colors: ['Đỏ'] }), ['p1']);
  assert.deepEqual(run({ find: 'b-x' }), ['p2']);
  assert.deepEqual(run({ selling: 'yes' }), ['p2']);
  assert.deepEqual(run({ price: { min: '200', max: '' }, cost: { min: '', max: '60' } }), ['p2']);
  assert.deepEqual(run({ barcoded: 'no' }), ['p1']);
});
