// Chạy: node --test tests/*.test.mjs   (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.SD = globalThis.SD || {};
require('../assets/js/products/model.js');
const imp = require('../assets/js/products/import-model.js');
require('../assets/js/products/import-merge.js');

const HEAD = ['STT', 'Mã SKU (*)', 'Mã vạch', 'Tên hàng hóa (*)', 'Nhóm hàng hóa', 'Đơn vị tính', 'Thương hiệu', 'Giá mua', 'Giá bán', 'Trạng thái'];
const rows = [
  ['DANH SÁCH HÀNG HÓA'],
  HEAD,
  [1, 'PLC_X_001-RE-50', '', 'Vỏ gối lụa - Đỏ (Red/50cm)', 'Vỏ gối', 'Cái', 'SUNDAY', '500.000', 1099000, 'Đang kinh doanh'],
  [2, 'PLC_X_001-BL-50', '', 'Vỏ gối lụa - Xanh (Blue/50cm)', 'Vỏ gối', 'Cái', 'SUNDAY', 500000, 1099000, 'Đang kinh doanh'],
  [3, 'GIFT-001', '', 'Hộp quà giấy', '', 'Cái', '', '', 20000, ''],
  [4, 'GIFT-002', '', 'Nến thơm sả', '', 'Cái', '', '', 90000, 'Ngừng kinh doanh'],
  [5, '', '', 'Thiếu mã', '', '', '', '', 1, ''],
  [6, 'GIFT-001', '', 'Lặp mã', '', '', '', '', 1, ''],
];
const run = (items = {}, data = rows, merge = true) => {
  const g = imp.guess(data);
  const read = imp.readRows(data, g.header, g.map);
  return { g, read, plan: imp.plan(items, imp.group(read.list, merge), '2026-01-01T00:00:00Z') };
};
const bySku = (changes, sku) => Object.values(changes).find((p) => p.sku === sku);

test('nhận đúng dòng tiêu đề và cột', () => {
  const { g } = run();
  assert.equal(g.header, 1);
  assert.deepEqual([g.map.sku, g.map.name, g.map.price, g.map.cost], [1, 3, 8, 7]);
});

test('gộp biến thể, không gộp hai món khác nhau cùng đầu mã', () => {
  const { read, plan } = run();
  assert.equal(read.skipped.length, 2);
  assert.equal(plan.added, 3);
  const p = bySku(plan.changes, 'PLC_X_001');
  assert.equal(p.name, 'Vỏ gối lụa');
  assert.deepEqual(p.variants.map((v) => [v.sku, v.color, v.size, v.cost, v.price]), [['PLC_X_001-RE-50', 'Red', '50cm', 500000, 1099000], ['PLC_X_001-BL-50', 'Blue', '50cm', 500000, 1099000]]);
  assert.ok(bySku(plan.changes, 'GIFT-001') && bySku(plan.changes, 'GIFT-002'));
  assert.equal(bySku(plan.changes, 'GIFT-002').active, false);
});

test('tắt gộp thì mỗi dòng một hàng hóa', () => {
  assert.equal(run({}, rows, false).plan.added, 4);
});

test('nhập lại cùng file không đổi gì', () => {
  const first = run().plan.changes;
  const again = run(first).plan;
  assert.deepEqual([again.added, again.updated, again.same], [0, 0, 3]);
});

test('file mới cập nhật giá, giữ ô đã nhập tay và biến thể không có trong file', () => {
  const items = run().plan.changes;
  const p = bySku(items, 'PLC_X_001');
  p.brand = 'Đã sửa tay';
  p.variants.push({ sku: 'PLC_X_001-TAY', barcode: '', color: 'Trắng', size: '', cost: 1, price: 2 });
  const next = [HEAD, [1, 'PLC_X_001-RE-50', '', 'Vỏ gối lụa - Đỏ (Red/50cm)', '', '', '', '', 1200000, '']];
  const { plan } = run(items, next);
  assert.deepEqual([plan.added, plan.updated], [0, 1]);
  const after = plan.changes[p.id];
  assert.equal(after.brand, 'Đã sửa tay');
  assert.equal(after.variants.length, 3);
  assert.deepEqual([after.variants[0].price, after.variants[0].cost], [1200000, 500000]);
});

test('có cột mã hàng cha thì gom theo cột đó', () => {
  const data = [['Mã SKU', 'Tên hàng hóa', 'Mã SKU cha', 'Màu sắc', 'Size'],
    ['AAA', 'Áo lụa', '', '', ''], ['X1', 'Áo lụa đỏ S', 'AAA', 'Đỏ', 'S'], ['X2', 'Áo lụa đỏ M', 'AAA', 'Đỏ', 'M']];
  const { plan } = run({}, data);
  assert.equal(plan.added, 1);
  const p = Object.values(plan.changes)[0];
  assert.deepEqual([p.sku, p.name, p.variants.length, p.sizes], ['AAA', 'Áo lụa', 2, ['S', 'M']]);
});

test('file mshopkeeper: tiêu đề hai tầng, tên mẫu mã, cột Ngừng kinh doanh', () => {
  const data = [['MS_030'],
    ['SKUCode', 'ModelCode', 'ModelName', 'InventoryItemName', 'ShowInMenu', 'Inactive'],
    ['THÔNG TIN HÀNG HÓA', null, null, null, 'Hiển thị trên màn hình bán hàng', 'Ngừng kinh doanh'],
    ['Mã SKU', 'Mã SKU mẫu mã', 'Tên mẫu mã', 'Tên hàng hóa (*)', null, null],
    ['BK1-RE-S', 'BK1', 'Bikini A', 'Bikini A (Red/Small)', null, 'Có'],
    ['BK1-RE-M', 'BK1', 'Bikini A', 'Bikini A (Red/Medium)', null, null],
    ['BK1-XX', null, null, 'Bikini A lẻ', 'Không', null]];
  const { g, plan } = run({}, data);
  assert.deepEqual([g.header, g.map.parentName, g.map.show, g.map.active], [3, 2, 4, 5]);
  assert.equal(plan.added, 2); // dòng không có mã cha đứng riêng
  const p = bySku(plan.changes, 'BK1');
  assert.deepEqual([p.name, p.variants.length, p.sizes], ['Bikini A', 2, ['Small', 'Medium']]);
  assert.equal(p.active, true);
  assert.equal(bySku(plan.changes, 'BK1-XX').show, false);
  const stopped = run({}, data.slice(0, 5)).plan;
  assert.equal(bySku(stopped.changes, 'BK1').active, false);
});

test('hàng đã xóa trên web thì nhập lại không dựng lại; bỏ dấu thì thêm được', () => {
  const list = [{ sku: 'GIFT-001', name: 'Hộp quà', set: { price: 1 }, variants: [] }];
  const gone = { 'gone:x': { skus: ['GIFT-001'] } };
  const off = SD.products.importer.plan({}, list, 'T1', new Set(), gone);
  assert.deepEqual([off.gone, off.added, Object.keys(off.changes)], [1, 0, []]);
  assert.equal(SD.products.importer.plan({}, list, 'T1').added, 1);
});

test('cùng nhóm: chỉ mã đã xóa bị bỏ, mã mới vẫn vào', () => {
  const list = [{ sku: 'AO', name: 'Áo', set: {}, variants: [{ sku: 'AO-DO' }, { sku: 'AO-XANH' }] }];
  const r = SD.products.importer.plan({}, list, 'T1', new Set(), { 'gone:x': { skus: ['AO-DO'] } });
  assert.deepEqual([r.gone, r.added, Object.values(r.changes)[0].variants.map((v) => v.sku)], [1, 1, ['AO-XANH']]);
});
