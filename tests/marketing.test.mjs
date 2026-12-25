// Marketing: gộp quảng cáo với đơn, đọc dòng Meta, gọi API (dữ liệu giả)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const M = req('../assets/js/marketing/model.js');
const S = req('../apps-script/Marketing.gs');
const { orderKeys } = req('../assets/js/orders/analysis.js');

const days = {
  '2026-12-01': [['Tin nhắn T12', 100, 1000, 10, 4], ['CPAS Shopee', 50, 500, 5, 0]],
  '2026-12-02': [['Tin nhắn T12', 200, 2000, 20, 5]],
  '2026-12-03': [['Tin nhắn T12', 900, 100, 1, 1]],
};
const line = (key, d, ch, net) => ({ key, d, ch, net, q: 1 });
const lines = [line('a', '2026-12-01', 'Facebook', 1000), line('b', '2026-12-01', 'Shopee', 500), line('c', '2026-12-02', 'Zalo', 300)];

test('MTD chỉ tính đến ngày cả quảng cáo và đơn đều có', () => {
  const r = M.build({ days, lines, month: '2026-12', block: 'all', orderKeys });
  assert.equal(r.end, '2026-12-02');
  assert.deepEqual([r.total.spend, r.total.sale, r.total.orders, r.total.msgs], [350, 1800, 3, 9]);
  assert.equal(r.total.cir, 350 / 1800);
  assert.equal(r.rows.length, 3); // ngày 03 vẫn hiện trong bảng
});

test('khối: chiến dịch chia theo tên, đơn chia theo kênh; website không có chi tiêu', () => {
  const social = M.build({ days, lines, month: '2026-12', block: 'social', orderKeys }).total;
  assert.deepEqual([social.spend, social.sale], [300, 1000]);
  const shopee = M.build({ days, lines, month: '2026-12', block: 'shopee', orderKeys }).total;
  assert.deepEqual([shopee.spend, shopee.sale, shopee.cpmsg], [50, 500, null]);
  const web = M.build({ days, lines, month: '2026-12', block: 'website', orderKeys }).total;
  assert.deepEqual([web.spend, web.cir, web.cpo], [0, null, null]);
});

test('bảng chiến dịch cộng đến ngày end, chi nhiều đứng trước', () => {
  const list = M.campaigns({ days, month: '2026-12', block: 'all', end: '2026-12-02' });
  assert.deepEqual(list.map((c) => [c.name, c.spend, c.msgs]), [['Tin nhắn T12', 300, 9], ['CPAS Shopee', 50, 0]]);
  assert.deepEqual(M.months(days, [line('z', '2026-11-30', 'Facebook', 1)]), ['2026-12', '2026-11']);
});

test('dòng Meta: chuỗi thành số, chỉ lấy action tin nhắn', () => {
  const out = S.rows([{ date_start: '2026-12-01', campaign_name: 'A', spend: '120', impressions: '10', inline_link_clicks: '2',
    actions: [{ action_type: 'link_click', value: '2' }, { action_type: 'onsite_conversion.messaging_conversation_started_7d', value: '3' }] }]);
  assert.deepEqual(out, { '2026-12-01': [['A', 120, 10, 2, 3]] });
});

test('gộp: thay cả khoảng vừa lấy, giữ ngày cũ; lần sau lấy lại 7 ngày', () => {
  const doc = S.merge({ days: { '2026-11-30': [1], '2026-12-01': [2] } }, '2026-12-01', '2026-12-05', { '2026-12-02': [3] }, 'VND', 'now');
  assert.deepEqual(doc.days, { '2026-11-30': [1], '2026-12-02': [3] });
  assert.equal(doc.to, '2026-12-05');
  assert.equal(S.since(null, '2026-12-25', '2026-08-01'), '2026-08-01');
  assert.equal(S.since({ to: '2026-12-25' }, '2026-12-25', '2026-08-01'), '2026-12-18');
});

test('api: đọc và cập nhật thành công thì lưu bản trên máy; lỗi máy chủ cũ được giải thích', async () => {
  const kept = {};
  const calls = [];
  let fail = null;
  globalThis.SD.cloud = { cfg: () => ({ cloudUrl: 'u', cloudKey: 'k' }) };
  globalThis.SD.data = {
    cloudCall: async (url, key, action, payload) => { calls.push([action, payload.what]); if (fail) throw new Error(fail); return { ok: true, data: { days } }; },
    kvSet: async (k, v) => { kept[k] = v; }, kvGet: async (k) => kept[k],
  };
  const api = req('../assets/js/marketing/api.js');
  await api.pull();
  await api.sync();
  assert.deepEqual(calls, [['get', 'marketing'], ['metaSync', 'marketing']]);
  assert.equal((await api.cached()).days, days);
  fail = 'Thiếu "what"';
  await assert.rejects(api.pull(), /chưa được cập nhật/);
  fail = 'Meta: token hết hạn';
  await assert.rejects(api.sync(), /token hết hạn/);
});

test('chiến dịch có SHP, Shopee hoặc CPAS trong tên thuộc khối Shopee', () => {
  const { campBlock } = createRequire(import.meta.url)('../assets/js/marketing/model.js');
  assert.deepEqual(['Sunday_Traffic_SHP', 'CPAS tháng 12', 'Sunday_Engagement_Promotion', 'shpx'].map(campBlock), ['shopee', 'shopee', 'social', 'social']);
});

test('đổi META_SINCE sớm hơn thì lượt sau kéo bù từ đó, sau đó lại chỉ lấy 7 ngày', () => {
  const G = createRequire(import.meta.url)('../apps-script/Marketing.gs');
  const old = { to: '2026-12-25', days: {} }; // tệp đã có, chưa ghi from
  assert.equal(G.since(old, '2026-12-25', '2024-01-01'), '2024-01-01');
  const doc = G.merge(old, '2024-01-01', '2026-12-25', {}, 'VND', 'now');
  assert.equal(doc.from, '2024-01-01');
  assert.equal(G.since(doc, '2026-12-25', '2024-01-01'), '2026-12-18');
  assert.equal(G.merge(doc, '2026-12-18', '2026-12-25', {}, 'VND', 'now').from, '2024-01-01');
  assert.equal(G.merge(old, '2026-12-18', '2026-12-25', {}, 'VND', 'now').from, '2026-08-01');
});
