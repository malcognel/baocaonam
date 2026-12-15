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
