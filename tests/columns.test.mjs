// Thứ tự và ẩn hiện cột (dữ liệu giả, không gọi ra ngoài)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { arrange, move } = createRequire(import.meta.url)('../assets/js/common/columns.js');
const keys = ['a', 'b', 'c', 'd'];

test('chưa chỉnh gì thì giữ thứ tự gốc', () => {
  assert.deepEqual(arrange(keys).shown, keys);
});

test('cột ẩn bị bỏ; cột mới thêm sau này vẫn hiện, đứng sau cột vốn trước nó', () => {
  const saved = { o: ['d', 'a', 'b'], h: ['b'] };
  assert.deepEqual(arrange(keys, saved), { order: ['d', 'a', 'b', 'c'], shown: ['d', 'a', 'c'] });
});

test('cột đã bỏ khỏi bảng không còn trong danh sách; ẩn hết thì hiện lại hết', () => {
  assert.deepEqual(arrange(['a'], { o: ['z', 'a'], h: ['z'] }).shown, ['a']);
  assert.deepEqual(arrange(keys, { h: keys }).shown, keys);
});

test('dời cột', () => {
  assert.deepEqual(move(keys, 'a', 'c', true), ['b', 'c', 'a', 'd']);
  assert.deepEqual(move(keys, 'd', 'a', false), ['d', 'a', 'b', 'c']);
  assert.deepEqual(move(keys, 'b', 'b', true), keys);
});
