/* Màn đăng nhập: ID + mật khẩu cho nhân viên, hoặc mã 6 số của Google Authenticator / mã xem.
   Đăng nhập một lần, trình duyệt nhớ. */
(function () {
  'use strict';
  const SD = window.SD;
  let byCode = false; // giữ kiểu đăng nhập khi màn được vẽ lại

  SD.views = SD.views || {};
  SD.views.gate = (S) => {
    const h = SD.u.h;
    const BAD = 'var(--bad, #c0392b)';
    const box = h('div', { class: 'card', style: { maxWidth: '460px', margin: '12vh auto 0' } });
    const msg = h('div', { class: 'mute', style: { marginTop: '10px', minHeight: '20px', color: S.gateMsg ? BAD : '' } }, S.gateMsg || '');
    const say = (text, bad) => { msg.textContent = text; msg.style.color = bad ? BAD : ''; };
    const field = (attrs) => h('input', Object.assign({ class: 'inp', style: { width: '100%', marginTop: '12px' } }, attrs));

    async function byAccount(id, password) {
      if (!id || !password) return say('Nhập đủ ID và mật khẩu.', true);
      const r = await SD.accounts.login(id, password);
      return SD.session.signIn(r.token, r.role, 'acc:' + SD.accounts.cleanId(id));
    }
    async function byKey(value) {
      const v = value.replace(/\s/g, '');
      if (!v) return undefined;
      if (/^\d{6}$/.test(v)) {
        try { const r = await SD.accounts.loginCode(v); return SD.session.signIn(r.token, r.role, 'manager'); }
        catch (e) {
          // máy chủ chưa bật Authenticator: coi chuỗi này là mã xem
          if (!/Chưa bật Google Authenticator/.test(e.message)) throw e; // máy chủ bận, mất mạng: không coi là mã xem
        }
      }
      return SD.session.signIn(v, null, 'view');
    }

    function draw() {
      const inputs = byCode
        ? [field({ type: 'text', autocomplete: 'one-time-code', placeholder: 'Mã 6 số', 'aria-label': 'Mã xác thực' })]
        : [field({ type: 'text', autocomplete: 'username', autocapitalize: 'none', placeholder: 'ID', 'aria-label': 'ID' }), field({ type: 'password', autocomplete: 'current-password', placeholder: 'Mật khẩu', 'aria-label': 'Mật khẩu' })];
      const btn = h('button', { class: 'btn pri', type: 'submit' }, 'Đăng nhập');
      const form = h('form', { onsubmit: async (e) => {
        e.preventDefault();
        btn.disabled = true; say('Đang kiểm tra…');
        try { if ((await (byCode ? byKey(inputs[0].value) : byAccount(inputs[0].value, inputs[1].value))) === false) say(''); }
        catch (err) { say(err.message + '.', true); }
        finally { btn.disabled = false; }
      } }, inputs, msg, h('div', { style: { marginTop: '10px', display: 'flex', gap: '8px', flexWrap: 'wrap' } }, btn,
        h('button', { class: 'btn', type: 'button', onclick: () => { byCode = !byCode; say(''); draw(); } }, byCode ? 'Đăng nhập bằng ID' : 'Dùng mã Authenticator')));
      box.replaceChildren(h('h3', null, 'SUNDAY · Báo cáo điều hành'),
        h('div', { class: 'hint' }, byCode ? 'Mở Google Authenticator, nhập mã 6 số của mục SUNDAY. Dành cho quản lý.' : 'Nhập ID và mật khẩu do quản lý cấp. Chỉ cần đăng nhập một lần trên mỗi trình duyệt.'),
        form);
    }
    draw();
    return box;
  };
})();
