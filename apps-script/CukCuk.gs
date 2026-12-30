/**
 * Kết nối CukCuk Open Platform (chuỗi moments). File riêng, dán thành tệp mới "CukCuk.gs" cạnh Code.gs.
 *
 * Script Properties cần có (chỉ CUKCUK_SECRET là bí mật):
 *   CUKCUK_DOMAIN = moments
 *   CUKCUK_APPID  = CUKCUKOpenPlatform
 *   CUKCUK_SECRET = khóa bí mật (tự nhập, không đưa vào code hay chat)
 *
 * Tài liệu: https://graphapi.cukcuk.vn/document/ (chỉ mô tả phần đăng nhập).
 * Chữ ký = HMAC-SHA256 (hex) của chuỗi JSON {"AppID","Domain","LoginTime"} (thứ tự alphabet), key = SecretKey.
 * Tham số đăng nhập hiệu lực 5 phút; token sống 1 ngày; không gọi đăng nhập song song.
 */

const CUKCUK_LOGIN_URL = 'https://graphapi.cukcuk.vn/api/Account/Login';

function cukcukSign_(json, secret) {
  const bytes = Utilities.computeHmacSha256Signature(json, secret);
  return bytes.map(function (b) { return ('0' + (b < 0 ? b + 256 : b).toString(16)).slice(-2); }).join('');
}

const CUKCUK_TOKEN_KEY = 'cukcuk_token';

/** Token dùng chung cho mọi lần chạy (6 giờ): các trigger không đăng nhập chồng nhau làm hỏng token của nhau. */
function cukcukToken_() {
  const cache = CacheService.getScriptCache();
  const lock = LockService.getScriptLock();
  lock.waitLock(60000);
  try {
    const kept = cache.get(CUKCUK_TOKEN_KEY);
    if (kept) return JSON.parse(kept);
    const d = cukcukLogin_();
    const out = { AccessToken: d.AccessToken, CompanyCode: d.CompanyCode };
    cache.put(CUKCUK_TOKEN_KEY, JSON.stringify(out), 21600);
    return out;
  } finally { lock.releaseLock(); }
}

/** Đọc trả lời của CukCuk. Lỗi thì ném ra (và bỏ token đã lưu) để không ghi số rỗng đè lên số đúng. */
function cukcukBody_(res) {
  let body = null;
  try { body = JSON.parse(res.getContentText()); } catch (e) { body = null; }
  const code = res.getResponseCode();
  if (code !== 200 || !body || body.Success === false) {
    if (code === 401 || code === 403) CacheService.getScriptCache().remove(CUKCUK_TOKEN_KEY);
    throw new Error('CukCuk lỗi: HTTP ' + code + ', ' + ((body && body.ErrorMessage) || 'trả lời không đọc được'));
  }
  return body;
}

/** Đăng nhập, trả ServiceResult.Data { AccessToken, CompanyCode, Environment, ... }. Ném lỗi nếu thất bại. */
function cukcukLogin_() {
  const domain = prop_('CUKCUK_DOMAIN'), appId = prop_('CUKCUK_APPID'), secret = prop_('CUKCUK_SECRET');
  if (!domain || !appId || !secret) throw new Error('Thiếu CUKCUK_DOMAIN / CUKCUK_APPID / CUKCUK_SECRET trong Script Properties');
  const loginTime = new Date().toISOString();
  const data = '{"AppID":' + JSON.stringify(appId) + ',"Domain":' + JSON.stringify(domain) + ',"LoginTime":' + JSON.stringify(loginTime) + '}';
  const res = UrlFetchApp.fetch(CUKCUK_LOGIN_URL, {
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    payload: JSON.stringify({ Domain: domain, AppID: appId, LoginTime: loginTime, SignatureInfo: cukcukSign_(data, secret) }),
  });
  const body = JSON.parse(res.getContentText() || '{}');
  if (res.getResponseCode() !== 200 || !body.Success || !body.Data) {
    throw new Error('CukCuk đăng nhập lỗi: HTTP ' + res.getResponseCode() + ', ErrorType ' + body.ErrorType + ', ' + (body.ErrorMessage || ''));
  }
  return body.Data;
}

/** Chạy tay trong trình soạn thảo để thử khóa. Chỉ ghi kết quả đúng/sai, không ghi token hay khóa. */
function testCukcukLogin() {
  const d = cukcukLogin_();
  Logger.log('Đăng nhập CukCuk OK. Domain=%s, CompanyCode=%s, Environment=%s, có token=%s', d.Domain, d.CompanyCode, d.Environment, !!d.AccessToken);
}

/* ---------- Đồng bộ doanh thu moments về Drive (moments-sales.json) ---------- */
const MOM_FILE = 'moments-sales.json';
const MOM_PREV = 'moments-sales.prev.json';
const MOM_BUDGET_MS = 5 * 60 * 1000;
const MOM_TZ = 'Asia/Ho_Chi_Minh';

function momNext_(day) { return new Date(new Date(day + 'T12:00:00Z').getTime() + 86400000).toISOString().slice(0, 10); }
function momPrev_(day, n) { return new Date(new Date(day + 'T12:00:00Z').getTime() - n * 86400000).toISOString().slice(0, 10); }

function momLoad_() {
  const f = file_(MOM_FILE, true);
  const text = f.getBlob().getDataAsString();
  let j = {};
  // file có nội dung mà đọc không được: dừng, vì ghi tiếp sẽ mất cả lịch sử
  if (text.trim()) { try { j = JSON.parse(text); } catch (e) { throw new Error('moments-sales.json đọc không được, không ghi đè. Khôi phục từ moments-sales.prev.json'); } }
  if (!j.days) j = { v: 1, days: {}, cursor: null, branches: {} };
  return { f: f, j: j };
}

/** Gộp một ngày: theo chi nhánh, tổng hóa đơn và từng mặt hàng. Thay hẳn dữ liệu ngày đó. */
/** Giờ của hóa đơn ("08".."23") nếu RefDate có kèm giờ, không thì null. */
function momHour_(x) { const m = /[T ](\d\d):\d\d/.exec(String(x.RefDate)); return m ? m[1] : null; }
function momAddHour_(out, x) {
  const hh = momHour_(x);
  if (hh === null) return;
  const H = (out.h = out.h || {});
  const o = (H[hh] = H[hh] || [0, 0]);
  o[0]++; o[1] += x.TotalAmount || 0;
}
/** RefDate chỉ có ngày (giờ luôn 00) thì bỏ, tránh một cột giờ giả. */
function momDropFakeHours_(out) { if (out.h && Object.keys(out.h).length === 1 && out.h['00']) delete out.h; }
let MOM_CALLS = 0; // đếm số lượt gọi phân trang trong một lần chạy (để giới hạn backfill)

function momDay_(hdr, day) {
  const inv = [];
  for (let page = 1; page < 60; page++) {
    const r = cukcukBody_(UrlFetchApp.fetch('https://graphapi.cukcuk.vn/api/v1/sainvoices/paging', { method: 'post', muteHttpExceptions: true, headers: hdr, contentType: 'application/json', payload: JSON.stringify({ Page: page, Limit: 100, LastSyncDate: day + 'T00:00:00' }) }));
    const arr = r.Data || [];
    let past = false;
    arr.forEach(function (x) {
      const dd = String(x.RefDate).slice(0, 10);
      if (dd === day && x.RefType === 550) inv.push(x); else if (dd > day) past = true;
    });
    if (past || arr.length < 100) break;
  }
  const out = { n: inv.length, b: {} };
  inv.forEach(function (x) { momAddHour_(out, x); });
  momDropFakeHours_(out);
  for (let i = 0; i < inv.length; i += 20) {
    const chunk = inv.slice(i, i + 20);
    const res = UrlFetchApp.fetchAll(chunk.map(function (x) { return { url: 'https://graphapi.cukcuk.vn/api/v1/sainvoices/detail/' + x.RefId, method: 'get', muteHttpExceptions: true, headers: hdr }; }));
    res.forEach(function (r, k) {
      const h = chunk[k];
      const B = (out.b[h.BranchId] = out.b[h.BranchId] || { n: 0, amt: 0, disc: 0, tot: 0, it: {} });
      B.n++; B.amt += h.Amount || 0; B.disc += h.DiscountAmount || 0; B.tot += h.TotalAmount || 0;
      let lines = [];
      try { lines = JSON.parse(r.getContentText()).Data.SAInvoiceDetails || []; } catch (e) { B.err = (B.err || 0) + 1; }
      lines.forEach(function (l) {
        const o = (B.it[l.ItemCode] = B.it[l.ItemCode] || [l.ItemName, 0, 0, 0, 0]);
        o[1] += l.Quantity || 0; o[2] += l.Amount || 0; o[3] += (l.PromotionAmount || 0) + (l.SAInvoicePromotionAmount || 0); o[4] += l.RevenueAmount || 0;
      });
    });
  }
  return out;
}

/** Bản nhẹ của momDay_: chỉ lấy tổng hóa đơn theo ngày (1-2 lần gọi API), không lấy từng món. Dùng để kéo lịch sử mà không hết hạn mức UrlFetch (20.000 lần/ngày). */
function momDayLite_(hdr, day) {
  const out = { n: 0, b: {}, lite: true };
  for (let page = 1; page < 60; page++) {
    const r = cukcukBody_(UrlFetchApp.fetch('https://graphapi.cukcuk.vn/api/v1/sainvoices/paging', { method: 'post', muteHttpExceptions: true, headers: hdr, contentType: 'application/json', payload: JSON.stringify({ Page: page, Limit: 100, LastSyncDate: day + 'T00:00:00' }) }));
    const arr = r.Data || [];
    MOM_CALLS++;
    let past = false;
    arr.forEach(function (x) {
      const dd = String(x.RefDate).slice(0, 10);
      if (dd === day && x.RefType === 550) {
        momAddHour_(out, x);
        out.n++;
        const B = (out.b[x.BranchId] = out.b[x.BranchId] || { n: 0, amt: 0, disc: 0, tot: 0, it: {} });
        B.n++; B.amt += x.Amount || 0; B.disc += x.DiscountAmount || 0; B.tot += x.TotalAmount || 0;
      } else if (dd > day) past = true;
    });
    if (past || arr.length < 100) break;
  }
  momDropFakeHours_(out);
  return out;
}

/** Số hóa đơn lỗi (không lấy được món) của một ngày. */
function momErr_(d) { return Object.keys(d.b || {}).reduce(function (a, k) { return a + (d.b[k].err || 0); }, 0); }
/** Lý do không nên ghi data đè lên old; không có lý do thì trả ''. */
function momWorse_(old, data) {
  if (!old || !old.n) return '';
  if (data.n < old.n * 0.5) return 'ít hơn hẳn (' + data.n + ' < ' + old.n + ' hóa đơn)';
  if (momErr_(data) > momErr_(old)) return 'thiếu món của ' + momErr_(data) + ' hóa đơn';
  return '';
}

/** Mỗi ngày một bản lùi trước lần ghi đầu tiên. */
function momBackup_(f) {
  const props = PropertiesService.getScriptProperties();
  const today = Utilities.formatDate(new Date(), MOM_TZ, 'yyyy-MM-dd');
  if (props.getProperty('MOM_BAK_DAY') === today) return;
  file_(MOM_PREV, true).setContent(f.getBlob().getDataAsString());
  props.setProperty('MOM_BAK_DAY', today);
}

/** Ghi một ngày vào file (đọc lại file mới nhất trong khóa, tránh hai lần chạy ghi đè nhau).
 *  Số mới tệ hơn số đang có thì giữ số cũ. Trả '' hoặc lý do bỏ qua. */
function momPut_(day, data, cursorKey, cursorVal) {
  const lock = LockService.getScriptLock();
  lock.waitLock(60000);
  try {
    const S = momLoad_();
    const why = momWorse_(S.j.days[day], data);
    momBackup_(S.f);
    if (!why) S.j.days[day] = data;
    if (cursorKey) S.j[cursorKey] = cursorVal;
    S.j.updatedAt = new Date().toISOString();
    S.f.setContent(JSON.stringify(S.j));
    return why;
  } finally { lock.releaseLock(); }
}

/** Chạy hằng ngày bằng trigger. Xử lý theo ngày, tối đa ~5 phút, lưu mốc. Luôn nạp lại 3 ngày gần nhất. */
function syncCukcuk() {
  const t0 = Date.now();
  const d = cukcukToken_();
  const hdr = { Authorization: 'Bearer ' + d.AccessToken, CompanyCode: d.CompanyCode };
  const S = momLoad_();
  const today = Utilities.formatDate(new Date(), MOM_TZ, 'yyyy-MM-dd');
  const lim = momPrev_(today, 3);
  let day = S.j.cursor || prop_('MOM_START') || '2026-12-01';
  if (day > lim) day = lim;
  let done = 0;
  while (day <= today && Date.now() - t0 < MOM_BUDGET_MS) {
    momPut_(day, momDay_(hdr, day), 'cursor', day);
    done++;
    day = momNext_(day);
  }
  Logger.log('Đã đồng bộ %s ngày, mốc=%s, hôm nay=%s, mất %s giây', done, S.j.cursor, today, Math.round((Date.now() - t0) / 1000));
}

/** Kéo lịch sử từ 30/06/2023 (ngày moments có hóa đơn đầu tiên) đến trước 01/12/2026. Đặt trigger mỗi 5 phút; chạy xong thì tự không làm gì nữa. */
const MOM_BF_START = '2023-06-30'; // lùi tới ngày này
const MOM_BF_CAP = 4000; // tối đa số lượt gọi API cho backfill mỗi ngày, phần còn lại để dành cho xem live
const MOM_BF_FROM = '2026-11-30'; // bắt đầu từ đây, lùi dần về quá khứ (hôm nay và tháng 12/2026 do syncCukcuk / nút Cập nhật ngay lo)
/** Ghi mốc con trỏ mà không đụng dữ liệu ngày. */
function momSetCursor_(key, val) {
  const lock = LockService.getScriptLock();
  lock.waitLock(60000);
  try { const S = momLoad_(); S.j[key] = val; S.f.setContent(JSON.stringify(S.j)); } finally { lock.releaseLock(); }
}
/** Kéo lịch sử LÙI từ 30/11/2026 về 30/06/2023 (tháng gần nhất trước), chỉ lấy tổng theo ngày (nhẹ), bỏ qua ngày đã có dữ liệu. Trigger 5 phút. */
function backfillCukcuk() {
  const props = PropertiesService.getScriptProperties();
  const running = Number(props.getProperty('BF_RUN') || 0);
  if (running && Date.now() - running < 6 * 60 * 1000) { Logger.log('Đang có lần chạy khác, bỏ qua'); return; }
  const S0 = momLoad_();
  let day = S0.j.bfBack || MOM_BF_FROM;
  if (day < MOM_BF_START) { Logger.log('Backfill đã xong. Có thể xóa trigger backfillCukcuk.'); return; }
  const todayKey = Utilities.formatDate(new Date(), MOM_TZ, 'yyyy-MM-dd');
  let used = props.getProperty('BF_USED_DAY') === todayKey ? Number(props.getProperty('BF_USED') || 0) : 0;
  if (used >= MOM_BF_CAP) { Logger.log('Đã dùng %s/%s lượt hôm nay, dừng để dành cho xem live', used, MOM_BF_CAP); return; }
  props.setProperty('BF_RUN', String(Date.now()));
  const t0 = Date.now();
  let done = 0;
  try {
    const d = cukcukToken_();
    const hdr = { Authorization: 'Bearer ' + d.AccessToken, CompanyCode: d.CompanyCode };
    while (day >= MOM_BF_START && Date.now() - t0 < MOM_BUDGET_MS && used < MOM_BF_CAP) {
      if (!S0.j.days[day]) { MOM_CALLS = 0; momPut_(day, momDayLite_(hdr, day), 'bfBack', momPrev_(day, 1)); used += MOM_CALLS; done++; }
      day = momPrev_(day, 1);
    }
  } finally { props.deleteProperty('BF_RUN'); props.setProperty('BF_USED_DAY', todayKey); props.setProperty('BF_USED', String(used)); }
  momSetCursor_('bfBack', day);
  Logger.log('Backfill lùi: %s ngày mới, mốc tiếp theo=%s, đích=%s, mất %s giây', done, day, MOM_BF_START, Math.round((Date.now() - t0) / 1000));
}

/** Số hóa đơn và tổng tiền theo chi nhánh, để so nhanh xem ngày có gì mới. */
function momSig_(d) { return Object.keys(d.b || {}).sort().map(function (k) { return k + ':' + d.b[k].n + ':' + Math.round(d.b[k].tot); }).join('|'); }

/** Cập nhật hôm nay (khoảng 10 giây; hôm qua do trigger hằng đêm lo). Trả { ok, done }. Dùng cho trigger 15 phút và nút "Cập nhật ngay" trên web. */
function syncToday_() {
  const d = cukcukToken_();
  const hdr = { Authorization: 'Bearer ' + d.AccessToken, CompanyCode: d.CompanyCode };
  const today = Utilities.formatDate(new Date(), MOM_TZ, 'yyyy-MM-dd');
  const old = momLoad_().j.days[today];
  // xem tổng trước (1-2 lượt gọi); không đổi thì khỏi tải lại chi tiết từng hóa đơn
  if (old && !old.lite && !momErr_(old) && momSig_(momDayLite_(hdr, today)) === momSig_(old)) {
    momSetCursor_('updatedAt', new Date().toISOString());
    return { ok: true, done: [today + ': không đổi (' + old.n + ' hóa đơn)'] };
  }
  const data = momDay_(hdr, today);
  const why = momPut_(today, data);
  return { ok: true, done: [today + ': ' + (why ? 'giữ số cũ, số mới ' + why : data.n + ' hóa đơn')] };
}

/** Chạy tay trong editor. */
function syncCukcukToday() { Logger.log(JSON.stringify(syncToday_())); }

/** Gọi từ web (nút "Cập nhật ngay"): giới hạn 1 lần / phút, lỗi trả về dạng chữ để web hiện. */
function syncNow_() {
  const cache = CacheService.getScriptCache();
  if (cache.get('sync_now')) return { ok: false, error: 'Vừa cập nhật xong, chờ khoảng 1 phút rồi bấm lại' };
  cache.put('sync_now', '1', 60);
  try { return syncToday_(); } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

/** Kiểm tra nhanh: tổng theo ngày đã lưu (không in tên món). */
function checkCukcukData() {
  const j = momLoad_().j;
  Object.keys(j.days).sort().forEach(function (day) {
    let n = 0, amt = 0, disc = 0, tot = 0, lineRev = 0, lineAmt = 0, nb = 0, err = 0;
    Object.keys(j.days[day].b).forEach(function (b) {
      const B = j.days[day].b[b]; nb++; n += B.n; amt += B.amt; disc += B.disc; tot += B.tot; err += B.err || 0;
      Object.keys(B.it).forEach(function (k) { lineAmt += B.it[k][2]; lineRev += B.it[k][4]; });
    });
    Logger.log('%s n=%s ch=%s Amount=%s Disc=%s Total=%s | dòng: Amount=%s Revenue=%s err=%s', day, n, nb, Math.round(amt), Math.round(disc), Math.round(tot), Math.round(lineAmt), Math.round(lineRev), err);
  });
}
