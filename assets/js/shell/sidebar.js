/* Menu bên trái: chỉ hiện trang được xem, chân menu có tên người dùng và Đăng xuất. */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const h = U.h;

  const brand = () => h('div', { class: 'brand' }, h('div', { class: 'logo' }, 'S'), h('div', null, h('b', null, 'SUNDAY'), h('small', null, 'Báo cáo điều hành')));
  const who = (S) => {
    const user = S.settings.cloudUser;
    const role = SD.perms.ROLE_NAMES[S.role];
    return user ? `${user.name} · ${role}` : S.role === 'view' ? role : null;
  };

  function nav(S) {
    const box = h('div', { class: 'nav' });
    const alertN = S.perms.data && S.M && S.inv && S.inv.rows.length ? (() => { try { const k = S.getR().kpi.byStatus; return (k.out || 0) + (k.crit || 0); } catch (e) { return 0; } })() : 0;
    const link = (r) => h('a', { class: S.route === r.id ? 'on' : '', href: '#' + r.id }, SD.icon(r.ic), r.label, r.badge && alertN ? h('span', { class: 'badge', title: 'Mã cha hết hàng / cần nhập gấp' }, alertN) : null);
    const list = SD.perms.menu(S.perms, SD.ROUTES);
    for (const r of list) {
      if (r.sep) { box.append(h('div', { class: 'sep' }, r.sep)); continue; }
      if (r.line) { box.append(h('div', { class: 'line' })); continue; }
      if (r.parent) continue; // mục con vẽ cùng mục cha
      const kids = list.filter((k) => k.parent === r.id);
      if (!kids.length) { box.append(link(r)); continue; }
      /* mục cha thu gọn được: mặc định chỉ mở phần đang xem */
      const open = S.navOpen[r.id] !== undefined ? S.navOpen[r.id] : S.route === r.id || kids.some((k) => k.id === S.route);
      const grp = h('div', { class: 'grp' + (open ? ' open' : '') });
      grp.append(h('div', { class: 'grp-head' }, link(Object.assign({}, r, { badge: kids.some((k) => k.badge) })),
        h('button', { class: 'chev', type: 'button', 'aria-label': 'Mở hoặc đóng mục con của ' + r.label, onclick: () => { S.navOpen[r.id] = grp.classList.toggle('open'); } }, '›')),
        h('div', { class: 'kids' }, kids.map(link)));
      box.append(grp);
    }
    return box;
  }

  function foot(S) {
    const signed = !!S.settings.cloudKey;
    const name = signed ? who(S) : null;
    const logout = () => { if (confirm('Đăng xuất khỏi thiết bị này? Dữ liệu lưu tạm trên máy sẽ bị xóa.')) SD.session.signOut(); };
    return h('div', { class: 'foot' },
      S.perms.data ? [
        h('div', null, 'Doanh thu đến ', h('b', null, S.M.asOfSales ? U.dateVN(S.M.asOfSales) : '–')),
        h('div', null, 'Tồn kho đến ', h('b', null, S.inv.asOf ? U.dateVN(S.inv.asOf) : '–')),
        h('div', { style: { marginTop: '6px', opacity: .8 } }, 'Nguồn: ' + (!S.perms.manageData ? 'đồng bộ từ Google Drive' : S.from.sales === 'local' ? 'dữ liệu import trên máy này' : 'dữ liệu đóng gói')),
      ] : null,
      signed ? h('div', { style: { marginTop: '8px', display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' } },
        name ? h('span', { class: 'pill' }, name) : null,
        S.perms.manageData ? null : h('button', { class: 'btn', onclick: async () => { await S.refresh(false, true); } }, U.ico('refresh'), ' Làm mới'),
        h('button', { class: 'btn', title: 'Xóa mã và dữ liệu lưu trên thiết bị này', onclick: logout }, 'Đăng xuất')) : null);
  }

  SD.sidebar = (S) => h('aside', { class: 'side' }, brand(), nav(S), foot(S));
  SD.sidebarPlain = () => h('aside', { class: 'side' }, brand()); // lúc chưa có dữ liệu để dựng menu
})();
