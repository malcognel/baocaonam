import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const T = createRequire(import.meta.url)('../assets/js/common/target-model.js');

/* hai năm trước: tháng 12 gấp đôi tháng thường; năm sau bằng 90% năm trước */
const series = () => {
  const out = {};
  for (const [y, k] of [[2023, 1], [2024, 1], [2025, 0.9], [2026, 0.9 * 0.9]]) {
    for (let m = 1; m <= 12; m++) {
      if (y === 2026 && m === 12) continue;
      out[`${y}-${String(m).padStart(2, '0')}`] = (m === 12 ? 200e6 : 100e6) * k;
    }
  }
  return out;
};

test('đề xuất bám mùa vụ và đà giảm, chỉ dùng số trước tháng đặt', () => {
  const s = T.suggest(series(), '2026-12');
  const trend = s.methods.find((x) => x.key === 'trend');
  assert.ok(Math.abs(trend.factor - 0.9) < 1e-9);
  assert.ok(Math.abs(trend.value - 162e6) < 1); // 180 × 0,9
  assert.equal(s.methods.find((x) => x.key === 'growth').value, 180e6 * T.GROWTH);
  assert.notEqual(s.best.key, 'growth');
  assert.notEqual(s.best.key, 'recent'); // bỏ mùa vụ thì sai ở tháng 12
  assert.equal(s.levels.length, 3);
  assert.ok(s.levels[0].value <= s.levels[1].value && s.levels[1].value <= s.levels[2].value);
});

test('mức đề xuất ghi đúng số lần thực tế đã đạt', () => {
  const s = T.suggest(series(), '2026-12');
  for (const l of s.levels) assert.ok(l.hit >= 0 && l.hit <= l.n && l.n >= 6);
  assert.equal(s.chance(0).hit, s.chance(0).n);
  assert.equal(s.chance(1e15).hit, 0);
});

test('thiếu lịch sử thì không đề xuất mức nào', () => {
  const s = T.suggest({ '2026-09': 1e6, '2026-10': 2e6, '2026-11': 3e6 }, '2026-12');
  assert.equal(s.best, null);
  assert.deepEqual(s.levels, []);
  assert.equal(s.chance(1e6), null);
  assert.equal(s.ly, null);
});

test('nhịp tháng: theo hình dạng ngày của năm trước, không có thì chia đều', () => {
  const even = T.pace({ month: '2026-12', target: 310e6, actual: 100e6, day: 10 });
  assert.equal(even.byShape, false);
  assert.ok(Math.abs(even.expected - 100e6) < 1);
  assert.ok(Math.abs(even.ratio - 1) < 1e-9);
  assert.ok(Math.abs(even.perDay - 10e6) < 1);
  const lastYear = {};
  for (let d = 1; d <= 31; d++) lastYear[`2025-12-${String(d).padStart(2, '0')}`] = d <= 10 ? 1 : 2;
  const shaped = T.pace({ month: '2026-12', target: 520e6, actual: 100e6, day: 10, lastYearDays: lastYear });
  assert.equal(shaped.byShape, true);
  assert.ok(Math.abs(shaped.share - 10 / 52) < 1e-9);
  assert.ok(Math.abs(shaped.ratio - 1) < 1e-9);
  const over = T.pace({ month: '2026-12', target: 100e6, actual: 200e6, day: 31 });
  assert.equal(over.perDay, null);
});

test('so một ngày với 4 ngày cùng thứ liền trước', () => {
  const days = { '2026-12-21': 60, '2026-12-14': 100, '2026-12-07': 100, '2026-11-30': 100, '2026-11-23': 100 };
  assert.equal(T.weekday(days, '2026-12-21').ratio, 0.6);
  assert.equal(T.weekday({ '2026-12-21': 60, '2026-12-14': 100 }, '2026-12-21'), null);
  assert.equal(T.weekday(days, '2026-12-22'), null);
});
