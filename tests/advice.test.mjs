import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const A = createRequire(import.meta.url)('../assets/js/marketing/advice.js');
const ad = (o) => Object.assign({ goal: 'msgs', spend: 300000, msgs: 10, clicks: 100, impr: 5000, ctr: 0.02, change: null, key: 'k', qty: 2, color: null, colorSold: null }, o);
const avg = { msgs: 30000, clicks: 3000, ctr: 0.02 };

test('bài chi nhiều không có tin nhắn thì đỏ, chi ít thì chưa kết luận', () => {
  assert.equal(A.ad(ad({ msgs: 0 }), avg).level, 'bad');
  assert.equal(A.ad(ad({ msgs: 0, spend: 40000 }), avg).level, 'info');
});

test('tin nhắn rẻ: có bán thì xanh, chưa bán thì vàng và không khuyên tăng tiền', () => {
  assert.equal(A.ad(ad({ msgs: 20 }), avg).level, 'good');
  assert.equal(A.ad(ad({ msgs: 20, qty: 0 }), avg).level, 'warn');
});

test('ô số: CTR thấp đỏ, ít hiển thị thì không chấm, bình thường thì không tô', () => {
  assert.equal(A.adCell('ctr', ad({ ctr: 0.01 }), avg).level, 'bad');
  assert.equal(A.adCell('ctr', ad({ ctr: 0.01, impr: 100 }), avg), null);
  assert.equal(A.adCell('cpmsg', ad({}), avg), null);
});

test('sản phẩm và CIR so với trần; chưa đặt trần thì không chấm', () => {
  const p = { verdict: 'ok', ads: 2, qty: 3, msgs: 4, spend: 500000, cir: 0.3 };
  assert.equal(A.product(p, 0.15).level, 'bad');
  assert.equal(A.product(p, null), null);
  assert.equal(A.product({ verdict: 'waste', ads: 1, msgs: 0, spend: 200000 }, null).level, 'bad');
  assert.equal(A.cir(0.1, 0.15, 'channel', true).level, 'info');
  assert.equal(A.cir(0.16, 0.15, 'day').level, 'warn');
});

test('trung bình tính riêng theo mục tiêu của bài', () => {
  const m = A.averages([ad({ spend: 100000, msgs: 10 }), ad({ goal: 'clicks', spend: 90000, clicks: 30 })]);
  assert.equal(m.msgs, 10000);
  assert.equal(m.clicks, 3000);
});
