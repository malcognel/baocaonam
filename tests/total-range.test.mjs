// Khoảng ngày ở Tổng quan chung: cắt dữ liệu và chọn kỳ đối chiếu (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../assets/js/calc.js');
const R = require('../assets/js/total/range.js');

const row = (sku, q, r) => [sku, q, r, q, r, 0, 0, 0, 0];
const month = (m, days) => ({ cover: { from: m + '-01', to: m + '-31' }, rows: [], days: Object.fromEntries(days.map((d) => [`${m}-${d}`, { n: [1, 0, 0], rows: [row('A', 1, 100)] }])) });
const data = {
  sales: { products: {}, months: { '2026-12': month('2026-12', ['16', '23', '24', '31']), '2027-01': month('2027-01', ['01', '05']) } },
  mom: { days: { '2026-12-23': {}, '2026-12-24': {}, '2027-01-05': {} } },
};

test('chỉ giữ ngày trong khoảng, tính cả hai đầu, qua hai tháng', () => {
  const c = R.cut(data, '2026-12-24', '2027-01-01');
  assert.deepEqual(Object.keys(c.sales.months), ['2026-12', '2027-01']);
  assert.deepEqual(Object.keys(c.sales.months['2026-12'].days), ['2026-12-24', '2026-12-31']);
  assert.deepEqual(c.sales.months['2026-12'].cover, { from: '2026-12-24', to: '2026-12-31' });
  assert.deepEqual(c.sales.months['2026-12'].rows[0].slice(0, 3), ['A', 2, 200]);
  assert.equal(c.sales.months['2027-01'].rows[0][2], 100);
  assert.deepEqual(Object.keys(c.mom.days), ['2026-12-24']);
  assert.equal(data.sales.months['2026-12'].rows.length, 0); // không sửa dữ liệu gốc
});

test('kỳ trước là cùng số ngày liền trước; cùng kỳ là đúng ngày đó năm ngoái', () => {
  assert.deepEqual(R.plan('2026-12-24', '2026-12-31', 'prev', '2027-01-10', '2023-01-01'), { cur: ['2026-12-24', '2026-12-31'], base: ['2026-12-16', '2026-12-23'] });
  assert.deepEqual(R.plan('2026-12-24', '2026-12-31', 'yoy', '2027-01-10', '2023-01-01'), { cur: ['2026-12-24', '2026-12-31'], base: ['2025-12-24', '2025-12-31'] });
  assert.equal(R.yearBack('2028-02-29'), '2027-02-28');
});

test('ngày chưa hết không đem so; không đủ dữ liệu thì không so', () => {
  assert.deepEqual(R.plan('2026-12-24', '2026-12-31', 'prev', '2026-12-30', '2023-01-01'), { cur: ['2026-12-24', '2026-12-30'], base: ['2026-12-16', '2026-12-22'] });
  assert.equal(R.plan('2026-12-31', '2026-12-31', 'prev', '2026-12-30', '2023-01-01'), null);
  assert.equal(R.plan('2023-01-01', '2023-01-05', 'prev', '2026-12-30', '2023-01-01'), null);
  assert.equal(R.plan('2026-12-24', '2026-12-31', 'none', '2026-12-30', '2023-01-01'), null);
});
