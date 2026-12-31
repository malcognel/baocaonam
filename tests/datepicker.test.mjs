// Phần tính của lịch chọn ngày và ô giờ (dữ liệu giả, không gọi ra ngoài)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { monthCells, shift, readTime, readDate } = createRequire(import.meta.url)('../assets/js/common/datepicker.js');

test('lưới tháng bắt đầu từ thứ Hai, đủ 6 tuần', () => {
  const cells = monthCells('2026-12');
  assert.equal(cells.length, 42);
  assert.equal(cells[0], '2026-11-30');
  assert.equal(cells[1], '2026-12-01');
  assert.equal(monthCells('2027-02')[0], '2027-02-01');
});

test('lùi, tiến tháng qua ranh giới năm', () => {
  assert.equal(shift('2026-12', 1), '2027-01');
  assert.equal(shift('2027-01', -1), '2026-12');
});

test('ngày gõ tay', () => {
  assert.deepEqual(['24/12/26', '24/12/2026', '4-1-27', '241226', '24122026', '2412', '24/12'].map((t) => readDate(t, '2026')),
    ['2026-12-24', '2026-12-24', '2027-01-04', '2026-12-24', '2026-12-24', '2026-12-24', '2026-12-24']);
  assert.deepEqual(['31/2/26', '24/13/26', '1224', 'abc', '', '24'].map((t) => readDate(t, '2026')), ['', '', '', '', '', '']);
});

test('giờ gõ tay', () => {
  assert.deepEqual(['9:05', '0905', '9h05', '23:59', '9', '14'].map(readTime), ['09:05', '09:05', '09:05', '23:59', '09:00', '14:00']);
  assert.deepEqual(['24:00', '12:60', 'abc', ''].map(readTime), ['', '', '', '']);
});
