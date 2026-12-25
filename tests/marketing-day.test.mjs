import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../assets/js/marketing/model.js');
require('../assets/js/marketing/rules.js');
const { productName, catalog, match, report } = require('../assets/js/marketing/day-model.js');

const line = (d, sku, name, q, ch = 'Facebook') => ({ d, sku, name, q, ch, net: q * 100, key: d + sku + ch });
const lines = [
  line('2026-12-20', 'PLC_MUSI_001-A', 'Vỏ gối lụa tơ tằm - Hồng pháp (French Rose/50cm x 75cm)', 2),
  line('2026-12-20', 'DUV_BAMB_002-SAG', 'Chăn chần sợi tre hữu cơ 2m x 2.2m - Xanh xô thơm (Sage)', 1),
  line('2026-12-18', 'BSE_BAMB_002-MST', 'Bộ chăn ga gối sợi tre tự nhiên 1.8m x 2m - Sọc xanh rêu (Moss Stripe)', 1, 'Shopee'),
];
const info = (name, campaign = 'Sunday_Engagement', objective = 'OUTCOME_ENGAGEMENT') => ({ name, campaign, objective });
const ads = {
  info: {
    a: info('Chăn chần sợi tre hữu cơ_SAGE_Dark_CAR_Product Focus'),
    b: info('Bộ chăn ga gối sợi tre tự nhiên_ALMOND_Dark_CAR'),
    c: info('Tuần mới, mood mới_Boost_VID'),
  },
  days: {
    '2026-12-17': [['a', 100, 1000, 10, 2]], '2026-12-18': [['a', 100, 1000, 10, 2]], '2026-12-19': [['a', 100, 1000, 10, 2]],
    '2026-12-20': [['a', 300, 1000, 10, 2], ['b', 200, 500, 5, 1], ['c', 50, 100, 1, 0]],
  },
};
const orderKeys = (list) => [...new Set(list.map((l) => l.key))];

test('tên sản phẩm bỏ cỡ, màu, tiền tố', () => {
  assert.deepEqual([
    productName(lines[0].name), productName(lines[1].name), productName('May yêu cầu - Ga sợi tre tự nhiên (Trơn/Q)'),
    productName('Bộ 2 vỏ gối sợi tre - Ca Cao (Cocoa)'), productName('Dây buộc tóc lụa tơ tằm size M - Đen'),
  ], ['Vỏ gối lụa tơ tằm', 'Chăn chần sợi tre hữu cơ', 'Ga sợi tre tự nhiên', 'Vỏ gối sợi tre', 'Dây buộc tóc lụa tơ tằm']);
});

test('khớp bài với sản phẩm: hữu cơ như tự nhiên, khớp đầu tên, bài không ghi sản phẩm thì bỏ', () => {
  const { keys } = catalog(lines);
  assert.deepEqual(match('Chăn chần sợi tre hữu cơ_SAGE_Dark_CAR', keys), { key: 'chăn chần sợi tre tự nhiên', color: 'SAGE' });
  assert.deepEqual(match('B2G1 (21 - 23/12)_Vỏ gối lụa_Dark_IMG', keys), { key: 'vỏ gối lụa tơ tằm', color: null });
  assert.equal(match('Sale30% (23/12)_Dark_IMG', keys), null);
});

test('một ngày: đánh giá sản phẩm, so giá với các ngày trước', () => {
  const r = report({ ads, lines, day: '2026-12-20', len: 1, block: 'all', orderKeys });
  assert.deepEqual(r.products.map((p) => [p.name, p.ads, p.qty, p.verdict]), [
    ['Chăn chần sợi tre hữu cơ', 1, 1, 'ok'],
    ['Bộ chăn ga gối sợi tre tự nhiên', 1, 0, 'waste'],
    ['Bài chưa gắn sản phẩm', 1, 0, null],
    ['Vỏ gối lụa tơ tằm', 0, 2, 'free'],
  ]);
  const a = r.ads.find((x) => x.id === 'a');
  assert.deepEqual([a.colorSold, a.qty, a.change], [1, 1, 2]); // 150 đ mỗi tin so với 50 đ
  assert.deepEqual([r.total.running, r.total.spend, r.total.orders, r.delta.spend], [3, 550, 2, 4.5]);
});

test('gộp 3 ngày tính cả đơn mấy hôm trước; lọc khối', () => {
  const r = report({ ads, lines, day: '2026-12-20', len: 3, block: 'all', orderKeys });
  assert.equal(r.products.find((p) => p.key === 'bộ chăn ga gối sợi tre tự nhiên').verdict, 'ok');
  const social = report({ ads, lines, day: '2026-12-20', len: 3, block: 'social', orderKeys });
  assert.equal(social.products.find((p) => p.key === 'bộ chăn ga gối sợi tre tự nhiên').verdict, 'waste'); // đơn Shopee không tính
});
