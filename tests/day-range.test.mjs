// Khoảng ngày ở SUNDAY và moments theo kỳ: chọn ngày và kỳ đối chiếu (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../assets/js/calc.js');
const S = require('../assets/js/sunday/range.js');
const M = require('../assets/js/moments/range.js');

const row = (sku, q, r) => [sku, q, r, q, r, 0, 0, 0, 0];
const month = (m, days) => ({ cover: { from: m + '-01', to: m + '-30' }, rows: [], days: Object.fromEntries(days.map((d) => [`${m}-${d}`, { n: [1, 0, 0], rows: [row('A', 1, 100)] }])) });
const sales = { products: {}, months: { '2026-11': month('2026-11', ['01', '10', '20']), '2026-12': month('2026-12', ['05', '12', '15', '20']) } };
const qty = (s) => Object.values(s.months).reduce((a, m) => a + m.rows.reduce((b, r) => b + r[1], 0), 0);

test('SUNDAY: kỳ so nằm chung tháng vẫn là bản cắt riêng', () => {
  const x = S.split({ sales, today: '2027-01-10' }, '2026-12-11', '2026-12-20', 'prev');
  assert.equal(qty(x.sales), 3);
  assert.deepEqual(x.cmp.baseRange, ['2026-12-01', '2026-12-10']);
  assert.equal(qty(x.cmp.cur), 3);
  assert.equal(qty(x.cmp.base), 1);
  assert.deepEqual(x.missing, []);
});

test('SUNDAY: ngày chưa hết không đem so; tháng thiếu số theo ngày thì ghi ra và không so', () => {
  const x = S.split({ sales, today: '2026-12-15' }, '2026-12-11', '2026-12-20', 'prev');
  assert.deepEqual(x.cmp.curRange, ['2026-12-11', '2026-12-14']);
  assert.equal(qty(x.cmp.cur), 1);
  const gap = { products: {}, months: Object.assign({}, sales.months, { '2026-11': { cover: { from: '2026-11-01', to: '2026-11-30' }, rows: [] } }) };
  const y = S.split({ sales: gap, today: '2027-01-10' }, '2026-12-01', '2026-12-31', 'prev');
  assert.equal(y.cmp, null);
  assert.deepEqual(S.split({ sales: gap, today: '2027-01-10' }, '2026-11-15', '2026-12-10', 'none').missing, ['2026-11']);
});

const mom = { days: Object.fromEntries(['2026-12-01', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-20'].map((d) => [d, {}])) };

test('moments: ngày trong khoảng và ngày của kỳ đối chiếu', () => {
  const x = M.split({ mom, today: '2027-01-10' }, '2026-12-11', '2026-12-20', 'prev');
  assert.deepEqual(x.days, ['2026-12-11', '2026-12-20']);
  assert.deepEqual(x.cmp.base, ['2026-12-01', '2026-12-09', '2026-12-10']);
  assert.equal(M.split({ mom, today: '2027-01-10' }, '2026-12-01', '2026-12-10', 'prev').cmp, null);
  assert.equal(M.split({ mom, today: '2027-01-10' }, '2026-12-11', '2026-12-20', 'none').cmp, null);
});
