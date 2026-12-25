// Nhập file danh mục khách hàng (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../assets/js/orders/customer.js');
const C = require('../assets/js/customers/model.js');
require('../assets/js/customers/import.js');

const HEAD = ['CustomerCode', 'CustomerName', 'CustomerCategoryCode', 'Tel', 'Birthday', 'Gender', 'ExportProvince', 'ExportDistrict', 'ExportVillage', 'Address', 'Email'];
const row = (o) => HEAD.map((h) => (o[h] === undefined ? null : o[h]));
const sheet = (...list) => [['DANH MỤC KHÁCH HÀNG'], HEAD, ['Mã', 'Tên', 'Nhóm', 'Điện thoại'], ...list.map(row)];
const A = { CustomerCode: 'KH1', CustomerName: 'Khách Một', Tel: '0900000001', Gender: 'Nữ', Birthday: 'không rõ', ExportProvince: 'Tỉnh Thử', Address: '1 Đường Mẫu' };
const online = [{ key: '900000001', history: [{}] }, { key: '900000002', history: [] }];
const plan = (rows, items = {}) => C.importPlan(C.readImport(rows, 2026), items, online, 'T1');

test('địa chỉ: ghép phường, quận, tỉnh, không lặp phần đã có', () => {
  assert.equal(C.fullAddress('12 Lê Lợi, Quận 1', 'Phường 2', 'Quận 1', 'Hồ Chí Minh'), '12 Lê Lợi, Quận 1, Phường 2, Hồ Chí Minh');
  assert.equal(C.fullAddress('5 Trần Phú, Đà Nẵng', '', '', 'Thành phố Đà Nẵng'), '5 Trần Phú, Đà Nẵng');
  assert.equal(C.fullAddress(' . ', null, null, 'Tỉnh Quảng Nam'), 'Tỉnh Quảng Nam');
  assert.equal(C.fullAddress('.', '', '', ''), '');
});

test('đọc file: bỏ dòng tiêu đề phụ, số thiếu; ngày Excel thành ngày; giới tính không xác định thì bỏ', () => {
  const r = C.readImport(sheet(Object.assign({}, A, { Birthday: 33000, Gender: 'Không xác định' }), { CustomerName: 'X', Tel: '12' }), 2026);
  assert.deepEqual([r.lines, r.noPhone, r.people.size], [2, 1, 1]);
  const p = r.people.get('900000001');
  assert.deepEqual([p.birthday, p.gender, p.addresses], ['1990-05-07', undefined, ['1 Đường Mẫu, Tỉnh Thử']]);
  assert.equal(C.readImport([['SKU', 'Tên hàng']], 2026), null);
});

test('chỉ lập hồ sơ cho khách đã có đơn', () => {
  const p = plan(sheet(A, { CustomerName: 'Hai', Tel: '0900000002' }, { CustomerName: 'Ba', Tel: '0900000003' }));
  assert.deepEqual([p.matched, p.added, p.outside, Object.keys(p.changes)], [1, 1, 2, ['kh:900000001']]);
  const rec = p.changes['kh:900000001'];
  assert.deepEqual([rec.phone, rec.name, rec.gender, rec.addresses, rec.fields, rec.source], ['0900000001', 'Khách Một', 'Nữ', ['1 Đường Mẫu, Tỉnh Thử'], [{ label: 'Mã khách', value: 'KH1' }], undefined]);
});

test('nhập lại: không đổi thì không ghi; chỗ sửa tay và địa chỉ đã bỏ không bị đè', () => {
  const first = plan(sheet(A)).changes['kh:900000001'];
  assert.equal(plan(sheet(A), { 'kh:900000001': first }).same, 1);
  const form = { phone: first.phone, name: 'Tên Sửa Tay', gender: 'Nữ', addresses: ['Địa chỉ mới'], fields: first.fields, tags: [] };
  const edited = C.record('900000001', form, first, 'T2');
  assert.deepEqual(edited.file, first.file);
  assert.equal(plan(sheet(A), { 'kh:900000001': edited }).same, 1);
  const next = plan(sheet(Object.assign({}, A, { CustomerName: 'Tên Trong File Mới', Email: 'a@b.vn' })), { 'kh:900000001': edited }).changes['kh:900000001'];
  assert.deepEqual([next.name, next.email, next.addresses], ['Tên Sửa Tay', 'a@b.vn', ['Địa chỉ mới']]);
});

test('hồ sơ đã gõ tay trước khi nhập thì giữ, chỉ bù ô trống', () => {
  const typed = C.record('900000001', { phone: '0900000001', name: 'Gõ Tay', addresses: [] }, null, 'T0');
  const p = plan(sheet(A), { 'kh:900000001': typed });
  assert.deepEqual([p.updated, p.changes['kh:900000001'].name, p.changes['kh:900000001'].gender, p.fields.name], [1, 'Gõ Tay', 'Nữ', 0]);
});

test('hồ sơ đã xóa trên web thì nhập lại không dựng lại; tạo lại bằng tay thì cập nhật bình thường', () => {
  const data = C.readImport(sheet(A), 2026);
  const gone = { 'gone:kh:900000001': { at: 'T0' } };
  const off = C.importPlan(data, {}, online, 'T1', new Set(), gone);
  assert.deepEqual([off.gone, off.added, Object.keys(off.changes)], [1, 0, []]);
  const again = C.importPlan(data, { 'kh:900000001': { phone: '0900000001' } }, online, 'T1', new Set(), gone);
  assert.deepEqual([again.gone, again.updated], [0, 1]);
});
