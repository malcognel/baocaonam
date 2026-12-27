import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../assets/js/common/target-model.js');
const TG = require('../assets/js/common/target-year.js');

const months = (year, values) => Object.fromEntries(values.map((v, i) => [`${year}-${String(i + 1).padStart(2, '0')}`, v]));
const flat = (v) => Array(12).fill(v);

test('đủ hai năm: hệ số lấy từ tăng trưởng cùng kỳ, tháng cộng lại bằng năm', () => {
  const plan = TG.yearPlan({ ...months(2025, flat(100e6)), ...months(2026, flat(120e6)) }, 2027);
  const mid = plan.levels.find((x) => x.key === 'mid');
  assert.equal(plan.assumed, false);
  assert.equal(plan.base, 1440e6);
  assert.equal(mid.factor.toFixed(2), '1.20');
  assert.deepEqual(mid.months, flat(144e6));
  assert.equal(mid.total, 1728e6);
});

test('hệ số bị chặn; thiếu lịch sử thì dùng hệ số giả định và quy ra 12 tháng', () => {
  const big = TG.yearPlan({ ...months(2025, flat(10e6)), ...months(2026, flat(100e6)) }, 2027);
  assert.equal(big.levels[1].factor, TG.BOUND[1]);
  assert.equal(big.levels[2].factor, TG.BOUND[1] * 1.1);
  const short = TG.yearPlan({ '2026-10': 100e6, '2026-11': 100e6 }, 2027);
  assert.deepEqual([short.assumed, short.annualized, short.base, short.share.from], [true, true, 1200e6, 'even']);
  assert.equal(TG.yearPlan({}, 2027), null);
});

test('đánh giá năm: nên đạt đến nay, dự phóng, cần mỗi tháng còn lại', () => {
  const s = TG.summary([
    { target: 100, actual: 90, state: 'past' },
    { target: 100, actual: 45, state: 'now', share: 0.5 },
    { target: 100, actual: null, state: 'future' },
  ]);
  assert.deepEqual([s.target, s.actual, s.expected, s.ratio, s.forecast, s.perMonth, s.left], [300, 135, 150, 0.9, 270, 82.5, 2]);
  assert.equal(TG.grade(1.02)[1], 'Đạt');
  assert.equal(TG.grade(0.9)[1], 'Gần đạt');
  assert.equal(TG.grade(0.5)[1], 'Chưa đạt');
  assert.equal(TG.grade(null), null);
});

test('lưu: SUNDAY là tổng 3 cửa hàng; nhật ký chỉ ghi số mục tiêu đổi', () => {
  assert.equal(TG.deriveSd({ off: 1, kg: 2, onl: 3 }).sd, 6);
  assert.equal(TG.deriveSd({ off: 1, sd: 9 }).sd, 9);
  const items = { '2027-01': { off: 1, revenue: 5 } };
  const log = TG.changeLog(items, { '2027-01': { off: 2, revenue: 7 }, '2027-02': { mo: 3 } }, { at: 't', by: 'A' });
  assert.deepEqual(log.c, [['2027-01', 'off', 1, 2], ['2027-02', 'mo', null, 3]]);
  assert.equal(TG.changeLog(items, { '2027-01': { off: 1, revenue: 9 } }, {}), null);
});

test('hệ số theo đà 3 tháng cuối, ba mức không trùng nhau kể cả khi chạm sàn', () => {
  const ser = { ...months(2025, flat(100e6)), ...months(2026, [...Array(9).fill(130e6), 50e6, 50e6, 50e6]) };
  const plan = TG.yearPlan(ser, 2027);
  assert.equal(plan.momentum, 0.5);
  assert.deepEqual(plan.levels.map((l) => +l.factor.toFixed(4)), [+(0.85 * 0.95).toFixed(4), 0.85, +(0.85 * 1.1).toFixed(4)]);
});
