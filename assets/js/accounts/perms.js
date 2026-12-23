/* Quyền của người đang dùng web. Bảng quyền do máy chủ gửi về (apps-script/Rules.gs);
   máy chủ bản cũ không gửi thì suy từ vai 'write' | 'view'. Ẩn nút ở đây chỉ cho gọn, chặn thật nằm ở máy chủ. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  const flags = (value, keys) => Object.fromEntries(keys.map((k) => [k, value]));
  const ORDER = ['add', 'edit', 'remove', 'export', 'import', 'pii'];
  const GOODS = ['edit', 'export', 'cost'];
  const BOSS = { pages: null, data: true, manageData: true, accounts: true, orders: flags(true, ORDER), products: flags(true, GOODS) };
  const VIEW = { pages: null, data: true, manageData: false, accounts: false, orders: Object.assign(flags(false, ORDER), { export: true, pii: true }), products: { edit: false, export: true, cost: true } };
  /* tài khoản nhân viên khi chưa hỏi được máy chủ: ít quyền nhất */
  const STAFF = { pages: ['daily', 'd-products', 'd-orders'], data: false, manageData: false, accounts: false, orders: flags(false, ORDER), products: flags(false, GOODS) };

  /* role: 'write' | 'manager' | 'view' | 'sales' | 'marketing' | null; sent: bảng máy chủ gửi */
  const of = (role, sent) => sent || (!role || role === 'write' || role === 'manager' ? BOSS : role === 'view' ? VIEW : STAFF);

  function canSee(p, id) {
    if (id === 'data') return p.manageData;
    if (id === 'accounts') return p.accounts;
    if (id === 'd-import') return p.orders.import;
    return !p.pages || p.pages.includes(id);
  }
  /* bỏ trang không được xem, rồi bỏ đường kẻ và tiêu đề nhóm không còn mục nào phía sau */
  function menu(p, routes) {
    const out = [];
    let gap = null; // đường kẻ hoặc tiêu đề đang chờ mục đầu tiên
    for (const r of routes) {
      if (!r.id) { gap = r; continue; }
      if (!canSee(p, r.id)) continue;
      if (gap && out.length) out.push(gap);
      gap = null;
      out.push(r);
    }
    return out;
  }
  const home = (p) => (p.data ? 'total' : 'daily');
  const ROLE_NAMES = { manager: 'Quản lý', write: 'Quản lý', sales: 'Sales', marketing: 'Marketing', view: 'Chỉ xem' };

  SD.perms = { of, canSee, menu, home, ROLE_NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.perms;
})(typeof window !== 'undefined' ? window : globalThis);
