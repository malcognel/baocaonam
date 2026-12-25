/* Đăng xuất trên máy dùng chung: không để lại bản lưu nào. IndexedDB giả, dữ liệu giả. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const kv = new Map();
const later = (fn) => setTimeout(fn, 0);
const request = (result) => { const r = { result }; later(() => r.onsuccess && r.onsuccess()); return r; };
globalThis.indexedDB = {
  open: () => request({
    transaction: () => {
      const tx = {
        objectStore: () => ({
          get: (k) => request(kv.get(k)),
          put: (v, k) => { kv.set(k, v); later(() => tx.oncomplete()); },
          delete: (k) => { kv.delete(k); later(() => tx.oncomplete()); },
        }),
      };
      return tx;
    },
  }),
};
globalThis.localStorage = { removeItem() {} };
globalThis.location = {};

const require = createRequire(import.meta.url);
require('../assets/js/data.js');
const session = require('../assets/js/accounts/session.js');
session.reload = () => {};

/* mọi kho Drive khai trong mã nguồn đều có một bản lưu cloud_<tên> trên máy */
const js = new URL('../assets/js/', import.meta.url);
const stores = readdirSync(js, { recursive: true }).filter((f) => String(f).endsWith('.js'))
  .flatMap((f) => [...readFileSync(new URL(String(f).replace(/\\/g, '/'), js), 'utf8').matchAll(/cloudStore\.store\('(\w+)'\)/g)].map((m) => m[1]));

test('đăng xuất xóa mọi bản lưu, kể cả khách hàng', async () => {
  assert.ok(stores.includes('customers'));
  const keys = [...new Set(stores)].map((s) => 'cloud_' + s);
  for (const k of [...keys, 'sales', 'inv', 'reset_backup', 'orders_base', 'cloud_marketing', 'mkt_todo']) kv.set(k, { secret: k });
  kv.set('orders', { orders: { a: { cust: 'Khách giả' } } });
  await session.signOut();
  assert.deepEqual([...kv.keys()], ['orders']);
  assert.deepEqual(kv.get('orders').orders, {});
});
