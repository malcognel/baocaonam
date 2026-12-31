import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { monthly } = require('../assets/js/marketing/history.js');

const base = {
  history: { '2026-06': { fb: 1000, shopee: 200, fee: 130 }, '2026-07': { fb: 3000, fee: 390 } },
  days: { '2026-08-01': [['Engagement', 500, 0, 0, 0], ['Traffic_SHP', 100, 0, 0, 0]] },
  lines: [{ d: '2026-06-02', ch: 'Shopee', net: 6000 }, { d: '2026-06-03', ch: 'Facebook', net: 6000 }, { d: '2026-07-01', ch: 'Zalo', net: 9000 }],
  orderKeys: (l) => l,
  campBlock: (name) => (/SHP/.test(name) ? 'shopee' : 'social'),
};

test('nối số cũ theo tháng với số Meta theo ngày, mới nhất trước', () => {
  const rows = monthly({ ...base, block: 'all' });
  assert.deepEqual(rows.map((r) => [r.m, r.fb, r.shopee, r.spend, r.daily, r.missing]),
    [['2026-08', 600, null, 600, true, true], ['2026-07', 3000, null, 3000, false, true], ['2026-06', 1000, 200, 1200, false, false]]);
  assert.equal(rows[2].cir, 0.1);
  assert.equal(rows[2].fee, 130);
});

test('lọc theo khối: chi phí và doanh thu cùng khối', () => {
  const shp = monthly({ ...base, block: 'shopee' }).find((r) => r.m === '2026-06');
  assert.deepEqual([shp.sale, shp.fb, shp.shopee, shp.spend, shp.fee], [6000, 0, 200, 200, null]);
  const social = monthly({ ...base, block: 'social' }).find((r) => r.m === '2026-06');
  assert.deepEqual([social.sale, social.spend, social.shopee, social.missing], [6000, 1000, null, false]);
});

test('tháng hiện tại chỉ tính đến ngày MTD của trang', () => {
  const lines = [{ d: '2026-08-01', ch: 'Shopee', net: 5000 }, { d: '2026-08-02', ch: 'Shopee', net: 7000 }];
  const [aug] = monthly({ ...base, lines, block: 'all', end: '2026-08-01' });
  assert.deepEqual([aug.m, aug.sale, aug.spend], ['2026-08', 5000, 600]);
});

test('số theo ngày của agency cũ ghép vào days, ngày đã có số Meta thì giữ', () => {
  const api = createRequire(import.meta.url)('../assets/js/marketing/api.js');
  const doc = { days: { '2026-08-01': [['A', 5, 1, 1, 1]] }, history: { '2026-07': { days: { '2026-07-31': [700, 7] } }, '2026-08': { days: { '2026-08-01': [9, 9] } } } };
  const out = api.withOld(doc);
  assert.deepEqual(out.days['2026-07-31'], [['Facebook (agency cũ)', 700, null, null, 7]]);
  assert.deepEqual(out.days['2026-08-01'], [['A', 5, 1, 1, 1]]);
  assert.equal(Object.keys(doc.days).length, 1);
});

test('agency cũ không có lượt hiển thị, lượt bấm: để null chứ không phải 0', () => {
  const M = createRequire(import.meta.url)('../assets/js/marketing/model.js');
  const days = { '2026-07-31': [['Facebook (agency cũ)', 700, null, null, 7]] };
  const { total } = M.build({ days, lines: [], month: '2026-07', block: 'all', orderKeys: () => [] });
  assert.deepEqual([total.impr, total.clicks, total.ctr], [null, null, null]);
  const [c] = M.campaigns({ days, month: '2026-07', block: 'all', end: '2026-07-31' });
  assert.deepEqual([c.impr, c.clicks, c.ctr], [null, null, null]);
});
