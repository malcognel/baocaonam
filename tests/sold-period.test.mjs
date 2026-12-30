/* Bảng "Bán gì trong kỳ" của Tổng quan chung. Dữ liệu giả. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const P = require('../assets/js/total/sold-period.js');

/* [mã, sl, dt, sl_off, dt_off, sl_kg, dt_kg, sl_onl, dt_onl, km, km_off, km_kg, km_onl] */
const sales = { months: {
  '2025-12': { rows: [['A', 2, 216, 1, 108, 1, 108, 0, 0]] }, // trước 2026 là số gồm VAT, chưa có khuyến mãi
  '2026-12': { rows: [['A', 3, 300, 1, 100, 0, 0, 2, 200, 30, 10, 0, 20], ['B', 1, 50, 0, 0, 1, 50, 0, 0, 0, 0, 0, 0]] },
} };
const all = new Set(['off', 'kg', 'onl', 'mo']);
const by = (rows) => Object.fromEntries(rows.map((x) => [x.code, [x.q, Math.round(x.r), x.km]]));

test('SUNDAY cộng nhiều tháng; tháng trước 2026 chia VAT; chưa có khuyến mãi thì không tính là 0', () => {
  assert.deepEqual(by(P.sunday(sales, ['2025-12'], all)), { A: [2, 200, null] });
  assert.deepEqual(by(P.sunday(sales, ['2025-12', '2026-12'], all)), { A: [5, 500, 30], B: [1, 50, 0] });
});

test('chọn một cửa hàng thì chỉ lấy số của cửa hàng đó, mã không bán ở đó có số 0', () => {
  assert.deepEqual(by(P.sunday(sales, ['2026-12'], new Set(['onl']))), { A: [2, 200, 20], B: [0, 0, 0] });
  assert.deepEqual(P.sunday(sales, ['2026-12'], new Set(['mo'])), []);
  assert.deepEqual(by(P.sunday(sales, ['2026-12'], all, (code) => code === 'B')), { B: [1, 50, 0] });
});

test('moments cộng món của mọi chi nhánh trong tháng đang chọn, đếm ngày chỉ có tổng hóa đơn', () => {
  const day = (it) => ({ b: { x: { n: 1, amt: 100, disc: 0, tot: 108, it } } });
  const mom = { days: {
    '2026-11-30': day({ C: ['Cũ', 1, 10, 0] }),
    '2026-12-01': day({ C: ['Cà phê', 2, 90, 10] }),
    '2026-12-02': day({ C: ['Cà phê', 1, 40, 0] }),
    '2026-12-03': day({}),
  } };
  const got = P.moments(mom, ['2026-12']);
  assert.deepEqual(got.rows.map((x) => [x.chain, x.code, x.q, x.r]), [['moments', 'C', 3, 120]]);
  assert.equal(got.noDetail, 1);
  assert.deepEqual(P.moments(null, ['2026-12']), { rows: [], noDetail: 0 });
});

test('từng ngày: cộng SUNDAY và moments, chỉ so hai ngày có cùng nguồn', () => {
  const row = (r) => ['A', 1, r, 1, r, 0, 0, 0, 0];
  const s = { months: { '2026-12': { at: Date.parse('2026-12-10T12:00:00'), cover: { from: '2026-12-01', to: '2026-12-03' }, days: {
    '2026-12-01': { n: [1, 0, 0], rows: [row(100)] },
    '2026-12-02': { n: [1, 0, 0], rows: [row(150)] },
    '2026-12-03': { n: [1, 0, 0], rows: [row(300)] },
  } } } };
  const bill = (amt) => ({ b: { x: { n: 1, amt, disc: 0, tot: amt, it: {} } } });
  const mom = { days: { '2026-12-01': bill(50), '2026-12-02': bill(50) } };
  const got = P.days(s, mom, '2026-12-30', ['2026-12'], all);
  assert.deepEqual(got.map((x) => [x.d, x.v, x.d1]), [['2026-12-01', 150, null], ['2026-12-02', 200, (200 - 150) / 150], ['2026-12-03', 300, null]]);
});
