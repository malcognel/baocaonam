// Hai tab chung IndexedDB: tab kia đã đồng bộ và Drive không đổi thì tab này vẫn phải lấy bản trên máy, không giữ bản cũ
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const order = { src: 'Nhập tay', t: '2026-12-30T10:00', note: 'tab A vừa ghi', lines: [] };
const kv = new Map([
  ['orders', { orders: { 'manual:1': order }, edits: {}, files: [] }],
  ['orders_base', { 'manual:1': order }],
  ['orders_rev', { at: 'moc-1', role: 'manager' }],
]);
let shown = { orders: {}, edits: {}, files: [] }; // bản tab này đang giữ, cũ hơn
let pulls = 0;
globalThis.document = { querySelector: () => null };
globalThis.SD = {
  state: { perms: { role: 'manager', orders: { add: true } } },
  data: { kvGet: async (k) => kv.get(k), kvSet: async (k, v) => { kv.set(k, v); }, saveOrders: async () => {}, cloudCall: async () => ({ rev: { orders: 'moc-1' } }) },
  cloud: { cfg: () => ({ cloudUrl: 'x', cloudKey: 'y' }) },
  cloudStore: { seen: {}, store: () => ({ pull: async () => { pulls++; return { updatedAt: 'moc-1', items: kv.get('orders_base') }; } }) },
  daily: { load: async () => shown, save: async () => {}, cached: () => shown, set: (next) => { shown = next; } },
};
createRequire(import.meta.url)('../assets/js/daily-sync.js');

test('Drive không đổi: tab cũ lấy bản trên máy và không tải lại cả tệp', async () => {
  await globalThis.SD.daily.sync();
  assert.equal(globalThis.SD.daily.syncError, null);
  assert.equal(shown.orders['manual:1'].note, 'tab A vừa ghi');
  assert.equal(pulls, 0);
});
