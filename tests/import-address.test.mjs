// Đọc địa chỉ từ file đơn hàng (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const Y = createRequire(import.meta.url)('../assets/js/orders/model.js');
const head = ['Ngày', 'Số HĐ', 'Mã SKU', 'Tên hàng hóa', 'Số lượng', 'Đơn giá', 'Tiền hàng', 'Khuyến mại', 'Tổng', 'Kênh bán hàng'];
const line = ['01/12/2026 09:00', 'X1', 'A', 'Hàng A', 1, 100, 100, 0, 100, 'Facebook'];
const read = (extra, value) => Y.parse([[...head, ...extra], [...line, ...value]]).orders['mshopkeeper:X1'];

test('mshopkeeper: có cột địa chỉ thì lấy', () => {
  assert.equal(read(['Địa chỉ'], ['5 Phố Thử']).addr, '5 Phố Thử');
  assert.equal(read(['Địa chỉ giao hàng'], ['7 Phố Thử']).addr, '7 Phố Thử');
});

test('mshopkeeper: không có cột địa chỉ thì không thêm trường', () => {
  assert.equal('addr' in read([], []), false);
});

test('mshopkeeper: nhận cột địa chỉ theo tiêu đề, ưu tiên người nhận, nối phường và tỉnh', () => {
  assert.equal(read(['Địa chỉ khách', 'Đ/C giao'], ['1 Cũ', '2 Giao']).addr, '2 Giao');
  assert.equal(read(['ĐỊA CHỈ NHẬN', 'Phường/Xã', 'Tỉnh/Thành phố'], ['3 Phố', 'P. Thử', 'Đà Nẵng']).addr, '3 Phố, P. Thử, Đà Nẵng');
  assert.equal(read(['Địa chỉ'.normalize('NFD')], ['4 Phố']).addr, '4 Phố');
});

test('mshopkeeper: không nhầm địa chỉ lấy hàng, cửa hàng, email', () => {
  assert.equal('addr' in read(['Địa chỉ lấy hàng', 'Địa chỉ email', 'Địa chỉ cửa hàng'], ['Kho', 'a@b.c', 'Shop']), false);
});
