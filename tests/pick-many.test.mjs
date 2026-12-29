/* chọn nhiều nguồn, kênh */
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const window = { SD: {} };
new Function('window', fs.readFileSync(path.join(import.meta.dirname, '..', 'assets', 'js', 'common', 'pick-many.js'), 'utf8'))(window);
const { pickMany, pickList, toggleCm } = window.SD;
const all = ['onl', 'off', 'kg', 'mo'];
const run = (sel, key) => [...pickMany(new Set(sel), key, all)].sort();

test('đang tất cả thì bấm một mục là xem riêng mục đó', () => {
  assert.deepStrictEqual(run(all, 'off'), ['off']);
});

test('bấm thêm thì cộng gộp, bấm lại thì bỏ', () => {
  assert.deepStrictEqual(run(['off'], 'mo'), ['mo', 'off']);
  assert.deepStrictEqual(run(['off', 'mo'], 'off'), ['mo']);
});

test('bỏ hết hoặc chọn đủ thì về tất cả', () => {
  assert.deepStrictEqual(run(['off'], 'off'), [...all].sort());
  assert.deepStrictEqual(run(['onl', 'off', 'kg'], 'mo'), [...all].sort());
});

test('kênh theo tên: rỗng là tất cả', () => {
  assert.deepStrictEqual(pickList([], 'Shopee', ['Shopee', 'Meta', 'Web']), ['Shopee']);
  assert.deepStrictEqual(pickList(['Shopee'], 'Shopee', ['Shopee', 'Meta', 'Web']), []);
});

test('mặt nạ kênh SUNDAY', () => {
  assert.equal(toggleCm(7, 1), 1);
  assert.equal(toggleCm(1, 2), 3);
  assert.equal(toggleCm(3, 1), 2);
  assert.equal(toggleCm(3, 4), 7);
  assert.equal(toggleCm(2, 2), 7);
});
