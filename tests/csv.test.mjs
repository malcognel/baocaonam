// File CSV không được lộ giá trị của máy (Infinity, NaN)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const win = {};
new Function('window', readFileSync(new URL('../assets/js/util.js', import.meta.url), 'utf8'))(win);

test('ô CSV: vô hạn ghi ∞, không tính được thì để trống, có dấu phẩy thì bọc ngoặc', () => {
  const line = win.SD.u.toCsv(['a'], [[Infinity, NaN, null, 0, 'x,y']]).split('\r\n')[1];
  assert.equal(line, '∞,,,0,"x,y"');
});
