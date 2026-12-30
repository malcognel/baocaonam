// Marketing: ngày đủ số, giá tin nhắn bỏ chiến dịch Shopee, gộp tuần, câu kết luận (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
req('../assets/js/common/compare.js');
req('../assets/js/hub/model.js');
const M = req('../assets/js/marketing/model.js');
const I = req('../assets/js/marketing/insight.js');
const { orderKeys } = req('../assets/js/orders/analysis.js');

const days = {
  '2026-12-27': [['Tin nhắn T12', 100000, 1000, 10, 4], ['Sunday_Traffic_SHP', 500000, 500, 5, 1]],
  '2026-12-28': [['Tin nhắn T12', 300000, 2000, 20, 4]],
};
const line = (d, ch, net) => ({ key: d + ch, d, ch, net, q: 1 });
const lines = [line('2026-12-27', 'Facebook', 1000000), line('2026-12-28', 'Shopee', 2000000)];

test('ngày đủ số: dừng trước ngày nhập đơn cuối và ngày kéo quảng cáo cuối', () => {
  const at = (d) => new Date(2026, 11, d, 16, 0).toISOString();
  assert.equal(I.fullDay('2026-12-30', at(29), at(30)), '2026-12-28');
  assert.equal(I.fullDay('2026-12-30', at(30), at(28)), '2026-12-27');
  assert.equal(I.fullDay('2026-12-30', undefined, undefined), '2026-12-29');
});

test('giá tin nhắn không tính chiến dịch Shopee, tiền quảng cáo vẫn tính đủ', () => {
  const [a] = I.daily({ days, lines, from: '2026-12-27', to: '2026-12-27', block: 'all' });
  assert.deepEqual([a.spend, a.msgs, a.price], [600000, 5, 25000]);
  const shopee = I.daily({ days, lines, from: '2026-12-27', to: '2026-12-27', block: 'shopee' })[0];
  assert.equal(shopee.price, null);
  const total = M.build({ days, lines, month: '2026-12', block: 'all', orderKeys }).total;
  assert.deepEqual([total.spend, total.cpmsg], [900000, 50000]);
});

test('ngày có tin nhắn mà không chi thì không có giá', () => {
  const [a] = I.daily({ days: { '2026-12-27': [['Tin nhắn', 0, 0, 0, 2]] }, lines: [], from: '2026-12-27', to: '2026-12-27', block: 'all' });
  assert.equal(a.price, null);
});

test('gộp tuần bắt đầu thứ Hai, tuần thiếu ngày được đánh dấu', () => {
  const w = I.weeks(I.daily({ days, lines, from: '2026-12-27', to: '2026-12-28', block: 'all' }));
  assert.deepEqual(w.map((x) => [x.from, x.n, x.partial]), [['2026-12-27', 1, true], ['2026-12-28', 1, true]]);
  assert.equal(w[1].cir, 0.15);
  assert.equal(w[1].price, 75000);
});

test('doanh thu cộng dồn đến ngày đang tính', () => {
  assert.deepEqual(I.cumulative(lines, '2026-12', 28).slice(25), [0, 1000000, 3000000]);
});

test('kết luận: chậm tiến độ là để ý, vượt trần nhiều là xấu, thiếu Shopee Ads thì chưa chắc', () => {
  const base = { sales: 262e6, target: 310e6, upto: 28, len: 31, cir: 0.1, ceil: 0.15, missing: false, price: 40000 };
  assert.equal(I.verdict(base).state, 'near');
  assert.equal(I.verdict({ ...base, sales: 290e6 }).state, 'ok');
  assert.equal(I.verdict({ ...base, sales: 290e6, cir: 0.2 }).state, 'miss');
  const open = I.verdict({ ...base, sales: 290e6, missing: true });
  assert.equal(open.state, 'unknown');
  assert.match(open.todo, /Shopee Ads/);
  const none = I.verdict({ sales: 0, upto: 0, len: 31, cir: null, ceil: null });
  assert.equal(none.lines.length, 1);
});

test('giá tin nhắn: ngưỡng ngày và tuần khác nhau', () => {
  assert.deepEqual([I.priceState(41000, 'day'), I.priceState(64000, 'day'), I.priceState(64001, 'day')], ['ok', 'near', 'miss']);
  assert.deepEqual([I.priceState(45000, 'week'), I.priceState(63001, 'week'), I.priceState(null, 'week')], ['ok', 'miss', null]);
});
