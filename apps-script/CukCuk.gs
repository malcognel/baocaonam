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
const MOM_BUDGET_MS = 5 * 60 * 1000;
const MOM_TZ = 'Asia/Ho_Chi_Minh';

function momNext_(day) { return new Date(new Date(day + 'T12:00:00Z').getTime() + 86400000).toISOString().slice(0, 10); }
function momPrev_(day, n) { return new Date(new Date(day + 'T12:00:00Z').getTime() - n * 86400000).toISOString().slice(0, 10); }

function momLoad_() {
  const f = file_(MOM_FILE, true);
  let j = {};
  try { j = JSON.parse(f.getBlob().getDataAsString()); } catch (e) { j = {}; }
  if (!j.days) j = { v: 1, days: {}, cursor: null, branches: {} };
  return { f: f, j: j };
}

/** Gộp một ngày: theo chi nhánh, tổng hóa đơn và từng mặt hàng. Thay hẳn dữ liệu ngày đó. */
function momDay_(hdr, day) {
  const inv = [];
  for (let page = 1; page < 60; page++) {
    const r = JSON.parse(UrlFetchApp.fetch('https://graphapi.cukcuk.vn/api/v1/sainvoices/paging', { method: 'post', muteHttpExceptions: true, headers: hdr, contentType: 'application/json', payload: JSON.stringify({ Page: page, Limit: 100, LastSyncDate: day + 'T00:00:00' }) }).getContentText());
    const arr = r.Data || [];
    let past = false;
    arr.forEach(function (x) {
      const dd = String(x.RefDate).slice(0, 10);
      if (dd === day && x.RefType === 550) inv.push(x); else if (dd > day) past = true;
    });
    if (past || arr.length < 100) break;
  }
  const out = { n: inv.length, b: {} };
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

/** Ghi một ngày vào file (đọc lại file mới nhất trong khóa, tránh hai lần chạy ghi đè nhau). */
function momPut_(day, data, cursorKey, cursorVal) {
  const lock = LockService.getScriptLock();
  lock.waitLock(60000);
  try {
    const S = momLoad_();
    S.j.days[day] = data;
    if (cursorKey) S.j[cursorKey] = cursorVal;
    S.j.updatedAt = new Date().toISOString();
    S.f.setContent(JSON.stringify(S.j));
  } finally { lock.releaseLock(); }
}

/** Chạy hằng ngày bằng trigger. Xử lý theo ngày, tối đa ~5 phút, lưu mốc. Luôn nạp lại 3 ngày gần nhất. */
function syncCukcuk() {
  const t0 = Date.now();
  const d = cukcukLogin_();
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

/** Kéo lịch sử từ 01/01/2024 đến trước 01/12/2026. Đặt trigger mỗi 5 phút; chạy xong thì tự không làm gì nữa. */
const MOM_BF_START = '2024-01-01';
const MOM_BF_STOP = '2026-12-01';
function backfillCukcuk() {
  const props = PropertiesService.getScriptProperties();
  const running = Number(props.getProperty('BF_RUN') || 0);
  if (running && Date.now() - running < 6 * 60 * 1000) { Logger.log('Đang có lần chạy khác, bỏ qua'); return; }
  const S0 = momLoad_();
  let day = S0.j.bfCursor || MOM_BF_START;
  if (day >= MOM_BF_STOP) { Logger.log('Backfill đã xong (mốc %s). Có thể xóa trigger backfillCukcuk.', day); return; }
  props.setProperty('BF_RUN', String(Date.now()));
  const t0 = Date.now();
  let done = 0;
  try {
    const d = cukcukLogin_();
    const hdr = { Authorization: 'Bearer ' + d.AccessToken, CompanyCode: d.CompanyCode };
    while (day < MOM_BF_STOP && Date.now() - t0 < MOM_BUDGET_MS) {
      momPut_(day, momDay_(hdr, day), 'bfCursor', momNext_(day));
      day = momNext_(day);
      done++;
    }
  } finally { props.deleteProperty('BF_RUN'); }
  Logger.log('Backfill: %s ngày, mốc tiếp theo=%s, đích=%s, mất %s giây', done, day, MOM_BF_STOP, Math.round((Date.now() - t0) / 1000));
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
