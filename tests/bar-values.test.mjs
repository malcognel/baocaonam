// Số trên đỉnh cột: chọn cỡ chữ theo bề rộng cột và cách ghi số
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const B = require('../assets/js/common/bar-values.js');

test('đủ chỗ ghi ngang, hẹp thì thu nhỏ, xoay dọc, rồi ẩn', () => {
  assert.deepEqual([60, 35, 20, 10, 6].map((slot) => B.fit(slot, 40)), [{ size: 11, turn: false }, { size: 9, turn: false }, { size: 10, turn: true }, { size: 8, turn: true }, null]);
});

test('số xoay dọc dài hơn khoảng trống đầu trục thì chừa thêm lề trên', () => {
  assert.deepEqual([B.headroom(40, 240), B.headroom(10, 300)], [30, 0]);
});

test('tiền ghi gọn, số đếm và phần trăm giữ một số lẻ; chỉ gắn vào biểu đồ có cột', () => {
  const short = () => 'gọn';
  assert.deepEqual([B.text(36200000, false, short), B.text(12.46, true, short), B.text(3, false, short)], ['gọn', '12,5%', '3']);
  assert.equal(B.attach({ type: 'doughnut', data: { datasets: [{}] } }).plugins, undefined);
  const bar = B.attach({ type: 'bar', data: { datasets: [{}] }, options: { indexAxis: 'y' } });
  assert.deepEqual([bar.plugins.length, bar.options.scales.x.grace], [1, '14%']);
});
