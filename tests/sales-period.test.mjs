import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../assets/js/orders/analysis.js');
const S = require('../assets/js/orders/sale-model.js');
require('../assets/js/orders/sale-report.js');

const edits = {
  'sale:a': { name: 'Sale 11.11', from: '2026-11-10', to: '2026-11-11' },
  'sale:b': { name: 'Sale 12.12', from: '2026-12-11', to: '2026-12-13' },
  'sale:c': { name: 'Cuối năm', from: '2026-12-28', to: '2027-01-02' },
  'saleof:k1': { id: 'a' }, 'saleof:k2': { id: 'b' }, 'saleof:k3': { id: 'b' }, 'saleof:k5': { id: 'xoa' },
};
const line = (key, d, net, q = 1) => ({ key, d, net, q, gross: net, disc: 0, voucher: 0 });

test('danh sách xổ xuống chỉ có kỳ của tháng đơn, thêm kỳ đang chọn; kỳ vắt tháng có ở cả hai tháng', () => {
  const all = S.list(edits);
  assert.deepEqual(all.map((s) => s.id), ['a', 'b', 'c']);
  assert.deepEqual(S.choices(all, '2026-12-05', '').map((s) => s.id), ['b', 'c']);
  assert.deepEqual(S.choices(all, '2027-01-01', 'a').map((s) => s.id), ['a', 'c']);
});

test('kỳ đã xóa thì đơn thành chưa chọn', () => {
  assert.equal(S.of(edits, 'k2').name, 'Sale 12.12');
  assert.equal(S.of(edits, 'k5'), null);
});

test('kiểm kỳ đang nhập', () => {
  const all = S.list(edits);
  assert.equal(S.error({ name: '', from: '2026-12-01', to: '2026-12-02' }, all), 'Chưa nhập tên kỳ sale.');
  assert.equal(S.error({ name: 'A', from: '2026-12-03', to: '2026-12-02' }, all), 'Từ ngày đang sau đến ngày.');
  assert.match(S.error({ name: 'sale 12.12', from: '2026-12-13', to: '2026-12-14' }, all), /Đã có kỳ sale/);
  assert.equal(S.error({ name: 'Sale 12.12', from: '2026-12-11', to: '2026-12-13' }, all, 'b'), '');
  assert.equal(S.error({ name: 'Sale 12.12', from: '2027-12-11', to: '2027-12-13' }, all), '');
});

test('báo cáo: cộng theo đơn đã chọn, doanh thu mỗi ngày so kỳ trước, đếm đơn chưa chọn', () => {
  const lines = [line('k1', '2026-11-10', 200), line('k2', '2026-12-11', 300, 2), line('k2', '2026-12-11', 100), line('k3', '2026-12-09', 200), line('k4', '2026-12-12', 50), line('k5', '2026-12-13', 50)];
  const [a, b, c] = S.report(lines, edits, '2026-12-25');
  assert.deepEqual([a.orders, a.net, a.days, a.perDay, a.delta], [1, 200, 2, 100, null]);
  assert.deepEqual([b.orders, b.q, b.net, b.days, b.perDay, b.loose], [2, 4, 600, 3, 400 / 3, 2]); // k3 ngoài ngày: cộng doanh thu, không tính mỗi ngày
  assert.ok(Math.abs(b.delta - 1 / 3) < 1e-9);
  assert.deepEqual([c.orders, c.days, c.perDay, c.delta, c.keys], [0, 0, null, null, []]);
});

test('gắn, bỏ, xóa kỳ', () => {
  assert.deepEqual(S.assignChanges('k1', 'b'), { edits: { 'saleof:k1': { id: 'b' } } });
  assert.deepEqual(S.assignChanges('k1', ''), { edits: { 'saleof:k1': null } });
  assert.deepEqual(S.removeChanges('a'), { edits: { 'sale:a': null } });
});

test('chương trình của kỳ: chỉ lấy chương trình còn tồn tại, đã tích cho kỳ; báo cáo tính một đơn ở mỗi chương trình', () => {
  const e = {
    'sale:b': { ...edits['sale:b'], p: ['p1', 'p2', 'xoa'] },
    'promo:p1': { name: 'Giảm 10%', kind: 'pct', value: '10%' },
    'promo:p2': { name: 'Freeship', kind: 'ship' },
    'promo:p3': { name: 'Không tích cho kỳ này', kind: 'pct' },
    'saleof:k1': { id: 'b', p: ['p1', 'p2', 'p3', 'xoa'] },
    'saleof:k2': { id: 'b' },
  };
  assert.deepEqual(S.promosOf(e, 'k1').map((x) => x.id), ['p2', 'p1']);
  assert.deepEqual(S.promosOf({ 'promo:p1': e['promo:p1'], 'saleof:k1': e['saleof:k1'] }, 'k1'), []);
  const r = S.promoReport([line('k1', '2026-12-11', 300), line('k2', '2026-12-12', 100)], e, 'b');
  assert.deepEqual(r.rows.map((x) => [x.name, x.orders, x.net]), [['Freeship', 1, 300], ['Giảm 10%', 1, 300]]);
  assert.equal(r.none, 1);
});

test('kiểm và lưu chương trình', () => {
  const inSale = [{ id: 'p1', name: 'Giảm 10%' }];
  assert.equal(S.promoError({ name: ' ' }, inSale), 'Chưa nhập tên chương trình.');
  assert.match(S.promoError({ name: ' giảm 10% ' }, inSale), /đã có chương trình/);
  assert.equal(S.promoError({ name: 'Giảm 10%' }, inSale, 'p1'), '');
  assert.deepEqual(S.savePromo('p9', { name: ' A ', kind: 'amt', value: ' 50k ' }), { edits: { 'promo:p9': { name: 'A', kind: 'amt', value: '50k', note: '' } } });
  assert.deepEqual(S.saveChanges('s', { name: 'K', from: '2027-01-01', to: '2027-01-02', p: ['p1'] }), { edits: { 'sale:s': { name: 'K', from: '2027-01-01', to: '2027-01-02', p: ['p1'] } } });
  assert.deepEqual(S.removePromo('p9'), { edits: { 'promo:p9': null } });
  assert.deepEqual(S.assignChanges('k1', 'b', ['p1']), { edits: { 'saleof:k1': { id: 'b', p: ['p1'] } } });
});

test('thêm nhiều kỳ một lượt: bỏ dòng trống, chặn trùng giữa các dòng, sai một dòng thì không lưu dòng nào', () => {
  let n = 0;
  const id = () => 'n' + (n += 1);
  const made = S.batch([{ name: ' 1.1 ', from: '2027-01-01', to: '2027-01-01' }, { name: '', from: '2027-01-01', to: '2027-01-01' }, { name: '2.2', from: '2027-02-02', to: '2027-02-03' }], [], id);
  assert.deepEqual(made.added.map((x) => x.name), ['1.1', '2.2']);
  assert.deepEqual(made.changes.edits['sale:n2'], { name: '2.2', from: '2027-02-02', to: '2027-02-03' });
  const twice = { name: '3.3', from: '2027-03-03', to: '2027-03-03' };
  assert.match(S.batch([twice, twice], [], id).error, /^3\.3: Đã có kỳ sale/);
  assert.match(S.batch([twice, { name: 'x', from: '2027-04-02', to: '2027-04-01' }], [], id).error, /^x: Từ ngày/);
  assert.equal(S.batch([{ name: ' ' }], [], id).error, 'Chưa nhập tên kỳ sale.');
});

test('ngày gõ tay: thiếu năm thì lấy năm gần hôm nay nhất, ngày không có thật thì bỏ', () => {
  assert.equal(S.parseDate('12/12', '2026-12-26'), '2026-12-12');
  assert.equal(S.parseDate('1/1', '2026-12-26'), '2027-01-01');
  assert.equal(S.parseDate('30-12', '2027-01-05'), '2026-12-30');
  assert.equal(S.parseDate('5.6.27', '2026-12-26'), '2027-06-05');
  for (const bad of ['31/2', '12/13', 'abc', '']) assert.equal(S.parseDate(bad, '2026-12-26'), '');
});

test('dán từ Excel và đọc bảng', () => {
  const rows = S.paste([['', '', ''], ['x', '', '']], '1.1\t1/1\t2/1\r\n2.2\t2/2\t\r\n', 1, 0);
  assert.deepEqual(rows, [['', '', ''], ['1.1', '1/1', '2/1'], ['2.2', '2/2', '']]);
  assert.deepEqual(S.gridForms(rows, '2026-12-26').forms, [{ name: '1.1', from: '2027-01-01', to: '2027-01-02' }, { name: '2.2', from: '2027-02-02', to: '2027-02-02' }]);
  assert.match(S.gridForms([['', '1/1', '']], '2026-12-26').error, /^Dòng 1: chưa nhập tên/);
  assert.match(S.gridForms([['', '', ''], ['a', '99/1', '']], '2026-12-26').error, /^Dòng 2: không đọc được ngày "99\/1"/);
  assert.equal(S.gridForms([['', '', '']], '2026-12-26').error, 'Chưa nhập kỳ sale nào.');
});

test('tháng của kỳ: tự tính theo số ngày, chọn tay thì theo tay', () => {
  assert.equal(S.monthOf('2026-11-30', '2026-12-03'), '2026-12');
  assert.equal(S.monthOf('2026-12-31', '2027-01-01'), '2026-12');
  assert.equal(S.monthOf('2026-12-12', '2026-12-12'), '2026-12');
  const e = { 'sale:a': { name: 'A', from: '2026-11-30', to: '2026-12-03' }, 'sale:b': { name: 'B', from: '2026-12-30', to: '2026-12-31', m: '2027-01' } };
  assert.deepEqual(S.list(e).map((s) => [s.month, s.m]), [['2026-12', ''], ['2027-01', '2027-01']]);
  assert.deepEqual(S.choices(S.list(e), '2027-01-05', '').map((s) => s.id), ['b']);
  assert.deepEqual(S.saveChanges('b', { name: 'B', from: '2026-12-30', to: '2026-12-31', m: '2027-01' }).edits['sale:b'].m, '2027-01');
  assert.deepEqual(S.gridForms([['K', '1/1', '', [], '2027-02']], '2026-12-26').forms[0].m, '2027-02');
});

test('báo cáo theo chương trình: cộng mọi kỳ có nó, đơn nhiều chương trình tính ở mỗi cái, không tính chương trình ngoài kỳ', () => {
  const promo = (name) => ({ name, kind: 'pct', value: '' });
  const e = {
    ...edits,
    'sale:a': { ...edits['sale:a'], p: ['p1'] }, 'sale:b': { ...edits['sale:b'], p: ['p1', 'p3'] },
    'promo:p1': promo('Freeship'), 'promo:p3': promo('Giảm 10%'), 'promo:p4': promo('Chưa gắn kỳ'),
    'saleof:k1': { id: 'a', p: ['p1'] }, 'saleof:k2': { id: 'b', p: ['p1', 'p3'] }, 'saleof:k3': { id: 'a', p: ['p3'] },
  };
  const lines = [line('k1', '2026-11-10', 300), line('k2', '2026-12-12', 100), line('k3', '2026-11-11', 50)];
  const r = S.programReport(lines, e, S.list(e));
  assert.deepEqual(r.map((x) => [x.name, x.orders, x.net, x.sales]), [['Freeship', 2, 400, ['Sale 11.11', 'Sale 12.12']], ['Giảm 10%', 1, 100, ['Sale 12.12']]]);
  assert.deepEqual(S.programReport(lines, e, S.list(e).filter((s) => s.id === 'b'), true).map((x) => [x.name, x.net]), [['Freeship', 100], ['Giảm 10%', 100], ['Chưa gắn kỳ', 0]]);
  assert.deepEqual(S.gridForms([['K', '1/1', '', ['p1']]], '2026-12-26').forms[0].p, ['p1']);
});

test('năm của ngày không ghi năm: năm nay, chỉ sang năm kề khi cách quá 9 tháng; Đến ngày theo Từ ngày', () => {
  assert.equal(S.parseDate('1/6', '2026-12-26'), '2026-06-01');
  assert.equal(S.parseDate('15/2', '2026-12-26'), '2027-02-15');
  const read = (from, to, today) => S.gridForms([['A', from, to]], today).forms[0];
  assert.deepEqual([read('1/5', '30/8', '2026-12-26').from, read('1/5', '30/8', '2026-12-26').to], ['2026-05-01', '2026-08-30']);
  assert.equal(read('20/12', '5/1', '2027-06-15').to, '2028-01-05');
  assert.equal(S.endDate('5/1', '2026-12-20', '2026-12-26'), '2027-01-05');
  assert.equal(S.endDate('10/12', '2026-12-13', '2026-12-26'), '2026-12-10'); // gõ ngược thì giữ nguyên để báo lỗi
});

test('hai kỳ trùng tên thì nhãn kèm ngày, tên riêng thì giữ nguyên', () => {
  const two = { 'sale:a': { name: 'Giảm 5%', from: '2026-12-02', to: '2026-12-03' }, 'sale:b': { name: 'giảm 5%', from: '2026-12-24', to: '2026-12-24' }, 'sale:c': { name: 'Tết', from: '2026-12-30', to: '2026-12-31' } };
  assert.deepEqual(S.list(two).map((s) => s.label), ['Giảm 5% (02/12–03/12/26)', 'giảm 5% (24/12/26)', 'Tết']);
});

test('đơn gắn ngoài ngày của kỳ: vẫn cộng doanh thu, không tính vào doanh thu mỗi ngày', () => {
  const e = { 'sale:a': { name: '24.12', from: '2026-12-24', to: '2026-12-24' }, 'saleof:k1': { id: 'a' }, 'saleof:k2': { id: 'a' } };
  const [row] = S.report([line('k1', '2026-12-24', 100), line('k2', '2026-12-02', 900)], e, '2026-12-26');
  assert.equal(row.net, 1000);
  assert.equal(row.perDay, 100);
  assert.equal(S.outside(row, '2026-12-02'), true);
  assert.equal(S.outside(row, '2026-12-24'), false);
});
