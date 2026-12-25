import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { isDouble, shift, light, report, months } = require('../assets/js/hub/model.js');

const line = (d, ch, net) => ({ d, ch, net, key: d + ch, q: 1 });
const base = {
  days: {
    '2026-11-10': [['Engagement', 200, 1000, 10, 0]],
    '2026-12-10': [['Engagement', 300, 1000, 20, 0], ['Traffic_SHP', 100, 500, 25, 0]],
    '2026-12-12': [['Engagement', 600, 1000, 10, 0]],
  },
  history: { '2025-12': { fb: 1000, fee: 130, shopee: 200 } },
  lines: [line('2026-11-10', 'Shopee', 4000), line('2026-12-10', 'Shopee', 2000), line('2026-12-10', 'Facebook', 3000),
    line('2026-12-12', 'Zalo', 5000), line('2025-12-05', 'Facebook', 8000), line('2026-12-20', 'Facebook', 999)],
  targets: { '2026-12': { revenue: 20000, budget: 3000, cir: 15, shopee: 50, feePct: 10 } },
  m: '2026-12', mode: 'prev', noDouble: false, fee: false,
  orderKeys: (list) => list.map((l) => l.key),
  campBlock: (name) => (/SHP/.test(name) ? 'shopee' : 'social'),
};

test('ngày đôi và lùi tháng qua năm', () => {
  assert.deepEqual(['2026-12-12', '2026-01-01', '2026-12-11'].map(isDouble), [true, true, false]);
  assert.deepEqual([shift('2026-01', -1), shift('2026-12', -12)], ['2025-12', '2025-12']);
  assert.deepEqual(months(base.days, base.history, base.lines), ['2026-12', '2026-11', '2025-12']);
});

test('tính đến ngày cả hai nguồn đều có; chi gồm Meta và Shopee Ads; MER, CIR', () => {
  const r = report(base);
  assert.equal(r.upto, 12); // đơn ngày 20 chưa có số quảng cáo nên chưa tính
  assert.deepEqual([r.cur.sales, r.cur.metaSpend, r.cur.spend, r.cur.orders], [10000, 1000, 1050, 3]);
  assert.equal(r.mer, 10000 / 1050);
  assert.equal(r.cir, 0.105);
  assert.deepEqual(r.channels.map((c) => [c.id, c.sales, c.spend]), [['shopee', 2000, 150], ['social', 3000, 900], ['other', 5000, null]]);
  assert.deepEqual(r.channels.map((c) => [c.meta, c.shopeeAds, c.missing]), [[100, 50, false], [900, null, false], [null, null, false]]);
  const none = report({ ...base, targets: {} }).channels[0];
  assert.deepEqual([none.meta, none.shopeeAds, none.missing], [100, null, true]);
});

test('tháng chưa hết: so cùng số ngày, chi chỉ so phần Meta', () => {
  const r = report(base);
  assert.equal(r.delta.sales, (10000 - 4000) / 4000);
  assert.equal(r.delta.spend, (1000 - 200) / 200);
});

test('loại ngày đôi bỏ cả đơn lẫn quảng cáo ngày đó, không chấm tiến độ', () => {
  const r = report({ ...base, noDouble: true });
  assert.deepEqual([r.cur.sales, r.cur.metaSpend], [5000, 400]);
  assert.deepEqual([r.lights.revenue, r.lights.budget, r.lights.cir], [null, null, 'ok']);
});

test('gồm thuế, phí: theo % đã nhập, chỉ cộng vào phần Meta; chưa biết tỷ lệ thì báo', () => {
  assert.equal(report({ ...base, fee: true }).cur.spend, 1150);
  const none = report({ ...base, fee: true, targets: {} });
  assert.deepEqual([none.cur.spend, none.cur.feeMissing], [1000, true]);
});

test('tháng cũ chỉ có số cả tháng: tính được khi không loại ngày đôi', () => {
  const r = report({ ...base, m: '2025-12', fee: true });
  assert.deepEqual([r.cur.spend, r.cur.monthly], [1000 * 1.13 + 200, true]);
  const cut = report({ ...base, m: '2025-12', noDouble: true });
  assert.deepEqual([cut.cur.spend, cut.cir, cut.mer], [null, null, null]);
});

test('đèn: doanh thu và ngân sách theo tiến độ, CIR theo trần, thiếu số chi thì không báo xanh', () => {
  assert.deepEqual([light('revenue', 500, 1000, 0.5), light('revenue', 460, 1000, 0.5), light('revenue', 400, 1000, 0.5)], ['ok', 'near', 'miss']);
  assert.deepEqual([light('budget', 500, 1000, 0.5), light('budget', 540, 1000, 0.5), light('budget', 600, 1000, 0.5)], ['ok', 'near', 'miss']);
  assert.deepEqual([light('cir', 0.1, 0.12, 1, true), light('cir', 0.2, 0.12, 1, true), light('cir', 0.1, 0, 1)], ['unknown', 'miss', null]);
});

test('một tháng chưa biết % thuế phí thì không so chi và CIR', () => {
  const r = report({ ...base, fee: true });
  assert.deepEqual([r.delta.spend, r.delta.cir, r.delta.sales > 0], [undefined, undefined, true]);
});
