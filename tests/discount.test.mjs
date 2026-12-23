// Phân loại giảm giá (dữ liệu giả, không gọi ra ngoài)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.SD = globalThis.SD || {};
const edits = require('../assets/js/daily-edits.js');
const D = require('../assets/js/orders/discount.js');

const line = (q, price, disc, dk) => Object.assign({ sku: 'A', name: 'A', q, price, disc, gross: q * price, total: q * price - disc }, dk ? { dk } : {});

test('đơn từ file: đoán loại từ số tiền', () => {
  assert.equal(D.lineKind(line(1, 100000, 0)), '');
  assert.equal(D.lineKind(line(1, 100000, 100000)), 'gift');
  assert.equal(D.lineKind(line(2, 100000, 30000)), 'pct');
  assert.equal(D.lineKind(line(1, 299000, 50000)), 'amt');
});

test('loại đã chọn thắng loại đoán; quà giá 0đ vẫn là tặng kèm', () => {
  assert.equal(D.lineKind(line(3, 100000, 30000, 'multi')), 'multi');
  assert.equal(D.lineKind(line(1, 0, 0, 'gift')), 'gift');
  assert.equal(D.lineKind(line(1, 100000, 0, 'pct')), '');
});

test('các loại của một đơn gồm dòng hàng, phiếu và phí giao', () => {
  const o = { voucher: 15000, shipOff: 5000, lines: [line(1, 100000, 10000), line(1, 80000, 0)] };
  assert.deepEqual(D.names(o), ['Giảm %', 'Giảm tiền', 'Giảm phí giao']);
  assert.equal(D.voucherKind(Object.assign({}, o, { vk: 'pct' })), 'pct');
});

test('tính theo phần trăm', () => {
  assert.equal(D.fromPct(299000, 15), 44850);
  assert.equal(D.pctOf(44850, 299000), 15);
  assert.equal(D.pctOf(10, 0), 0);
});

test('sửa loại trên đơn từ file chỉ lưu phần khác; không chọn gì thì không thành đã sửa', () => {
  const base = { src: 'KiotViet', id: 'DH1', t: '2026-01-05T10:00', ch: 'Shopee', st: 'Hoàn thành', voucher: 0, lines: [line(1, 100000, 10000)] };
  const view = () => edits.apply({ k: base }, {}).k;
  assert.equal(edits.diff(base, view()), null);
  const form = view();
  form.lines[0].dk = 'multi';
  form.shipOff = 5000;
  const entry = edits.diff(base, form);
  assert.deepEqual(entry, { shipOff: 5000, lines: { 'A#1': { dk: 'multi' } } });
  const after = edits.apply({ k: base }, { k: entry }).k;
  assert.equal(after.lines[0].dk, 'multi');
  assert.equal(after.shipOff, 5000);
  assert.equal(edits.lineOf(after.lines[0]).dk, 'multi');
});
