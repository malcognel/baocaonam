import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const vat = require('../assets/js/common/vat.js');
require('../assets/js/parse.js');
const C = require('../assets/js/calc.js');
const DM = require('../assets/js/sunday/day-model.js');
const T = require('../assets/js/total/day-model.js');
const M = require('../assets/js/common/drill-model.js');

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
/* số giả: một mã bán ở cửa hàng Hội An; moments một ngày, chưa VAT 100, gồm VAT 110 */
const row = (v) => ['A1', 1, v, 1, v, 0, 0, 0, 0];
const sales = (m, v) => ({ products: {}, months: { [m]: { cover: { from: m + '-01', to: m + '-02' }, rows: [row(v)], days: { [m + '-01']: { n: [1, 0, 0], rows: [row(v)] } } } } });
const mom = { days: { '2026-02-01': { b: { a: { n: 1, amt: 100, disc: 0, tot: 110, it: { X: ['Món', 1, 50, 0] } } }, h: { '08': [1, 110] } } } };
const withVat = (fn) => { vat.set(true); try { fn(); } finally { vat.set(false); vat.scope(true); } };

test('công tắc VAT: tắt thì là chưa VAT, trang không có công tắc và base() luôn chưa VAT', () => {
  assert.equal(vat.k(), 1);
  assert.deepEqual(vat.pick(100, 110), [100, 110]);
  close(vat.other(100), 108);
  withVat(() => {
    assert.equal(vat.k(), 1.08);
    assert.equal(vat.word(), 'gồm VAT');
    assert.deepEqual(vat.pick(100, 110), [110, 100]);
    close(vat.ratio(100, 110), 1.08);
    assert.equal(vat.ratio(100, 100), 1); // dữ liệu cũ không tách VAT
    close(vat.other(108), 100);
    assert.equal(vat.base(() => vat.k()), 1);
    vat.scope(false);
    assert.equal(vat.k(), 1);
  });
});

test('SUNDAY gồm VAT = chưa VAT × 1,08; trước 01/2026 trở lại đúng số trong file', () => {
  withVat(() => {
    close(C.buildModel(sales('2026-02', 100), null).info['2026-02'].rev, 108);
    close(C.buildModel(sales('2025-02', 108), null).info['2025-02'].rev, 108);
    close(DM.list(sales('2026-02', 100))[0].rows[0][2], 108);
    close(DM.list(sales('2025-02', 108))[0].rows[0][2], 108);
  });
  close(C.buildModel(sales('2025-02', 108), null).info['2025-02'].rev, 100);
  close(DM.list(sales('2025-02', 108))[0].rows[0][2], 100);
});

test('moments lấy số thật của CukCuk; giờ bán theo tỷ lệ ngày, tiền món × 1,08', () => {
  const day = () => T.build({ months: {} }, mom, '2026-03-01')[0].mo;
  assert.deepEqual([day().x, day().g], [100, 110]);
  close(day().hours['08'][1], 100);
  close(M.momSum(mom.days, ['2026-02-01']).r, 100);
  close(M.momSum(mom.days, ['2026-02-01']).hours['08'][1], 100);
  withVat(() => {
    assert.deepEqual([day().x, day().g], [110, 100]);
    close(day().items.get('X').r, 54);
    close(day().hours['08'][1], 110);
    const s = M.momSum(mom.days, ['2026-02-01']);
    assert.deepEqual([s.r, s.x], [110, 100]);
    close(s.items[0].v, 54);
    close(s.hours['08'][1], 110);
  });
});
