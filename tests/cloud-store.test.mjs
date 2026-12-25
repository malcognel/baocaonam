// Đánh dấu bản ghi đã xóa trong kho chung (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const S = require('../assets/js/cloud-store.js');

test('xóa thì ghi dấu; dấu không lẫn vào items; hoàn tác trả bản ghi và gỡ dấu', () => {
  const doc = S.split({ items: { a: { id: 'a' } } });
  const changes = S.removal(['a'], () => ({ skus: ['X'] }), 'T1');
  assert.deepEqual(changes, { a: null, 'gone:a': { at: 'T1', skus: ['X'] } });
  assert.deepEqual(S.inverse(doc, changes), { a: { id: 'a' }, 'gone:a': null });
  const after = S.split({ items: { 'gone:a': changes['gone:a'] } });
  assert.deepEqual([after.items, Object.keys(after.gone)], [{}, ['gone:a']]);
});
