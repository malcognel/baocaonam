import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const P = require('../assets/js/parse.js');
const parseDetail = require('../assets/js/parse-detail.js');
const D = require('../assets/js/data.js');
const M = require('../assets/js/sunday/day-model.js');

const HEAD = ['Ngày', 'Giờ', 'Số HĐ', 'Mã SKU', 'Tên hàng hóa', 'Nhóm hàng hóa', 'Đơn vị tính', 'Số lượng', 'Doanh thu', 'Khách hàng', 'Số điện thoại', 'Mã cửa hàng'];
const line = (day, inv, sku, q, rev, store) => [day, day, inv, sku, sku && 'Món ' + sku, 'Nhóm A', 'Cái', q, rev, 'Khách Thử', '0900000000', store];
const sheet = (...lines) => [['CHI TIẾT DOANH THU THEO HÓA ĐƠN VÀ MẶT HÀNG'], ['Từ ngày: 01/12/2026 Đến ngày: 31/12/2026'], HEAD, ...lines,
  [null, null, null, null, null, null, null, 6, lines.reduce((a, r) => a + r[8], 0), null, null, null]];
const rows = sheet(
  line('01/12/2026', 'H1', 'AA-1', 2, 200, '184TP'), line('01/12/2026', 'H1', 'BB-1', 1, 50, '184TP'), line('01/12/2026', 'H2', 'AA-1', 1, 100, 'online'),
  line('08/12/2026', 'H3', 'AA-1', 1, 100, 'KYGOI'), line('09/12/2026', 'H4', '', 1, 30, 'LA'));

test('file chi tiết: cộng theo mã, theo kênh, theo ngày và đếm hóa đơn', () => {
  const p = parseDetail(rows, 'x.xlsx', {});
  assert.equal(p.kind, 'sales');
  assert.equal(p.month, '2026-12');
  assert.deepEqual(p.totals, { q: 6, r: 480 });
  assert.deepEqual(p.rows.find((r) => r[0] === 'AA-1'), ['AA-1', 4, 400, 2, 200, 1, 100, 1, 100]);
  assert.deepEqual(p.days['2026-12-01'].n, [1, 0, 1]);
  assert.equal(p.rows.find((r) => r[0].startsWith('FEE:'))[2], 30);
  assert.deepEqual(p.warnings, ['Mã cửa hàng lạ "LA" (1 dòng): chưa tính vào kênh nào, vẫn nằm trong Tổng.']);
  assert.equal(p.cover.to, '2026-12-09');
});

test('file chi tiết không lấy tên và số điện thoại của khách', () => {
  assert.doesNotMatch(JSON.stringify(parseDetail(rows, 'x.xlsx', {})), /Khách Thử|0900000000/);
});

test('hôm nay chưa hết ngày: số tháng tính đến hôm qua, số hôm nay vẫn giữ', () => {
  const p = parseDetail(rows, 'x.xlsx', { today: '2026-12-09' });
  assert.equal(p.cover.to, '2026-12-08');
  assert.ok(p.days['2026-12-09']);
});

test('nhận ra file chi tiết qua tiêu đề', () => {
  const XLSX = { read: () => ({ SheetNames: ['a'], Sheets: { a: rows } }), utils: { sheet_to_json: (s) => s } };
  assert.ok(P.detectAndParse(XLSX, Buffer.alloc(0), 'x.xlsx', {}).days);
});

test('ghi file chi tiết giữ số theo ngày; file không có ngày thì cảnh báo trước khi ghi', () => {
  const sales = D.emptySales();
  const p = parseDetail(rows, 'x.xlsx', {});
  D.applySales(sales, p, '2026-12-10T03:00:00Z');
  assert.ok(sales.months['2026-12'].days['2026-12-01']);
  const plain = Object.assign({}, p, { days: undefined });
  assert.ok(D.previewSales(sales, plain).issues.some((i) => /số theo ngày/.test(i.text)));
});

test('theo ngày: đủ mọi ngày, lọc kênh và nhóm, mốc so sánh', () => {
  const sales = D.emptySales();
  D.applySales(sales, parseDetail(rows, 'x.xlsx', {}), '2026-12-09T05:00:00Z');
  const days = M.list(sales);
  assert.equal(days.length, 9);
  assert.equal(days[1].rows.length, 0);
  assert.equal(days[8].partial, true);
  const first = M.sum(days[0], 7);
  assert.deepEqual([first.r, first.q, first.n], [350, 4, 2]);
  assert.equal(M.sum(days[0], 4).r, 100);
  assert.equal(M.sum(days[0], 7, (sku) => sku === 'BB-1').n, null);
  assert.deepEqual(M.baseDays(days, '2026-12-08', 'week').map((x) => x.d), ['2026-12-01']);
  assert.equal(M.baseDays(days, '2026-12-08', 'avg7').length, 7);
  const two = [{ d: '2025-12-08' }, { d: '2026-12-08' }];
  assert.deepEqual(M.baseDays(two, '2026-12-08', 'date').map((x) => x.d), ['2025-12-08']);
  assert.equal(M.baseDays(two, '2028-02-29', 'date').length, 0);
  assert.equal(M.mean(M.baseDays(days, '2026-12-08', 'avg7').map((x) => M.sum(x, 7))).r, 50);
  assert.equal(M.mean([]), null);
});

test('file nhiều tháng: tách từng tháng, tháng đã qua tính đủ đến cuối tháng', () => {
  const all = sheet(line('15/11/2026', 'H1', 'AA-1', 1, 100, '184TP'), line('01/12/2026', 'H2', 'AA-1', 2, 200, 'KYGOI'));
  all[1] = ['Từ ngày: 01/11/2026 Đến ngày: 31/12/2026'];
  const p = parseDetail(all, 'x.xlsx', { today: '2026-12-09' });
  assert.equal(p.kind, 'sales-multi');
  assert.deepEqual(p.items.map((x) => [x.month, x.cover.to, x.totals.r]), [['2026-11', '2026-11-30', 100], ['2026-12', '2026-12-01', 200]]);
  assert.deepEqual(p.warnings, []);
});

test('file bù lịch sử: tháng đã đủ chỉ thêm số theo ngày, giữ số và tên đang có', () => {
  const D = require('../assets/js/data.js');
  const sales = { months: { '2026-11': { cover: { from: '2026-11-01', to: '2026-11-30' }, rows: [['MOI-1', 1, 100, 1, 100, 0, 0, 0, 0]] } }, products: { 'MOI-1': ['Tên mới'] } };
  const parsed = { month: '2026-11', days: { '2026-11-02': { n: [1, 0, 0], rows: [] } }, products: { 'CU-1': ['Tên cũ'], 'MOI-1': ['Tên khác'] } };
  assert.equal(D.daysOnly(sales, parsed), true);
  D.addDays(sales, parsed, '2026-12-27T00:00:00Z');
  assert.equal(sales.months['2026-11'].rows.length, 1);
  assert.ok(sales.months['2026-11'].days['2026-11-02']);
  assert.deepEqual([sales.products['MOI-1'][0], sales.products['CU-1'][0]], ['Tên mới', 'Tên cũ']);
  assert.equal(D.daysOnly(sales, { ...parsed, month: '2026-12' }), false);
});

test('mã bán ở kênh này, trả ở kênh kia: tổng 0 vẫn giữ số từng kênh', () => {
  const p = parseDetail(sheet(line('01/12/2026', 'H1', 'ZZ-1', 1, 100, '184TP'), line('01/12/2026', 'H2', 'ZZ-1', -1, -100, 'KYGOI')), 'x.xlsx', {});
  assert.deepEqual(p.rows, [['ZZ-1', 0, 0, 1, 100, -1, -100, 0, 0]]);
});

test('Tiền KM: dòng thêm 4 số theo kênh, số ngày mang theo khuyến mãi; tháng nhập kiểu cũ thì null', () => {
  const head = ['Ngày', 'Giờ', 'Số HĐ', 'Mã SKU', 'Tên hàng hóa', 'Nhóm hàng hóa', 'Đơn vị tính', 'Số lượng', 'Doanh thu', 'Mã cửa hàng', 'Tiền KM'];
  const line = (inv, store, q, rev, km) => ['01/12/2026', '10:00', inv, 'AA-1', 'Áo', 'Áo', 'cái', q, rev, store, km];
  const p = parseDetail([head, line('1', '184TP', 2, 200, 50), line('2', 'online', 1, 90, 10)], 'x.xlsx', {});
  const row = p.days['2026-12-01'].rows[0];
  assert.deepEqual(row.slice(9), [60, 50, 0, 10]);
  assert.equal(p.rows[0][9], 60);
  const day = M.list({ months: { '2026-12': { cover: p.cover, days: p.days } } })[0];
  assert.equal(M.sum(day, 7).bySku.get('AA-1').km, 60);
  assert.equal(M.sum(day, 4).bySku.get('AA-1').km, 10);
  assert.equal(M.sum({ d: day.d, n: day.n, rows: [row.slice(0, 9)] }, 7).bySku.get('AA-1').km, null);
});
