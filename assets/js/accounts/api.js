/* Gọi Apps Script cho đăng nhập và tài khoản. Mật khẩu được băm ngay trên trình duyệt, không gửi đi. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const ROUNDS = 150000;

  const cleanId = (id) => String(id || '').trim().toLowerCase();
  const base64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  /* PBKDF2 với muối theo ID: cùng ID và mật khẩu luôn ra cùng một chuỗi 43 ký tự */
  async function proof(id, password) {
    const enc = new TextEncoder();
    const key = await root.crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    return base64url(await root.crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('sunday-acc-v1|' + cleanId(id)), iterations: ROUNDS }, key, 256));
  }

  async function call(action, payload, anonymous) {
    const s = SD.data.getSettings();
    try {
      return await SD.data.cloudCall(s.cloudUrl, anonymous ? '' : s.cloudKey, action, payload);
    } catch (e) {
      // bản Apps Script cũ không biết đăng nhập bằng ID, cũng không biết hai hành động tài khoản
      const old = /Hành động không hỗ trợ|Thiếu "what"/.test(e.message) || (action === 'login' && payload.id !== undefined && /Mã xác thực|Authenticator/.test(e.message));
      throw old ? new Error('Apps Script trên Drive chưa được cập nhật bản mới') : e;
    }
  }

  const login = async (id, password) => call('login', { id: cleanId(id), proof: await proof(id, password) }, true);
  const loginCode = (code) => call('login', { code }, true);
  const list = async () => (await call('accounts')).accounts;
  /* input: { create, id, name, role, active }; password bỏ trống = giữ mật khẩu cũ */
  async function save(input, password) {
    const payload = Object.assign({}, input, { id: cleanId(input.id) });
    if (password) payload.proof = await proof(payload.id, password);
    return (await call('accountSave', payload)).accounts;
  }

  SD.accounts = Object.assign(SD.accounts || {}, { cleanId, proof, login, loginCode, list, save });
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.accounts;
})(typeof window !== 'undefined' ? window : globalThis);
