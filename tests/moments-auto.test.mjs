/* tự đọc lại số moments khi đang xem */
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const window = { SD: {}, scrollY: 0, scrollTo() {} };
const doc = { visibilityState: 'visible', activeElement: null, popup: null, querySelector() { return this.popup; } };
const load = (f) => new Function('window', 'document', fs.readFileSync(path.join(import.meta.dirname, '..', 'assets', 'js', f), 'utf8'))(window, doc);
load('shell/freshness.js');
load('moments/auto.js');
const SD = window.SD;

const setup = (route, next) => {
  const S = { route, mom: { updatedAt: 'a', readAt: 0 }, renders: 0, render() { this.renders++; } };
  let reads = 0;
  SD.loadMoments = async () => { reads++; S.mom = { updatedAt: next, readAt: 1e9 }; };
  return { S, reads: () => reads };
};

test('đủ 5 phút và có số mới thì vẽ lại', async () => {
  const t = setup('total', 'b');
  await SD.momAuto.tick(t.S, 1e9);
  assert.deepStrictEqual([t.reads(), t.S.renders], [1, 1]);
});

test('số không đổi thì không vẽ lại', async () => {
  const t = setup('moments', 'a');
  await SD.momAuto.tick(t.S, 1e9);
  assert.deepStrictEqual([t.reads(), t.S.renders], [1, 0]);
});

test('chưa đủ 5 phút, trang không dùng moments, hoặc đang mở popup thì không đọc', async () => {
  const early = setup('moments', 'b');
  await SD.momAuto.tick(early.S, 60000);
  const other = setup('d-orders', 'b');
  await SD.momAuto.tick(other.S, 1e9);
  const data = setup('data', 'b');
  await SD.momAuto.tick(data.S, 1e9);
  const open = setup('total', 'b');
  doc.popup = {};
  await SD.momAuto.tick(open.S, 1e9);
  doc.popup = null;
  assert.deepStrictEqual([early.reads(), other.reads(), data.reads(), open.reads()], [0, 0, 0, 0]);
});

test('có số mới lúc đang mở popup thì vẽ khi đóng popup', async () => {
  const t = setup('total', 'b');
  SD.loadMoments = async () => { t.S.mom = { updatedAt: 'b', readAt: 1e9 }; doc.popup = {}; };
  await SD.momAuto.tick(t.S, 1e9);
  assert.equal(t.S.renders, 0);
  doc.popup = null;
  await SD.momAuto.tick(t.S, 1e9 + 30000);
  assert.equal(t.S.renders, 1);
});
