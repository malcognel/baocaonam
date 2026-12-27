import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const S = require('../assets/js/common/day-stats.js');
const M = require('../assets/js/common/drill-model.js');

test('tách theo kênh: cộng đúng bằng thẻ, phần lệch thành dòng Khác, tỷ trọng và % so mốc', () => {
  const rows = M.split(100, [{ name: 'A', v: 60, base: 50 }, { name: 'B', v: 30, base: 0 }]);
  assert.deepEqual(rows.map((r) => r.name), ['A', 'B', 'Khác']);
  assert.equal(rows.reduce((a, r) => a + r.v, 0), 100);
  assert.equal(rows[0].share, 0.6);
  assert.equal(rows[0].chg, 0.2);
  assert.equal(rows[1].chg, null);
  assert.equal(rows[2].chg, null);
});

test('kỳ chưa hết thì không tính tăng giảm; số trung bình không có tỷ trọng, không thêm dòng Khác', () => {
  assert.equal(M.split(60, [{ name: 'A', v: 60, base: 50, chg: 0.3 }], { partial: true })[0].chg, null);
  const rows = M.split(10, [{ name: 'A', v: 8, base: 4 }, { name: 'B', v: null, base: 4 }], { additive: false });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].share, null);
  assert.equal(rows[0].chg, 1);
  assert.equal(rows[1].chg, null);
  assert.deepEqual(M.split(5, []), []);
});

test('moments: gộp ngày và chi nhánh, chi nhánh cộng lại bằng tổng', () => {
  const b = (n, amt, disc, tot) => ({ n, amt, disc, tot, it: { M: ['Cà phê', n, amt, disc] } });
  const days = { '2026-12-01': { b: { a: b(2, 100, 10, 97), c: b(1, 50, 0, 54) }, h: { '08': [3, 151] } }, '2026-12-02': { b: { a: b(1, 40, 0, 43) }, h: { '08': [1, 43] } } };
  const dates = ['2026-12-01', '2026-12-02', '2026-12-03'];
  const all = M.momSum(days, dates);
  assert.deepEqual([all.days, all.r, all.x, all.n, all.disc, all.q], [2, 194, 180, 4, 10, 4]);
  assert.deepEqual(all.items, [{ code: 'M', name: 'Cà phê', q: 4, v: 180 }]);
  assert.deepEqual(all.hours, { '08': [4, 194] });
  const ids = M.momBranches(days);
  assert.deepEqual(ids, ['a', 'c']);
  for (const k of ['r', 'x', 'n', 'q', 'disc']) assert.equal(ids.reduce((s, id) => s + M.momValue(M.momSum(days, dates, id), k), 0), M.momValue(all, k));
  assert.equal(M.momValue(all, 'perDay'), 97);
  assert.equal(M.momValue(all, 'bill'), 48.5);
  assert.equal(M.momValue(all, 'items'), 1);
});

test('giờ cộng có quy đổi; top n xếp giảm dần', () => {
  const out = M.addHours({}, { '09': [1, 100] }, 2);
  M.addHours(out, { '09': [1, 10], '08': [2, 5] });
  assert.deepEqual(M.hourRows(out), [{ hh: '08', n: 2, r: 5 }, { hh: '09', n: 2, r: 210 }]);
  assert.deepEqual(M.top([1, 5, 3], (x) => x, 2), [5, 3]);
});

const series = Array.from({ length: 40 }, (_, i) => ({ d: S.shift('2026-11-01', i), v: i + 1, partial: i === 39 }));

test('7 ngày: ngày chưa hết thì đến hôm trước, tổng khớp SD.dayStats.total', () => {
  const day = series[39].d;
  const w = M.weekRows(series, day, true, 7);
  assert.equal(w.end, series[38].d);
  assert.equal(w.total, S.total(series, series[38].d, 7));
  assert.equal(w.rows.reduce((a, r) => a + r.v, 0), w.total);
  assert.equal(w.rows.reduce((a, r) => a + r.bv, 0), w.other);
});

test('ngưỡng Đông Vắng khớp cách xếp mức của ngày', () => {
  const day = series[38].d;
  const s = M.levelStats(series, day);
  assert.equal(s.n, 28);
  assert.equal(s.cur, 39);
  assert.ok(s.cur >= s.p75);
  assert.equal(S.level(series, day), 'high');
});
