import test from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';

const D = createRequire(import.meta.url)('../assets/js/common/same-days.js');

const row = (sku, r) => [sku, 1, r, 1, r, 0, 0, 0, 0];
const month = (m, last, at) => ({
  cover: { from: m + '-01', to: `${m}-${last}` }, at, rows: [],
  days: Object.fromEntries(Array.from({ length: last }, (_, i) => [`${m}-${String(i + 1).padStart(2, '0')}`, { rows: [row('A', 10)] }])),
});
const sales = { products: {}, months: { '2026-11': month('2026-11', 30, '2026-12-01T08:00:00'), '2026-12': month('2026-12', 27, '2026-12-27T08:00:00') } };
const momDays = Object.fromEntries(['2026-11-01', '2026-11-26', '2026-11-27', '2026-12-01', '2026-12-26', '2026-12-27'].map((d) => [d, { b: {} }]));
const data = { sales, mom: { days: momDays, updatedAt: '2026-12-27T09:00:00' }, today: '2026-12-27' };

test('tháng chưa hết: hai tháng cùng cắt ở ngày cuối đã hết', () => {
  const c = D.build(data, ['2026-12'], ['2026-11'], { sd: true, mo: true });
  assert.equal(c.label, '1–26/12');
  assert.equal(c.baseLabel, '1–26/11');
  for (const m of ['2026-11', '2026-12']) assert.deepEqual(c.sales.months[m].rows, [['A', 26, 260, 26, 260, 0, 0, 0, 0]]);
  assert.deepEqual(Object.keys(c.mom.days), ['2026-11-01', '2026-11-26', '2026-12-01', '2026-12-26']);
});

test('không sửa dữ liệu gốc', () => {
  D.build(data, ['2026-12'], ['2026-11'], { sd: true });
  assert.equal(sales.months['2026-11'].days['2026-11-01'].rows[0][2], 10);
  assert.equal(Object.keys(sales.months['2026-12'].days).length, 27);
});

test('tháng đã hết, hoặc thiếu số theo ngày của kỳ đối chiếu: không cắt', () => {
  assert.equal(D.build(data, ['2026-11'], ['2026-10'], { sd: true }), null);
  assert.equal(D.build(data, ['2026-12'], ['2026-10'], { sd: true }), null);
  assert.equal(D.build(data, ['2026-12'], ['2025-12'], { mo: true }), null);
});

test('khác năm thì nhãn ghi năm, nhiều tháng thì ghi đủ ngày tháng', () => {
  assert.equal(D.span('2026-10-01', '2026-12-26'), '1/10–26/12');
  assert.equal(D.span('2025-12-01', '2025-12-26', true), '1–26/12/25');
});
