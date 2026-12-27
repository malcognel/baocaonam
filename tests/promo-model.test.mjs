import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.SD = globalThis.SD || {};
require('../assets/js/orders/discount.js');
require('../assets/js/orders/sale-model.js');
const S = require('../assets/js/orders/promo-model.js');

const goods = [{ sku: 'A', name: 'Gối', unit: 'Cái' }];
const fill = (type, rule, more) => Object.assign(S.programForm(null, type), { name: 'CT' }, more, { rule: Object.assign(S.programForm(null, type).rule, rule) });

test('mỗi hình thức: kiểm lỗi và chữ ở cột Mức', () => {
  assert.equal(S.programError(fill('bill', {})), 'Chưa nhập mức giảm lớn hơn 0.');
  assert.equal(S.programError(fill('bill', { amount: 120 })), 'Giảm theo % không quá 100.');
  assert.equal(S.valueText(fill('bill', { amount: 50000, unit: 'amt' })), '50.000đ');
  assert.equal(S.programError(fill('item', { amount: 10 })), 'Chưa chọn hàng hóa được giảm.');
  const tier = (tiers) => fill('tier', { groups: [{ rows: goods, tiers }] });
  assert.equal(S.programError(tier([{ from: 2, to: 3, off: 10 }, { from: 3, to: '', off: 20 }])), 'Các mức đang chồng lên nhau.');
  assert.equal(S.programError(tier([{ from: 2, to: 3, off: 10 }, { from: 4, to: '', off: 20 }])), '');
  assert.equal(S.valueText(tier([{ from: 2, to: 3, off: 10 }, { from: 4, to: '', off: 20 }])), 'đến 20%');
  assert.equal(S.programError(fill('gift', { rows: [{ sku: 'A', q: 0 }] })), 'Số lượng hàng được tặng phải lớn hơn 0.');
  assert.equal(S.valueText(fill('bxgy', { buy: [{ sku: 'A', q: 2 }], give: [{ sku: 'B', q: 1 }] })), 'mua 2 tặng 1');
  assert.equal(S.valueText(fill('bxgy', { mode: 'cheapest', buy: [{ sku: 'A', q: 3 }], n: 1 })), 'mua 3 tặng 1');
});

test('ngày, giờ, cửa hàng, nhóm khách, điều kiện', () => {
  const ok = { amount: 10 };
  assert.match(S.programError(fill('bill', ok, { from: '2027-02-02', to: '2027-02-01' })), /Ngày bắt đầu/);
  assert.match(S.programError(fill('bill', ok, { t1: '25:00' })), /chưa đúng/);
  assert.match(S.programError(fill('bill', ok, { t1: '10:00', t2: '9:00' })), /Giờ kết thúc/);
  assert.match(S.programError(fill('bill', ok, { stores: [] })), /cửa hàng/);
  assert.match(S.programError(fill('bill', ok, { who: '' })), /nhóm khách/);
  assert.match(S.programError(fill('bill', ok, { cond: { mode: 'total', min: '' } })), /tổng tiền hàng/);
});

test('bản ghi gọn: bỏ dòng trống và khóa không dùng; lưu rồi đọc lại đủ', () => {
  const f = fill('item', { amount: 10, rows: [...goods, { sku: '', name: '' }] }, { days: [2, 1], t1: '8:00', note: ' ghi chú ' });
  const rec = S.programRecord(f);
  assert.deepEqual(rec, { name: 'CT', type: 'item', value: '10%', note: ' ghi chú ', rule: { unit: 'pct', amount: 10, by: 'goods', rows: goods }, days: [1, 2], t1: '08:00' });
  const edits = S.savePromo('p1', rec).edits;
  assert.equal(edits['promo:p1'].note, 'ghi chú');
  const [p] = S.promos(edits);
  assert.deepEqual([p.id, p.type, p.rule.rows.length, S.typeName(p)], ['p1', 'item', 1, 'Giảm giá hàng hóa']);
  assert.deepEqual(S.programForm(p).rule, rec.rule);
});

test('chương trình khai kiểu cũ vẫn mở được', () => {
  const old = { name: 'Cũ', kind: 'multi', value: 'mua 2 giảm 15%', note: '' };
  assert.equal(S.typeName(old), 'Mua nhiều ưu đãi');
  assert.equal(S.programForm(old).type, 'tier');
  assert.equal(S.programForm(old).rule.groups.length, 1);
});

test('voucher: kiểm, lưu, xóa, trạng thái', () => {
  const v = { issuer: ' SUNDAY ', name: 'V100', face: '100000', from: '2027-01-01', to: '2027-01-31', stores: null, note: '' };
  assert.equal(S.voucherError({ ...v, face: 0 }), 'Mệnh giá phải lớn hơn 0.');
  assert.equal(S.voucherError(v), '');
  const edits = S.saveVoucher('v1', v).edits;
  assert.deepEqual(edits['voucher:v1'], { issuer: 'SUNDAY', name: 'V100', face: 100000, from: '2027-01-01', to: '2027-01-31' });
  assert.equal(S.vouchers(edits)[0].id, 'v1');
  assert.deepEqual(['2026-12-31', '2027-01-15', '2027-02-01'].map((d) => S.voucherStatus(edits['voucher:v1'], d)), ['Chưa áp dụng', 'Đang áp dụng', 'Hết hạn']);
  assert.deepEqual(S.removeVoucher('v1'), { edits: { 'voucher:v1': null } });
});

test('chương trình khai kiểu cũ: đổi tên, ngừng theo dõi không bị đòi khai lại mức', () => {
  for (const kind of ['pct', 'amt', 'multi', 'gift', 'ship']) {
    const form = S.programForm({ name: 'Cũ', kind, value: '10%', note: '' });
    form.stopped = true;
    assert.equal(S.programError(form), '', kind);
    const rec = S.programRecord(form);
    assert.deepEqual([rec.kind, rec.value, rec.stopped, rec.type], [kind, '10%', true, undefined], kind);
  }
});
