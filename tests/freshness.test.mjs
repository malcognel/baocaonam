/* nhãn cập nhật đến lúc nào */
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const window = { SD: {} };
new Function('window', fs.readFileSync(path.join(import.meta.dirname, '..', 'assets', 'js', 'shell', 'freshness.js'), 'utf8'))(window);
const { sources, when } = window.SD.freshness;

test('mỗi trang lấy đúng nguồn số', () => {
  assert.deepStrictEqual(sources('total'), ['sales', 'moments']);
  assert.deepStrictEqual(sources('m-items'), ['moments']);
  assert.deepStrictEqual(sources('overview'), ['sales']);
  assert.deepStrictEqual(sources('data'), ['sales', 'inv', 'moments']);
  assert.deepStrictEqual(sources('daily'), ['orders']);
  assert.deepStrictEqual(sources('d-marketing'), ['ads', 'orders']);
  assert.deepStrictEqual(sources('accounts'), []);
});

test('mốc thời gian đọc được: hôm nay, hôm qua, ngày cũ', () => {
  const now = new Date(2026, 11, 29, 12, 0);
  assert.equal(when(new Date(2026, 11, 29, 8, 54).toISOString(), now), 'hôm nay 08:54');
  assert.equal(when(new Date(2026, 11, 28, 23, 5).toISOString(), now), 'hôm qua 23:05');
  assert.equal(when(new Date(2026, 11, 25, 16, 50).toISOString(), now), '25/12 16:50');
});
