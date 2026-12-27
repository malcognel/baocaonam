import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { suggest, pulse, expired } = require('../assets/js/marketing/rules.js');

const info = (name, o) => Object.assign({ name, campaign: 'C', objective: 'OUTCOME_ENGAGEMENT', freq: 1, active: true, budget: 200000, shared: false }, o);
const dates = ['18', '19', '20', '21', '22', '23', '24'].map((d) => '2026-12-' + d);
const make = (rows, infos) => ({ days: Object.fromEntries(dates.map((d, i) => [d, rows.map((r) => r(i))])), info: infos });

test('tắt bài đắt, tăng bài rẻ, giảm bài giá tăng liền 3 ngày; bài đã tắt thì bỏ qua', () => {
  const ads = make([
    () => ['dat', 200000, 1000, 10, 1],
    () => ['re', 100000, 1000, 10, 10],
    (i) => ['tang', 100000, 1000, 10, i < 4 ? 8 : 8 - (i - 3) * 2],
    () => ['nghi', 900000, 1000, 10, 0],
  ], { dat: info('Đắt'), re: info('Rẻ'), tang: info('Tăng giá'), nghi: info('Đã tắt', { active: false }) });
  const r = suggest(ads, '2026-12-25');
  assert.equal(r.until, '2026-12-24');
  assert.deepEqual(r.items.map((x) => [x.name, x.type]), [['Đắt', 'off'], ['Tăng giá', 'down'], ['Rẻ', 'up']]);
  assert.match(r.items[2].action, /Tăng 20% từ 200\.000 đ lên 240\.000 đ/);
  assert.match(r.items[0].message, /bài "Đắt"/);
  assert.match(r.items[0].tag, /^đắt gấp \d+,\d lần$/);
  assert.equal(r.items[0].num, 'tiêu 1,4 tr');
  assert.equal(r.items[2].num, '200k → 240k/ngày');
});

test('bài kéo truy cập chấm theo lượt bấm, không theo tin nhắn', () => {
  const ads = make([() => ['shp', 200000, 9000, 300, 0]], { shp: info('SHP', { objective: 'OUTCOME_TRAFFIC' }) });
  assert.deepEqual(suggest(ads, '2026-12-25').items, []);
});

test('thấy quá nhiều lần và CTR giảm thì đề nghị làm content mới', () => {
  const ads = make([(i) => ['cu', 100000, 1000, i < 4 ? 20 : 10, 5]], { cu: info('Cũ', { freq: 3.4 }) });
  assert.deepEqual(suggest(ads, '2026-12-25').items.map((x) => x.type), ['content']);
});

test('nhận ra đợt đã qua theo tên', () => {
  assert.equal(expired('Sunday_Engagement_BlackFriday', '2026-12-25'), true);
  assert.equal(expired('Sunday_Awareness_Promotion_December Livestream', '2026-12-25'), false);
  assert.equal(expired('Promo_November', '2026-12-25'), true);
});

test('nhận ra khoảng ngày đã hết ghi trong tên bài', () => {
  assert.equal(expired('B2G1 (21 - 23/12)_Vỏ gối', '2026-12-25'), true);
  assert.equal(expired('Sale30% (10-20/12)_Chăn Ga', '2026-12-20'), false);
  assert.equal(expired('Sale30% (23/12/2026 - 3/1/2027)', '2026-12-25'), false);
  assert.equal(expired('Tết (28/12 - 3/1)', '2026-12-30'), false);
});

test('Meta báo ACTIVE nhưng đã ngừng tiêu thì không tính là đang chạy', () => {
  const ads = make([(i) => ['het', i < 6 ? 100000 : 0, 1000, 10, 20], () => ['re', 100000, 1000, 10, 2]], { het: info('Hết lịch'), re: info('Còn chạy') });
  const r = suggest(ads, '2026-12-25');
  assert.equal(r.live, 1);
  assert.deepEqual(r.items.map((x) => x.name).filter((n) => n === 'Hết lịch'), []);
});

test('ngày gần nhất so với trung bình 7 ngày trước, bỏ ngày hôm nay', () => {
  const days = { '2026-12-22': [['a', 100, 0, 0, 2]], '2026-12-23': [['a', 300, 0, 0, 2]], '2026-12-24': [['a', 500, 0, 0, 5]], '2026-12-25': [['a', 9, 0, 0, 0]] };
  const p = pulse(days, '2026-12-25');
  assert.deepEqual([p.d, p.spend, p.avgSpend, p.cpmsg, p.avgCpmsg], ['2026-12-24', 500, 200, 100, 100]);
});

test('Apps Script: gộp số từng bài với trạng thái và ngân sách', () => {
  globalThis.META_MSG = 'onsite_conversion.messaging_conversation_started_7d';
  const { ads } = require('../apps-script/MarketingAds.gs');
  const out = ads([{ date_start: '2026-12-24', ad_id: '1', ad_name: 'A', campaign_name: 'C', objective: 'OUTCOME_ENGAGEMENT', spend: '1000', actions: [{ action_type: globalThis.META_MSG, value: '3' }] }],
    [{ ad_id: '1', frequency: '2.5' }], [{ id: '1', created_time: '2026-12-23T09:00:00+0700', campaign: { daily_budget: '300000' } }]);
  assert.deepEqual(out.days['2026-12-24'], [['1', 1000, 0, 0, 3]]);
  assert.equal(out.info['1'].created, '2026-12-23');
  assert.deepEqual([out.info['1'].active, out.info['1'].budget, out.info['1'].shared, out.info['1'].freq], [true, 300000, true, 2.5]);
});

test('địa chỉ gọi Meta không còn ký tự Apps Script từ chối', () => {
  const urls = [];
  Object.assign(globalThis, { metaBase_: () => 'https://graph.facebook.com/v/act_1', metaPages_: (u) => (urls.push(u), []), metaShift_: (d) => d });
  require('../apps-script/MarketingAds.gs').fetch('2026-12-25');
  assert.equal(urls.length, 3);
  for (const u of urls) assert.doesNotMatch(u, /[{}\[\]" ]/);
});

test('trạng thái bài: đang chạy, còn bật mà ngừng tiêu, đã tắt', () => {
  const { runState } = require('../assets/js/marketing/rules.js');
  const advice = require('../assets/js/marketing/advice.js');
  const ads = make([() => ['chay', 100, 1, 0, 0], (i) => ['ngung', i < 6 ? 100 : 0, 1, 0, 0], () => ['tat', 100, 1, 0, 0]],
    { chay: info('A'), ngung: info('B'), tat: info('C', { active: false }) });
  const state = runState(ads, '2026-12-25');
  assert.deepEqual(['chay', 'ngung', 'tat', 'la'].map(state), ['on', 'idle', 'off', 'off']);
  const row = { goal: 'msgs', msgs: 0, spend: 900000, clicks: 0, impr: 0, ctr: null, change: null, key: null, qty: null };
  const avg = { msgs: 50000 };
  assert.equal(advice.ad(Object.assign({ run: 'on' }, row), avg).level, 'bad');
  const off = advice.ad(Object.assign({ run: 'off' }, row), avg);
  assert.deepEqual([off.level, off.title, off.todo], ['info', 'Đã tắt, không cần nhắc tắt', '']);
  assert.match(off.why, /Nên tắt hoặc làm lại/);
});

test('Apps Script: lấy ảnh, chữ, đường dẫn xem bài; lượt lỗi thì giữ bản cũ', () => {
  const { view, keep } = require('../apps-script/MarketingAds.gs');
  const v = view({ preview_shareable_link: 'https://fb.me/x', creative: { thumbnail_url: 'https://t', effective_object_story_id: '1_2',
    object_story_spec: { link_data: { message: 'Chữ bài', child_attachments: [{ picture: 'https://a' }, { picture: 'https://b' }], call_to_action: { type: 'SHOP_NOW' } } } } });
  assert.deepEqual(v, { thumb: 'https://t', img: 'https://t', text: 'Chữ bài', cta: 'SHOP_NOW', cards: ['https://a', 'https://b'], link: 'https://fb.me/x', post: '1_2' });
  const ads = { info: { a: {}, b: { view: { thumb: 'mới' } } } };
  keep(ads, { info: { a: { view: v }, b: { view: v } } });
  assert.deepEqual([ads.info.a.view, ads.info.b.view.thumb], [v, 'mới']);
});

test('Apps Script: hỏi ảnh bài qua danh sách bài có lọc id, không dùng ?ids=', () => {
  const urls = [];
  const day = { date_start: '2026-12-24', ad_id: '7', ad_name: 'A', spend: '1' };
  Object.assign(globalThis, { META_MSG: 'm', metaBase_: () => 'https://graph.facebook.com/v/act_1', metaShift_: (d) => d,
    metaPages_: (u) => (urls.push(u), /time_increment/.test(u) ? [day] : /filtering/.test(u) ? [{ id: '7', creative: { thumbnail_url: 'https://t' } }] : []) });
  const out = require('../apps-script/MarketingAds.gs').fetch('2026-12-25');
  assert.equal(urls.length, 4);
  assert.doesNotMatch(urls[3], /[?&]ids=|[{}\[\]" ]/);
  assert.match(decodeURIComponent(urls[3]), /"field":"ad.id","operator":"IN","value":\["7"\]/);
  assert.deepEqual([out.info['7'].view.thumb, out.viewError], ['https://t', undefined]);
});

test('Apps Script: bài chỉ có ảnh đại diện trang thì lấy ảnh của bài đăng; thiếu quyền thì giữ nguyên và báo lỗi', () => {
  const { pictures } = require('../apps-script/MarketingAds.gs');
  const logo = 'https://cdn/v/t39.30808-1/logo.jpg';
  const info = () => ({ a: { view: { thumb: logo, img: logo, post: '1_2' } }, b: { view: { thumb: 'https://t', img: 'https://t', post: '1_3' } } });
  const urls = [];
  let reply = (url) => (/fields=access_token/.test(url) ? { access_token: 'p' }
    : { full_picture: 'https://anh', attachments: { data: [{ subattachments: { data: [{ media: { image: { src: 'https://1' } } }] } }] } });
  Object.assign(globalThis, { metaBase_: () => 'https://graph.facebook.com/v/act_9', prop_: () => 's',
    UrlFetchApp: { fetch: (url) => (urls.push(url), { getContentText: () => JSON.stringify(reply(url)) }) } });
  const ok = info();
  assert.equal(pictures(ok), '');
  assert.deepEqual(ok.a.view, { thumb: 'https://anh', img: 'https://anh', post: '1_2', cards: ['https://1'] });
  assert.equal(urls.length, 2);
  assert.doesNotMatch(urls[1], /act_|[{} ]/);
  reply = () => ({ error: { message: 'thiếu quyền' } });
  const bad = info();
  assert.equal(pictures(bad), 'Meta: thiếu quyền');
  assert.equal(bad.a.view.img, logo);
});
