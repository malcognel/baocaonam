// Công tắc VAT ở Doanh số Online: đổi số theo phần mềm bán hàng (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Y = require('../assets/js/orders/model.js');

const line = (src) => ({ src, q: 2, price: 108, gross: 216, disc: 21.6, unit: 97.2, total: 194.4, voucher: 0, net: 194.4 });
const round = (v) => Math.round(v * 1000) / 1000;

test('chưa VAT: đơn mshopkeeper và đơn gõ tay chia 1,08, đơn KiotViet giữ nguyên', () => {
  const [a, b, c] = Y.vatLines([line('mshopkeeper'), line('Nhập tay'), line('KiotViet')], false, 1.08);
  assert.deepEqual([round(a.net), round(a.price), round(a.gross), round(a.disc), a.q], [180, 100, 200, 20, 2]);
  assert.equal(round(b.net), 180);
  assert.equal(a.listPrice, 108); // khai sản phẩm mới từ đơn vẫn lấy giá thật
  assert.equal(c.net, 194.4);
});

test('gồm VAT: chỉ đơn KiotViet nhân 1,08; không sửa dòng gốc', () => {
  const src = [line('mshopkeeper'), line('KiotViet')];
  const [a, b] = Y.vatLines(src, true, 1.08);
  assert.equal(a.net, 194.4);
  assert.equal(round(b.net), 209.952);
  assert.equal(src[1].net, 194.4);
});
