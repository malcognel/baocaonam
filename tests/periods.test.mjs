// Kỳ chọn nhanh (dữ liệu giả, không gọi ra ngoài)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const P = createRequire(import.meta.url)('../assets/js/periods.js');
const r = (key, now) => { const x = P.range(key, now); return x && [x.from, x.to]; };

test('ngày và tuần: tuần bắt đầu từ thứ Hai, qua được ranh giới tháng và năm', () => {
  assert.deepEqual(r('today', '2026-12-25'), ['2026-12-25', '2026-12-25']);
  assert.deepEqual(r('yesterday', '2027-01-01'), ['2026-12-31', '2026-12-31']);
  assert.deepEqual(r('week', '2026-12-25'), ['2026-12-21', '2026-12-27']);
  assert.deepEqual(r('week', '2026-12-27'), ['2026-12-21', '2026-12-27']); // Chủ nhật vẫn thuộc tuần này
  assert.deepEqual(r('lastweek', '2027-01-01'), ['2026-12-21', '2026-12-27']);
});

test('tháng, quý, năm', () => {
  assert.deepEqual(r('month', '2027-02-10'), ['2027-02-01', '2027-02-28']);
  assert.deepEqual(r('lastmonth', '2027-01-05'), ['2026-12-01', '2026-12-31']);
  assert.deepEqual(r('quarter', '2026-11-30'), ['2026-10-01', '2026-12-31']);
  assert.deepEqual(r('lastquarter', '2027-02-01'), ['2026-10-01', '2026-12-31']);
  assert.deepEqual(r('year', '2026-12-25'), ['2026-01-01', '2026-12-31']);
  assert.deepEqual(r('lyear', '2026-12-25'), ['2025-01-01', '2025-12-31']);
  assert.deepEqual(r('m5', '2026-12-25'), ['2026-05-01', '2026-05-31']);
  assert.equal(P.range('custom', '2026-12-25'), null);
});

test('kỳ theo tháng chỉ lấy tháng đang có dữ liệu', () => {
  const have = ['2025-12', '2026-10', '2026-11', '2026-12'];
  assert.deepEqual(P.monthsIn('quarter', have, '2026-12-25'), ['2026-10', '2026-11', '2026-12']);
  assert.deepEqual(P.monthsIn('m3', have, '2026-12-25'), []);
  assert.deepEqual(P.monthsIn('week', have, '2026-12-25'), []);
  assert.equal(P.LIST.length, 4 + 6 + 12);
});
