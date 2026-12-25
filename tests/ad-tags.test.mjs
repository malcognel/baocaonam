import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../assets/js/marketing/model.js');
require('../assets/js/marketing/rules.js');
const { report, needsTag } = require('../assets/js/marketing/day-model.js');
const { problem, spread } = require('../assets/js/marketing/tags.js');

const line = (d, sku, name, q) => ({ d, sku, name, q, ch: 'Facebook', net: q * 100, key: d + sku });
const lines = [line('2026-12-20', 'A_1-X', 'Vỏ gối lụa - Đỏ', 2), line('2026-12-20', 'B_1-X', 'Chăn sợi tre - Xanh', 1)];
const ads = {
  info: { mix: { name: 'Tổng hợp mừng Giáng sinh_IMG', campaign: 'Sunday_Engagement', objective: 'OUTCOME_ENGAGEMENT' } },
  days: { '2026-12-20': [['mix', 200, 1000, 20, 4]] },
};
const orderKeys = (list) => [...new Set(list.map((l) => l.key))];
const run = (tags) => report({ ads, lines, day: '2026-12-20', len: 1, block: 'all', orderKeys, tags });

test('bài nhiều sản phẩm: chi chia theo tỷ trọng, doanh thu không chia', () => {
  const r = run({ mix: { parts: [
    { key: 'vỏ gối lụa', name: 'Vỏ gối lụa', pct: 25 },
    { key: 'chăn sợi tre', name: 'Chăn sợi tre', pct: 45 },
    { key: 'ga giường', name: 'Ga giường', pct: 30 },
  ] } });
  assert.deepEqual(r.products.map((p) => [p.name, p.spend, p.msgs, p.sale, p.verdict]), [
    ['Chăn sợi tre', 90, 1.8, 100, 'ok'],
    ['Ga giường', 60, 1.2, 0, 'waste'],
    ['Vỏ gối lụa', 50, 1, 200, 'ok'],
  ]);
  const a = r.ads[0];
  assert.deepEqual([a.parts.length, a.soldKinds, a.qty, a.manual], [3, 2, 3, true]);
});

test('chưa gắn thì bài nằm ở dòng chưa gắn sản phẩm', () => {
  const r = run({});
  assert.equal(r.ads[0].parts.length, 0);
  assert.equal(r.products.find((p) => !p.key).spend, 200);
});

test('bài mới: theo ngày tạo, chưa có thì theo ngày đầu chi tiền; mới mà chưa lưu thì cần xem', () => {
  const info = (name, created) => ({ name, campaign: 'Sunday_Engagement', objective: 'OUTCOME_ENGAGEMENT', created });
  const data = {
    info: { old: info('Vỏ gối lụa_IMG'), fresh: info('Chăn sợi tre_IMG'), made: info('Vỏ gối lụa_VID', '2026-12-19') },
    days: { '2026-12-18': [['old', 1, 1, 0, 0]], '2026-12-20': [['old', 1, 1, 0, 0], ['fresh', 1, 1, 0, 0], ['made', 1, 1, 0, 0]] },
  };
  const get = (tags) => report({ ads: data, lines, day: '2026-12-20', len: 1, block: 'all', orderKeys, tags, today: '2026-12-21' }).ads;
  const by = Object.fromEntries(get({}).map((a) => [a.id, a]));
  assert.deepEqual(['old', 'fresh', 'made'].map((id) => [by[id].born, by[id].isNew, needsTag(by[id])]), [
    [null, false, false], ['2026-12-20', true, true], ['2026-12-19', true, true],
  ]);
  const saved = get({ fresh: { parts: [{ key: 'chăn sợi tre', name: 'Chăn sợi tre', pct: 100 }] } }).find((a) => a.id === 'fresh');
  assert.equal(needsTag(saved), false);
});

test('tỷ trọng phải đủ 100%, không trùng, không trống; chia đều phần còn lại', () => {
  const p = (key, pct) => ({ key, pct });
  assert.equal(problem([p('a', 25), p('b', 75)]), '');
  assert.equal(problem([]), '');
  assert.match(problem([p('a', 25), p('b', 70)]), /95%/);
  assert.match(problem([p('a', 50), p('a', 50)]), /hai lần/);
  assert.match(problem([p('', 100)]), /chưa chọn/);
  assert.match(problem([p('a', 100), p('b', '')]), /lớn hơn 0/);
  assert.deepEqual(spread([p('a', 25), p('b', ''), p('c', ''), p('d', ''), p('e', '')]).map((x) => x.pct), [25, 19, 19, 19, 18]);
});
