/* Phiên đăng nhập trên thiết bị này: lưu thẻ và quyền, xóa bản lưu tạm khi đổi người (máy dùng chung). */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  async function clearCache() {
    await SD.data.resetLocal();
    await SD.data.saveOrders({ orders: {}, files: [], updatedAt: null });
  }

  /* owner: ai là chủ bản lưu tạm ('manager' = mã Authenticator, 'view' = mã xem, 'acc:<id>' = tài khoản).
     Cùng người đăng nhập lại thì giữ, để đơn chưa kịp gửi không mất. */
  async function signIn(key, role, owner) {
    const s = SD.data.getSettings();
    if (s.cloudOwner !== owner && !(s.cloudOwner === undefined && owner === 'manager')) await clearCache().catch(() => {});
    SD.data.setSettings(Object.assign(s, { cloudKey: key, cloudRole: role, cloudPerms: null, cloudUser: null, cloudOwner: owner }));
    SD.session.reload();
  }
  async function signOut() {
    await clearCache().catch(() => {});
    localStorage.removeItem('bcn_settings');
    root.location.hash = '';
    SD.session.reload();
  }

  /* áp kết quả "meta" của máy chủ. Trả true nếu vai hoặc quyền đổi (cần vẽ lại) */
  function apply(S, meta) {
    if (!meta.role) return false;
    const next = { cloudRole: meta.role, cloudPerms: meta.perms || null, cloudUser: meta.user || null };
    const cur = SD.data.getSettings();
    if (Object.keys(next).every((k) => JSON.stringify(cur[k] || null) === JSON.stringify(next[k]))) return false;
    const s = Object.assign(cur, next);
    SD.data.setSettings(s);
    S.settings = s;
    S.role = meta.role;
    S.perms = SD.perms.of(meta.role, meta.perms);
    return true;
  }

  SD.session = { signIn, signOut, apply, reload: () => root.location.reload() };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.session;
})(typeof window !== 'undefined' ? window : globalThis);
