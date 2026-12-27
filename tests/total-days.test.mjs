import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../assets/js/parse.js');
const parseDetail = require('../assets/js/parse-detail.js');
const DM = require('../assets/js/sunday/day-model.js');
const S = require('../assets/js/common/day-stats.js');
const T = require('../assets/js/total/day-model.js');

const HEAD = ['Ngày', 'Giờ', 'Số HĐ', 'Mã SKU', 'Tên hàng hóa', 'Nhóm hàng hóa', 'Đơn vị tính', 'Số lượng', 'Doanh thu', 'Mã cửa hàng'];
const line = (day, hour, inv, rev, store) => [day, hour, inv, 'AA-1', 'Món', 'Nhóm', 'Cái', 1, rev, store];

test('file chi tiết: cộng theo giờ và theo kênh, giờ đọc được từ số Excel và chữ', () => {
  const p = parseDetail([HEAD, line('01/12/2026', 46357.3939, 'H1', 100, '184TP'), line('01/12/2026', '09:40', 'H1', 50, '184TP'), line('01/12/2026', '20:05', 'H2', 70, 'online'), line('01/12/2026', null, 'H3', 30, 'online')], 'x.xlsx', {});
  assert.deepEqual(p.days['2026-12-01'].h, { '09': [1, 150, 0, 0, 0, 0], 20: [0, 0, 0, 0, 1, 70] });
  const sales = { months: { '2026-12': { cover: { to: '2026-12-01' }, days: p.days, at: '2026-12-05T00:00:00Z' } } };
  const day = DM.list(sales)[0];
  assert.deepEqual(DM.hours(day, 7), { '09': [1, 150], 20: [1, 70] });
  assert.deepEqual(DM.hours(day, 4), { 20: [1, 70] });
});

test('gộp hai chuỗi: tổng chưa VAT, chỉ so những ngày có đủ nguồn', () => {
  const sales = { months: { '2026-12': { cover: { to: '2026-12-02' }, at: '2026-12-05T00:00:00Z', days: { '2026-12-01': { n: [1, 0, 0], rows: [['A', 2, 100, 2, 100, 0, 0, 0, 0]] } } } } };
  const mom = { updatedAt: '2026-12-05T00:00:00Z', days: { '2026-12-01': { b: { x: { n: 3, amt: 220, disc: 20, tot: 216, it: { M: ['Cà phê', 4, 220, 20] } } }, h: { '08': [3, 216] } }, '2026-12-03': { b: { x: { n: 1, amt: 50, disc: 0, tot: 54, it: {} } } } } };
  const days = T.build(sales, mom, '2026-12-05');
  assert.deepEqual(days.map((x) => x.d), ['2026-12-01', '2026-12-02', '2026-12-03']);
  const src = new Set(['off', 'kg', 'onl', 'mo']);
  const a = T.pick(days[0], src);
  assert.equal(a.v, 300);
  assert.equal(a.sd, 100);
  assert.equal(a.ch.mo, 200);
  assert.equal(a.moItems.get('M').r, 200);
  assert.equal(days[0].mo.hours['08'][1], 200);
  assert.deepEqual([...T.have(days[2], src)], ['mo']);
  assert.deepEqual(T.series(days, src).map((x) => x.d), ['2026-12-01']);
  /* tab Theo ngày mở ở hôm nay; hôm nay chưa có số thì ngày gần nhất có số; không lấy ngày sau hôm nay */
  const has = (x) => T.have(x, src).size;
  assert.equal(S.current(days, '2026-12-03', has), '2026-12-03');
  assert.equal(S.current(days, '2026-12-09', has), '2026-12-03');
  assert.equal(S.current(days, '2026-12-02', has), '2026-12-02');
  assert.equal(S.current(days, '2026-12-01', has), '2026-12-01');
});

test('mức đông vắng, trung bình trượt, tổng khoảng, giờ bình thường', () => {
  const series = Array.from({ length: 30 }, (_, i) => ({ d: S.shift('2026-11-01', i), v: i < 29 ? 100 + i : 500, partial: false }));
  const last = series[29].d;
  assert.equal(S.level(series, last), 'high');
  assert.equal(S.level([...series.slice(0, 29), { d: last, v: 1 }], last), 'low');
  assert.equal(S.level(series.slice(0, 10), series[9].d), null);
  assert.equal(S.rolling(series, [series[2].d], 3)[0], 101);
  assert.equal(S.total(series, series[2].d, 3), 303);
  assert.equal(S.total(series, series[1].d, 3), null);
  assert.deepEqual(S.meanHours([{ '09': [2, 10] }, { '10': [4, 30] }, null]), { days: 2, hours: { '09': [1, 5], 10: [2, 15] } });
});

test('nhập file không có số theo ngày: cảnh báo trước khi ghi, và nói được vì sao trang Theo ngày trống', () => {
  const D = require('../assets/js/data.js');
  const sales = { months: {}, products: {} };
  const parsed = { kind: 'sales', month: '2026-12', fileName: 'theo-mat-hang.xlsx', cover: { from: '2026-12-01', to: '2026-12-02' }, rows: [['A', 1, 100, 1, 100, 0, 0, 0, 0]], products: { A: ['A', 'N', '', 'A'] }, totals: { q: 1, r: 100 } };
  assert.ok(D.previewSales(sales, parsed).issues.some((i) => /không có số theo ngày/.test(i.text)));
  D.applySales(sales, parsed, '2026-12-27T03:00:00Z');
  assert.deepEqual(DM.lastImport(sales), { at: '2026-12-27T03:00:00Z', file: 'theo-mat-hang.xlsx', daily: false });
});

test('Online theo ngày: đơn, giờ, món; ngày không đơn trong tháng đã nhập là 0', () => {
  const O = require('../assets/js/daily/day-model.js');
  const line = (d, time, key, q, net, ch) => ({ d, time, key, q, net, gross: net + 10, disc: 10, voucher: 0, ch, sku: 'A', name: 'Áo' });
  const days = O.build([line('2026-12-01', '09:30', 'x', 1, 100, 'Shopee'), line('2026-12-01', '09:30', 'x', 1, 50, 'Shopee'), line('2026-12-01', '14:00', 'y', -1, -30, 'Zalo'), line('2026-12-03', '10:00', 'z', 2, 200, 'Zalo')], '2026-12-03');
  assert.deepEqual(days.map((x) => x.d), ['2026-12-01', '2026-12-02', '2026-12-03']);
  assert.deepEqual([days[0].v, days[0].n, days[0].q, days[0].disc], [120, 1, 1, 30]);
  assert.deepEqual(days[0].hours, { '09': [1, 150], 14: [0, -30] });
  assert.deepEqual([days[1].v, days[1].n], [0, 0]);
  assert.equal(days[2].partial, true);
});
