import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const dayWord = createRequire(import.meta.url)('../assets/js/common/day-word.js');
const now = new Date(2026, 11, 27, 23, 30); // Chủ nhật 27/12/2026, giờ máy

test('hôm qua, hôm nay, ngày mai, thứ trong tuần', () => {
  assert.deepEqual(['2026-12-26', '2026-12-27', '2026-12-28'].map((d) => dayWord(d, false, now)), ['Hôm qua', 'Hôm nay', 'Ngày mai']);
  assert.deepEqual(['2026-12-24', '2026-12-20', '2027-01-01'].map((d) => dayWord(d, false, now)), ['Thứ 5', 'Chủ nhật', 'Thứ 6']);
  assert.equal(dayWord('2026-12-24 10:00', true, now), 'T5');
  assert.equal(dayWord('', false, now), '');
});
