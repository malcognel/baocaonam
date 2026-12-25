// Trộn file nhập với chỗ đã sửa trên web: lệch, đúng dòng, trùng (dữ liệu giả). Hoàn tác và giữ tag: reimport.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../assets/js/daily-edits.js');
require('../assets/js/orders/model.js');
require('../assets/js/orders/customer.js');
const R = require('../assets/js/orders/reimport.js');
require('../assets/js/products/model.js');
require('../assets/js/products/import-model.js');
const M = require('../assets/js/products/import-merge.js');
const C = require('../assets/js/customers/model.js');
require('../assets/js/customers/import.js');
const E = globalThis.SD.dailyEdits;

const line = (sku, q, price) => ({ sku, name: sku, q, price, gross: q * price, disc: 0, total: q * price });
const order = (lines, extra) => Object.assign({ src: 'mshopkeeper', id: 'HD1', t: '2026-12-01T09:00', ch: 'Facebook', st: 'Đang giao hàng', voucher: 0, addr: 'file', lines }, extra);
const K = 'mshopkeeper:HD1';
const run = (old, next, edit, take) => R.reconcile({ [K]: old }, { [K]: next }, { [K]: edit }, new Set(take));
const applied = (next, r) => E.apply({ [K]: next }, r.edits)[K];

test('file không đổi ô đã sửa: giữ bản web, không hỏi', () => {
  const r = run(order([line('A', 1, 100)]), order([line('A', 1, 100)], { st: 'Hoàn thành' }), { addr: 'web' });
  assert.deepEqual([r.conflicts.length, applied(order([line('A', 1, 100)], { st: 'Hoàn thành' }), r).addr], [0, 'web']);
});

test('ô của phần mềm bán hàng lệch: mặc định theo file; bỏ tích thì giữ web', () => {
  const old = order([line('A', 1, 100)]), next = order([line('A', 1, 100)], { st: 'Đã hủy' });
  const file = run(old, next, { st: 'Chờ thu COD' });
  assert.deepEqual([file.conflicts.map((c) => [c.web, c.file, c.def]), file.edits, applied(next, file).st], [[['Chờ thu COD', 'Đã hủy', true]], {}, 'Đã hủy']);
  const keep = run(old, next, { st: 'Chờ thu COD' }, [file.conflicts[0].id]);
  assert.equal(applied(next, keep).st, 'Chờ thu COD');
});

test('người nhận, địa chỉ, ghi chú lệch: mặc định giữ web', () => {
  const old = order([line('A', 1, 100)]), next = order([line('A', 1, 100)], { addr: 'file mới' });
  const r = run(old, next, { addr: 'web' });
  assert.deepEqual([r.conflicts.map((c) => c.def), applied(next, r).addr], [[false], 'web']);
  assert.equal(applied(next, run(old, next, { addr: 'web' }, [r.conflicts[0].id])).addr, 'file mới');
});

test('dòng đã xóa trên web mà file đổi số lượng: theo file, dòng hiện lại', () => {
  const old = order([line('A', 1, 100), line('B', 1, 50)]), next = order([line('A', 1, 100), line('B', 3, 50)]);
  const r = run(old, next, { lines: { 'B#1': { del: true } } });
  assert.deepEqual([r.conflicts.length, applied(next, r).lines.map((l) => l.q)], [1, [1, 3]]);
});

test('nhắc khi sửa ô của phần mềm bán hàng, không nhắc khi sửa thông tin bổ sung', () => {
  const o = order([line('A', 1, 100)]);
  assert.deepEqual(R.masterEdits(o, Object.assign({}, o, { addr: 'khác', note: 'x', ck: 'VIP', cod: false })), []);
  assert.deepEqual(R.masterEdits(o, Object.assign({}, o, { st: 'Đã hủy', lines: [line('A', 2, 100)] })), ['Trạng thái', 'Hàng hóa']);
});

test('hai máy sửa hai ô của cùng đơn thì gộp; cùng một ô thì người lưu sau thắng', () => {
  const S = require('../assets/js/daily-sync.js');
  const base = { 'edit:k': { note: 'cũ', lines: { 'A#1': { q: 2 } } } };
  const server = { 'edit:k': { note: 'cũ', st: 'máy 1', lines: { 'A#1': { q: 2 }, 'B#1': { price: 5 } } } };
  const mine = { 'edit:k': { note: 'máy 2', lines: { 'A#1': { q: 3 } } } };
  assert.deepEqual(S.rebase(mine, base, server)['edit:k'], { note: 'máy 2', st: 'máy 1', lines: { 'A#1': { q: 3 }, 'B#1': { price: 5 } } });
  assert.deepEqual(S.rebase({ 'edit:k': { note: 'máy 2' } }, base, { 'edit:k': { note: 'máy 1' } })['edit:k'], { note: 'máy 2' });
  assert.equal(S.rebase({ 'edit:k': null }, base, server)['edit:k'], null);
});

test('file đã theo kịp bản sửa thì bỏ phần sửa, lần sau file đổi còn nhận', () => {
  const r = run(order([line('A', 1, 100)]), order([line('A', 1, 100)], { st: 'Hoàn thành' }), { st: 'Hoàn thành' });
  assert.deepEqual(r.edits, {});
});

test('cùng mã hai dòng, file đảo thứ tự: phần sửa theo đúng dòng', () => {
  const old = order([line('A', 1, 100), line('A', 1, 0)]), next = order([line('A', 1, 0), line('A', 1, 100)]);
  const r = run(old, next, { lines: { 'A#2': { q: 5 } } });
  assert.deepEqual(applied(next, r).lines.map((l) => [l.q, l.price]), [[5, 0], [1, 100]]);
});

test('dòng đã sửa không còn trong file: báo, không áp nhầm dòng khác', () => {
  const next = order([line('B', 1, 50)]);
  const r = run(order([line('A', 1, 100), line('B', 1, 50)]), next, { lines: { 'A#1': { q: 9 } } });
  assert.deepEqual([r.lost, r.edits, applied(next, r).lines.map((l) => l.q)], [[{ who: 'HD1', sku: 'A' }], {}, [1]]);
});

test('dòng thêm tay mà file mới cũng có: mặc định bỏ để không tính hai lần', () => {
  const old = order([line('A', 1, 100)]), next = order([line('A', 1, 100), line('B', 1, 50)]);
  const edit = { add: [{ sku: 'B', name: 'B', q: 1, price: 50, disc: 0 }] };
  const drop = run(old, next, edit);
  assert.deepEqual([drop.conflicts.length, applied(next, drop).lines.map((l) => l.sku)], [1, ['A', 'B']]);
  assert.equal(applied(next, run(old, next, edit, [drop.conflicts[0].id])).lines.length, 3);
});

test('đơn gõ tay trùng đơn mới trong file thì cảnh báo, không tự xóa', () => {
  const who = { tel: '0900000001', cust: 'Khách' };
  const manual = order([line('A', 1, 100)], Object.assign({ src: 'Nhập tay', id: 'M1' }, who));
  const r = R.reconcile({ 'manual:M1': manual }, { 'manual:M1': manual, [K]: order([line('A', 1, 100)], who) }, {});
  assert.deepEqual(r.dups, [{ manual: 'M1', file: 'HD1' }]);
});

const product = (extra) => Object.assign(M.blank(), { id: 'p1', sku: 'SP1', name: 'Áo', price: 100 }, extra);
const row = (set, name) => [{ sku: 'SP1', name: name || 'Áo', named: true, set, variants: [] }];
const imp = (items, set, take, name) => M.importer.plan(items, row(set, name), 'T', new Set(take));

test('sản phẩm: ô sửa trên web không bị đè; file đổi thì hỏi; nhớ lựa chọn', () => {
  const first = imp({}, { price: 100, group: 'Vỏ' }).changes;
  const made = Object.values(first)[0];
  const edited = { [made.id]: Object.assign({}, made, { price: 200 }) };
  const again = imp(edited, { price: 100, group: 'Vỏ' });
  assert.deepEqual([again.conflicts.length, again.changes], [0, {}]);
  const changed = imp(edited, { price: 150, group: 'Gối' });
  const out = changed.changes[made.id];
  assert.deepEqual([out.price, out.group, changed.conflicts.map((c) => [c.web, c.file])], [200, 'Gối', [[200, 150]]]);
  assert.equal(imp(changed.changes, { price: 150, group: 'Gối' }).conflicts.length, 0);
  assert.equal(imp(edited, { price: 150, group: 'Gối' }, [changed.conflicts[0].id]).changes[made.id].price, 150);
});

test('sản phẩm có từ trước, chưa có mốc: mọi chỗ khác đều hỏi, ô trống thì bù', () => {
  const p = imp({ p1: product() }, { price: 150, brand: 'S' }, [], 'Áo mới');
  const out = p.changes.p1;
  assert.deepEqual([out.name, out.price, out.brand, p.conflicts.map((c) => c.field).sort()], ['Áo', 100, 'S', ['Giá bán', 'Tên hàng hóa']]);
});

test('sản phẩm: biến thể sửa giá được giữ, biến thể đã bỏ không thêm lại; nhân bản không mang mốc', () => {
  const file = (price) => [{ sku: 'SP1', name: 'Áo', named: false, set: {}, variants: [{ sku: 'SP1-S', price, color: '', size: 'S' }, { sku: 'SP1-M', price, color: '', size: 'M' }] }];
  const made = Object.values(M.importer.plan({}, file(100), 'T').changes)[0];
  const edited = Object.assign({}, made, { price: 120, sizes: ['S'], variants: [Object.assign({}, made.variants[0], { price: 120 })] }); // sửa giá S, bỏ M
  const p = M.importer.plan({ [made.id]: edited }, file(100), 'T2');
  assert.deepEqual([p.conflicts.length, p.changes], [0, {}]);
  assert.equal(M.duplicate(made, {}).file, undefined);
});

test('khách: tên sửa tay, file ghi khác thì liệt kê; giữ web thì lần sau không hỏi', () => {
  const list = [{ key: '900000001', history: [{}] }];
  const parsed = (name) => ({ people: new Map([['900000001', { name, addresses: [] }]]), noPhone: 0 });
  const typed = C.record('900000001', { phone: '0900000001', name: 'Gõ Tay', addresses: [] }, null, 'T0');
  const first = C.importPlan(parsed('Trong File'), { 'kh:900000001': typed }, list, 'T1');
  const rec = first.changes['kh:900000001'];
  assert.deepEqual([first.conflicts.length, first.same, rec.name], [1, 1, 'Gõ Tay']);
  assert.equal(C.importPlan(parsed('Trong File'), { 'kh:900000001': rec }, list, 'T2').conflicts.length, 0);
  const take = C.importPlan(parsed('Trong File'), { 'kh:900000001': typed }, list, 'T1', new Set([first.conflicts[0].id]));
  assert.equal(take.changes['kh:900000001'].name, 'Trong File');
});

test('đơn có tag hoặc đã sửa mà file mới không còn thì được báo', () => {
  const o = (id) => ({ id, t: '2026-12-01 10:00', lines: [] });
  const orders = { a: o('A'), b: o('B'), c: o('C'), d: o('D') };
  const edits = { 'tag:1': { name: 'Livestream' }, 'tags:a': { ids: ['1'] }, b: { note: 'x' }, c: { del: true }, 'tags:d': { ids: ['1'] } };
  const out = R.reconcile(orders, { d: o('D') }, edits);
  assert.deepEqual(out.gone, [{ id: 'A', tags: ['Livestream'], edited: false }, { id: 'B', tags: [], edited: true }]);
  assert.deepEqual(out.edits, edits); // phần sửa và tag vẫn lưu
});
