// Chạy: node --test tests/*.test.mjs   (Drive giả, không gọi ra ngoài)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.SD = globalThis.SD || {};
const cloudStore = require('../assets/js/cloud-store.js');

/* Drive giả: áp changes như action "patch" */
function fakeDrive(fail) {
  const server = { v: 1, updatedAt: 'u0', items: { p1: { id: 'p1', sku: 'A' } } };
  let n = 0;
  globalThis.SD.cloud = { cfg: () => ({ cloudUrl: 'x', cloudKey: 'x' }) };
  globalThis.SD.data = {
    kvSet: async () => {}, kvGet: async () => null,
    cloudCall: async (url, key, action, payload) => {
      if (fail) throw new Error('mất mạng');
      for (const [id, v] of Object.entries(payload.changes || {})) { if (v === null) delete server.items[id]; else server.items[id] = v; }
      server.updatedAt = 'u' + (++n);
      return { ok: true, data: structuredClone(server) };
    },
  };
  return server;
}

for (const [name, changes] of [
  ['thêm', { p2: { id: 'p2', sku: 'B' } }],
  ['sửa', { p1: { id: 'p1', sku: 'A2' } }],
  ['xóa', { p1: null }],
]) {
  test(`hàng hóa: ${name} rồi hoàn tác`, async () => {
    const server = fakeDrive();
    const store = cloudStore.store('products');
    const doc = await store.pull();
    const back = cloudStore.inverse(doc, changes);
    await store.save(changes);
    assert.notDeepEqual(server.items, doc.items);
    await store.save(back);
    assert.deepEqual(server.items, doc.items);
  });
  test(`hàng hóa: ${name} khi mất mạng thì báo lỗi, Drive không đổi`, async () => {
    const server = fakeDrive(true);
    await assert.rejects(cloudStore.store('products').save(changes), /mất mạng/);
    assert.deepEqual(server.items, { p1: { id: 'p1', sku: 'A' } });
  });
}
