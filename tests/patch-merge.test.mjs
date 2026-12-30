/* Hai máy sửa cùng một bản ghi: máy chủ gộp theo từng ô (Code.gs), web gộp đơn lúc đồng bộ (daily-sync.js). Dữ liệu giả. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const C = require('../apps-script/Code.gs');
const R = require('../apps-script/Rules.gs');
const S = require('../assets/js/daily-sync.js');

const merge = (what, changes, base, items) => C.rebase(what, changes, base, items);

test('hai máy sửa hai ô của một bản ghi thì giữ cả hai; cùng một ô thì máy lưu sau thắng', () => {
  const was = { name: 'Áo', price: 100, unit: 'cái' };
  const server = { a: { name: 'Áo dài', price: 100, unit: 'bộ' } };
  const mine = { a: { name: 'Áo', price: 120, unit: 'chiếc' } };
  assert.deepEqual(merge('products', mine, { a: was }, server).a, { name: 'Áo dài', price: 120, unit: 'chiếc' });
});

test('máy cũ không gửi bản gốc thì ghi đè cả bản ghi như trước; lệnh xóa vẫn là xóa', () => {
  const server = { a: { n: 2 } };
  assert.deepEqual(merge('products', { a: { n: 1 } }, undefined, server), { a: { n: 1 } });
  assert.deepEqual(merge('products', { a: null }, { a: { n: 1 } }, server), { a: null });
});

test('ô đã bỏ thì không sống lại, ô máy khác thêm thì còn', () => {
  const out = merge('customers', { a: { name: 'A' } }, { a: { name: 'A', note: 'cũ' } }, { a: { name: 'A', note: 'cũ', tag: 1 } });
  assert.deepEqual(out.a, { name: 'A', tag: 1 });
});

test('hai máy cùng tạo một bản ghi thì gộp ô; bản ghi mới thì giữ nguyên', () => {
  assert.deepEqual(merge('targets', { m: { mo: 5 } }, { m: null }, { m: { cir: 15 } }).m, { cir: 15, mo: 5 });
  assert.deepEqual(merge('targets', { m: { mo: 5 } }, { m: null }, {}).m, { mo: 5 });
});

test('mục tiêu: tổng SUNDAY tính lại sau khi gộp hai cửa hàng', () => {
  const was = { off: 1, kg: 2, onl: 3, sd: 6 };
  const out = merge('targets', { m: { off: 1, kg: 20, onl: 3, sd: 24 } }, { m: was }, { m: { off: 10, kg: 2, onl: 3, sd: 15 } });
  assert.deepEqual(out.m, { off: 10, kg: 20, onl: 3, sd: 33 });
});

test('quyền xét trên bản đã gộp: máy giữ bản cũ không khôi phục đơn máy khác đã xóa', () => {
  const was = { note: '' }, server = { 'edit:k': { note: '', del: true } };
  const mine = merge('orders', { 'edit:k': { note: 'gọi trước' } }, { 'edit:k': was }, server);
  assert.deepEqual(mine['edit:k'], { note: 'gọi trước', del: true });
  assert.equal(R.allowed(R.permsOf('sales'), 'orders', mine, server).skipped, 0);
});

test('đơn gõ tay cũng gộp theo từng ô lúc đồng bộ', () => {
  const base = { 'manual:1': { note: '', st: 'mới', lines: [{ q: 1 }] } };
  const server = { 'manual:1': { note: '', st: 'xong', lines: [{ q: 1 }] } };
  const mine = { 'manual:1': { note: 'gói quà', st: 'mới', lines: [{ q: 2 }] } };
  assert.deepEqual(S.rebase(mine, base, server)['manual:1'], { note: 'gói quà', st: 'xong', lines: [{ q: 2 }] });
});

test('hoàn tác lấy bản vừa ghi làm gốc: chỉ trả ô mình đã sửa, giữ ô máy khác', () => {
  const before = { a: { name: 'Áo', price: 100 } }, sent = { a: { name: 'Áo', price: 120 } };
  const server = { a: { name: 'Áo dài', price: 120 } };
  assert.deepEqual(merge('products', before, sent, server).a, { name: 'Áo dài', price: 100 });
  // hoàn tác một lần xóa: dựng lại bản ghi
  assert.deepEqual(merge('products', before, { a: null }, {}).a, before.a);
});
