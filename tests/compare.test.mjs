// So kỳ trước (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const K = require('../assets/js/common/compare.js');

test('kỳ để so: từ ngày 01 thì cùng ngày tháng trước, còn lại là khoảng liền trước', () => {
  assert.deepEqual(K.prevRange('2026-12-01', '2026-12-25'), { from: '2026-11-01', to: '2026-11-25' });
  assert.deepEqual(K.prevRange('2026-11-01', '2026-11-30'), { from: '2026-10-01', to: '2026-10-31' });
  assert.deepEqual(K.prevRange('2026-03-01', '2026-03-30'), { from: '2026-02-01', to: '2026-02-28' });
  assert.deepEqual(K.prevRange('2026-12-08', '2026-12-14'), { from: '2026-12-01', to: '2026-12-07' });
  assert.equal(K.monthBack('2026-03-31'), null);
  assert.equal(K.monthBack('2026-01-05'), '2025-12-05');
});

test('dãy theo ngày và phần trăm thay đổi', () => {
  const s = K.series([{ d: '2026-12-01', ch: 'a', net: 5 }, { d: '2026-12-03', ch: 'a', net: 2 }, { d: '2026-11-01', ch: 'a', net: 9 }], (l) => l.ch, '2026-12-03', 3);
  assert.deepEqual(s.get('a'), [5, 0, 2]);
  assert.deepEqual([K.change(12, 10), K.change(5, 0), K.change(0, 0), K.change(5, undefined)], [0.2, null, 0, undefined]);
  assert.equal(K.change(null, 0.2), undefined); // kỳ này không tính được thì không phải giảm 100%
});

test('fullEnd: bỏ hôm nay và ngày nhập file cuối ra khỏi phần đem so', () => {
  const at = '2026-12-29T05:00:00.000Z'; // giữa trưa 29/12
  assert.equal(K.fullEnd('2026-12-29', '2026-12-30', at), '2026-12-28');
  assert.equal(K.fullEnd('2026-12-30', '2026-12-30'), '2026-12-29');
  assert.equal(K.fullEnd('2026-11-30', '2026-12-30', at), '2026-11-30');
});
