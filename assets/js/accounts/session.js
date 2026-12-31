/* Phiên đăng nhập trên thiết bị này: lưu thẻ và quyền, xóa bản lưu tạm khi đổi người (máy dùng chung). */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  /* số đã nhập (doanh thu, tồn, hóa đơn) chưa đẩy được lên Drive */
  const notSent = async () => (SD.data.kvGet ? (await Promise.all(['unpushed', 'unpushed_bills'].map((k) => SD.data.kvGet(k).catch(() => null)))).flatMap((x) => x || []) : []);

  async function clearCache() {
    await SD.data.resetLocal();
    await SD.data.saveOrders({ orders: {}, files: [], updatedAt: null });
  }

  const unsent = () => (SD.daily && SD.daily.unsent ? SD.daily.unsent().catch(() => 0) : Promise.resolve(0));
  /* đơn chưa gửi: thử gửi một lần rồi mới đếm */
  async function pending() {
    if (!(await unsent())) return 0;
    if (SD.daily.sync) await SD.daily.sync();
    return unsent();
  }
  /* câu kể phần máy này chưa gửi lên Drive, rỗng là không còn gì: dùng trước khi đăng xuất, đổi người */
  async function left() {
    const n = await pending();
    const dirty = await notSent();
    return [n ? `${n} đơn hoặc chỉnh sửa` : '', dirty.length ? 'số doanh thu, tồn kho đã nhập' : ''].filter(Boolean).join(' và ');
  }
  /* mã hết hiệu lực: không để số liệu, khách nằm lại trên máy. Đơn, số nhập chưa gửi thì giữ để đăng nhập lại gửi tiếp */
  async function expire() {
    const n = await unsent();
    const dirty = await notSent();
    await SD.data.resetLocal(false, [...(n ? ['orders_base'] : []), ...(dirty.length ? ['sales', 'inv', 'unpushed'] : [])]).catch(() => {});
    if (!n) await SD.data.saveOrders({ orders: {}, files: [], updatedAt: null }).catch(() => {});
    SD.data.setSettings(Object.assign(SD.data.getSettings(), { cloudKey: '', cloudRole: null, cloudPerms: null, cloudUser: null, cloudExpired: true }));
  }

  /* owner: ai là chủ bản lưu tạm ('manager' = mã Authenticator, 'view' = mã xem, 'acc:<id>' = tài khoản).
     Cùng người đăng nhập lại thì giữ, để đơn chưa kịp gửi không mất. */
  async function signIn(key, role, owner) {
    const s = SD.data.getSettings();
    if (s.cloudOwner !== owner && !(s.cloudOwner === undefined && owner === 'manager')) {
      const what = await left();
      if (what && !root.confirm(`Máy này còn ${what} của người đăng nhập trước chưa gửi lên Drive. Đăng nhập tiếp sẽ mất. Tiếp tục?`)) return false;
      await clearCache().catch(() => {});
    }
    SD.data.setSettings(Object.assign(s, { cloudKey: key, cloudRole: role, cloudPerms: null, cloudUser: null, cloudOwner: owner, cloudExpired: null }));
    SD.session.reload();
    return true;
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

  SD.session = { signIn, signOut, apply, pending, left, expire, reload: () => root.location.reload() };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.session;
})(typeof window !== 'undefined' ? window : globalThis);
