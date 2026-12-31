/* Hóa đơn SUNDAY: đọc từ file chi tiết, giữ theo tháng, đẩy và tải qua Drive (giả). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../assets/js/parse.js');
const parseDetail = require('../assets/js/parse-detail.js');
const B = require('../assets/js/sunday/bills.js');
const Code = require('../apps-script/Code.gs');
const SD = globalThis.SD;

const HEAD = ['Ngày', 'Giờ', 'Số HĐ', 'Mã SKU', 'Tên hàng hóa', 'Đơn vị tính', 'Số lượng', 'Đơn giá', 'Tiền KM', 'Tiền thuế', 'Doanh thu', 'Thu ngân', 'Khách hàng', 'Số điện thoại', 'Mã cửa hàng'];
const line = (time, no, sku, q, price, km, store) => ['01/12/2026', time, no, sku, 'Món ' + sku, 'Cái', q, price, km, Math.round((q * price - km) * 0.08), q * price - km, 'Thu ngân A', 'Khách Thử', '0900000000', store];
const parsed = parseDetail([['Từ ngày: 01/12/2026 Đến ngày: 31/12/2026'], HEAD,
  line('09:27', 'H1', 'AA-1', 2, 100, 20, '184TP'), line('09:27', 'H1', 'BB-1', 1, 50, 0, '184TP'),
  line('10:05', 'H2', 'BB-1', 1, 50, 0, 'ONLINE'), line('11:00', 'H3', 'CC-1', 1, 70, 0, '184TP')], 'x.xlsx', {});
const doc = { v: 1, at: 't1', month: '2026-12', days: parsed.bills };

test('mỗi hóa đơn giữ số, giờ, kênh, thu ngân và các dòng; không có tên, số điện thoại khách', () => {
  assert.deepEqual(parsed.bills['2026-12-01'][0], ['H1', '09:27', 0, 'Thu ngân A', [['AA-1', 2, 100, 20, 180, 14], ['BB-1', 1, 50, 0, 50, 4]]]);
  assert.doesNotMatch(JSON.stringify(parsed.bills), /Khách Thử|0900000000/);
});

test('lọc theo cửa hàng và theo mã: phần của mã tách riêng khỏi tổng hóa đơn', () => {
  const off = B.of(doc, '2026-12-01', new Set([0]), null);
  assert.deepEqual(off.map((b) => b.no), ['H1', 'H3']);
  const [h1, ...rest] = B.of(doc, '2026-12-01', new Set([0]), new Set(['BB-1']));
  assert.equal(rest.length, 0);
  assert.deepEqual([h1.no, h1.hitQ, h1.hit, h1.q, h1.rev, h1.km, h1.tax], ['H1', 1, 50, 3, 230, 20, 18]);
  assert.deepEqual(B.of(doc, '2026-12-02', new Set([0]), null), []);
});

function fake({ cloud = true, fail = false } = {}) {
  const kv = new Map();
  const calls = [];
  const drive = new Map();
  SD.data = {
    kvGet: async (k) => kv.get(k),
    kvSet: async (k, v) => { kv.set(k, structuredClone(v)); },
    cloudCall: async (url, key, action, payload) => {
      calls.push(action + ' ' + payload.what);
      if (fail) throw new Error('mất mạng');
      if (action === 'put') { drive.set(payload.what, structuredClone(payload.data)); return { ok: true }; }
      return { ok: true, data: drive.get(payload.what) || null };
    },
  };
  SD.cloud = { cfg: () => (cloud ? { cloudUrl: 'u', cloudKey: 'k' } : null) };
  return { kv, calls, drive };
}
const S = (at) => ({ sales: { months: { '2026-12': { at } } } });
const items = [{ month: '2026-12', bills: parsed.bills }, { month: '2026-11' }];

test('giữ trên máy rồi đẩy lên Drive; máy khác tải về khi bấm xem', async () => {
  const a = fake();
  assert.equal(await B.keep(items, 't1'), 1);
  assert.equal(await B.push(S('t1')), 1);
  assert.deepEqual(a.kv.get('unpushed_bills'), []);
  a.kv.clear();
  const got = await B.load(S('t1'), '2026-12');
  assert.equal(got.stale, false);
  assert.equal(got.doc.days['2026-12-01'].length, 3);
  a.calls.length = 0;
  await B.load(S('t1'), '2026-12');
  assert.deepEqual(a.calls, []); // đã có bản đúng mốc thì không hỏi lại
});

test('đẩy lỗi thì còn nợ; bản của lần nhập đã bị thay thì bỏ, không đè lên Drive', async () => {
  const a = fake({ fail: true });
  await B.keep(items, 't1');
  await assert.rejects(B.push(S('t1')), /mất mạng/);
  assert.deepEqual(a.kv.get('unpushed_bills'), ['2026-12']);
  a.calls.length = 0;
  assert.equal(await B.push(S('t2')), 0);
  assert.deepEqual(a.calls, []);
  assert.deepEqual(a.kv.get('unpushed_bills'), []);
});

test('mốc lệch hoặc tải lỗi thì nói ra', async () => {
  fake({ cloud: false });
  await B.keep(items, 't1');
  assert.equal((await B.load(S('t2'), '2026-12')).stale, true);
  assert.equal((await B.load(S('t2'), '2026-10')).doc, null);
  fake({ fail: true });
  assert.equal((await B.load(S('t1'), '2026-12')).error, 'mất mạng');
});

test('Apps Script chỉ nhận tên tệp hóa đơn đúng dạng tháng', () => {
  assert.equal(Code.fileName('bills-2026-12'), 'bills-2026-12.json');
  assert.equal(Code.fileName('sales'), 'sales.json');
  for (const bad of ['bills-2026-13', 'bills-2026-12.prev', 'bills-../x', 'accounts', undefined]) assert.equal(Code.fileName(bad), null);
});
