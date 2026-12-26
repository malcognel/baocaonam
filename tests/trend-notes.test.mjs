// Hộp rê chuột của trang xu hướng (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const N = require('../assets/js/common/trend-notes.js');

const month = (m, r, more) => Object.assign({ m, r, q: r / 10, days: 30, partial: false }, more);
const months = (y, r) => Array.from({ length: 12 }, (_, i) => month(`${y}-${String(i + 1).padStart(2, '0')}`, r));

test('so tháng trước và cùng kỳ; tháng đang dở chỉ so bình quân/ngày', () => {
  const T = N.build([month('2025-03', 300), month('2026-02', 100), month('2026-03', 100, { days: 10, partial: true })], 'r');
  const last = T.against('2026-03', 12);
  assert.equal(last.base, 300);
  assert.equal(last.total, undefined);
  assert.equal(last.perDay, 0); // 100/10 ngày = 300/30 ngày
  assert.ok(Math.abs(T.against('2026-03', 1).perDay - 2) < 1e-9);
  assert.equal(T.against('2026-02', 12).miss, 'chưa có dữ liệu');
});

test('hai tháng khác nguồn thì không so', () => {
  const T = N.build([month('2026-01', 100, { src: 'sd' }), month('2026-02', 200, { src: 'sd+mo' })], 'r');
  assert.equal(T.against('2026-02', 1).miss, 'khác nguồn dữ liệu, không so');
});

test('lũy kế quy năm trước về cùng số ngày; thiếu một tháng thì không tính', () => {
  const ser = [month('2025-01', 300), month('2025-02', 300), month('2026-01', 300), month('2026-02', 100, { days: 10, partial: true })];
  const T = N.build(ser, 'r');
  assert.deepEqual(T.ytd('2026-02'), { value: 400, pct: 0 });
  assert.equal(N.build(ser.slice(1), 'r').ytd('2026-02'), null);
});

test('so bình quân 12 tháng trước chỉ khi đủ 12 tháng', () => {
  const T = N.build([...months(2025, 100), month('2026-01', 150)], 'r');
  assert.ok(Math.abs(T.avg12('2026-01') - 0.5) < 1e-9);
  assert.equal(T.avg12('2025-12'), null);
});

test('lưu ý: chưa đủ ngày, Tết, lưu ý riêng của nguồn', () => {
  const T = N.build([month('2026-02', 100, { days: 14, partial: true })], 'r', () => ['riêng']);
  const notes = T.notes('2026-02');
  assert.equal(notes.length, 3);
  assert.match(notes[0], /14\/28/);
  assert.match(notes[1], /17\/02 \(năm trước 29\/01\)/);
  assert.equal(notes[2], 'riêng');
});
