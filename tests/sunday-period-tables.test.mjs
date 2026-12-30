/* Bảng "Doanh thu từng ngày" của SUNDAY › Theo kỳ. Dữ liệu giả. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const T = require('../assets/js/sunday/period-tables.js');

/* dòng: [mã, sl, dt, sl_off, dt_off, sl_kg, dt_kg, sl_onl, dt_onl] */
const row = (r, off = r) => ['A', 1, r, 1, off, 0, 0, 0, r - off];
const sales = { months: {
  '2026-11': { cover: { from: '2026-11-01', to: '2026-11-30' }, days: { '2026-11-30': { n: [1, 0, 0], rows: [row(100)] } } },
  '2026-12': { at: Date.parse('2026-12-03T12:00:00'), cover: { from: '2026-12-01', to: '2026-12-03' }, days: {
    '2026-12-01': { n: [1, 0, 1], rows: [row(150, 100)] },
    '2026-12-03': { n: [2, 0, 0], rows: [row(300)] },
  } },
} };
const f = { from: '2026-12', to: '2026-12', cm: 7 };
const pick = (list) => list.map((x) => [x.d, x.n, x.r, x.d1, x.w1]);

test('chỉ ngày trong kỳ có bán; so hôm trước kể cả ngày của tháng trước; ngày chưa hết không so', () => {
  assert.deepEqual(pick(T.days(sales, f)), [['2026-12-01', 2, 150, 0.5, null], ['2026-12-03', 2, 300, null, null]]);
});

test('lọc một cửa hàng thì doanh thu và hóa đơn chỉ của cửa hàng đó; ngày cửa hàng đó không bán ghi 0', () => {
  assert.deepEqual(pick(T.days(sales, Object.assign({}, f, { cm: 4 }))), [['2026-12-01', 1, 50, null, null], ['2026-12-03', 0, 0, null, null]]);
});
