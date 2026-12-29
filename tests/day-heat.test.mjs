/* bản đồ nhiệt theo ngày: chọn tháng, năm để so */
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const window = { SD: { u: {}, vc: {} } };
new Function('window', fs.readFileSync(path.join(import.meta.dirname, '..', 'assets', 'js', 'common', 'day-heat.js'), 'utf8'))(window);
const pickMonths = window.SD.vc.dayHeatMonths;
const months = ['2026-12', '2026-11', '2026-01', '2025-12', '2025-11', '2024-12'];

test('không chọn gì thì giữ nguyên', () => {
  assert.deepStrictEqual(pickMonths(months, new Set(), new Set()), months);
});

test('chọn tháng: xếp theo năm, tháng liền kề qua năm vẫn cạnh nhau', () => {
  assert.deepStrictEqual(pickMonths(months, new Set(['12', '01']), new Set()), ['2026-12', '2026-01', '2025-12', '2024-12']);
});

test('chọn tháng và năm: chỉ lấy phần giao', () => {
  assert.deepStrictEqual(pickMonths(months, new Set(['12']), new Set(['2026', '2024'])), ['2026-12', '2024-12']);
  assert.deepStrictEqual(pickMonths(months, new Set(['01']), new Set(['2024'])), []);
});
