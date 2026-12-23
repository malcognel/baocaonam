/* app.js — trạng thái, bộ lọc, điều hướng. */
(function () {
  'use strict';
  const { h, $ } = SD.u;
  const C = SD.calc;
  const U = SD.u;

  const S = (SD.state = {
    sales: null, inv: null, M: null, R: null, settings: SD.data.getSettings(), from: { sales: 'web', inv: 'web' },
    role: SD.data.getSettings().cloudRole, loading: false, gateMsg: null,
    flt: { preset: 'last', from: null, to: null, cm: 7, groups: null, cmp: 'prev' },
    route: 'total',
  });

  const ICON = {
    overview: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
    trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
    group: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    box: 'M21 8l-9-5-9 5v8l9 5 9-5V8zM3.3 7.7L12 12.5l8.7-4.8M12 22V12.5',
    channel: 'M4 6h16M4 12h10M4 18h6',
    move: 'M7 17l5-5-5-5M13 17l5-5-5-5',
    stock: 'M3 7l9-4 9 4v10l-9 4-9-4V7zM12 11v10M3 7l9 4 9-4',
    data: 'M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3',
  };
  const icon = (k) => h('span', { html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[k]}"/></svg>` });

  const ROUTES = [
    { id: 'total', label: 'TỔNG QUAN CHUNG', ic: 'overview', filters: false, sub: 'SUNDAY (Online, 184 Trần Phú, Ký gửi) + moments theo tháng, quý, năm' },
    { line: true },
    { id: 'daily', label: 'Doanh số Online', ic: 'channel', filters: false, sub: 'Đơn hàng Shopee, Facebook, Zalo, website nhập mỗi ngày' },
    { id: 'd-products', parent: 'daily', label: 'Sản phẩm', title: 'Doanh số Online · Sản phẩm', ic: 'box', filters: false, sub: 'Gộp đơn sàn và đơn chat theo mã SKU' },
    { id: 'd-orders', parent: 'daily', label: 'Chi tiết đơn hàng', title: 'Doanh số Online · Chi tiết đơn hàng', ic: 'data', filters: false, sub: 'Từng dòng sản phẩm của từng đơn' },
    { id: 'd-import', parent: 'daily', label: 'Nhập đơn hàng', title: 'Doanh số Online · Nhập đơn hàng', ic: 'data', filters: false, sub: 'File Excel cả tháng từ KiotViet và mshopkeeper' },
    { line: true },
    { id: 'moments', label: 'moments', ic: 'overview', filters: false, sub: 'Chuỗi moments (dữ liệu CukCuk): doanh thu theo ngày, mặt hàng bán chạy' },
    { id: 'm-trends', parent: 'moments', label: 'Xu hướng & mùa vụ', title: 'moments · Xu hướng & mùa vụ', ic: 'trend', filters: false, sub: 'So sánh theo tháng, theo năm, lũy kế' },
    { id: 'm-groups', parent: 'moments', label: 'Nhóm hàng', title: 'moments · Nhóm hàng', ic: 'group', filters: false, sub: 'Cơ cấu và thay đổi theo nhóm món' },
    { id: 'm-items', parent: 'moments', label: 'Mã hàng', title: 'moments · Mã hàng', ic: 'box', filters: false, sub: 'Chi tiết từng món, phân hạng ABC' },
    { id: 'm-movers', parent: 'moments', label: 'Biến động', title: 'moments · Biến động', ic: 'move', filters: false, sub: 'Món tăng, giảm, mới bán, ngừng bán' },
    { line: true },
    { id: 'overview', label: 'SUNDAY in HOI AN', ic: 'overview', filters: true, sub: 'Bức tranh doanh thu cho điều hành' },
    { id: 'trends', parent: 'overview', label: 'Xu hướng & mùa vụ', ic: 'trend', filters: 'noRange', sub: 'So sánh theo tháng, theo năm, lũy kế' },
    { id: 'groups', parent: 'overview', label: 'Nhóm hàng', ic: 'group', filters: true, sub: 'Cơ cấu và tăng trưởng theo nhóm hàng' },
    { id: 'products', parent: 'overview', label: 'Mã cha & mã hàng', ic: 'box', filters: true, sub: 'Chi tiết từng mã cha, biến thể, phân hạng ABC' },
    { id: 'channels', parent: 'overview', label: 'Kênh bán', ic: 'channel', filters: true, sub: 'Offline Hội An · Ký gửi · Online' },
    { id: 'movers', parent: 'overview', label: 'Biến động', ic: 'move', filters: true, sub: 'Mã tăng, giảm mạnh, hàng mới, hàng ngừng bán' },
    { id: 'stockrep', parent: 'overview', label: 'Báo cáo tồn kho', ic: 'stock', filters: false, sub: 'Dashboard tồn kho tổng quan' },
    { id: 'inventory', parent: 'overview', label: 'Tồn kho & nhập hàng', ic: 'stock', filters: false, sub: 'Cảnh báo nhập hàng theo mã cha', badge: true },
    { sep: 'Hệ thống' },
    { id: 'data', label: 'Dữ liệu & Import', ic: 'data', filters: false, sub: 'Cập nhật file mới, đồng bộ Drive' },
  ];

  /* ---------- bộ lọc ---------- */
  function applyPreset() {
    const M = S.M, f = S.flt;
    if (!M || !M.months.length) return;
    const last = M.lastMonth;
    const y = last.slice(0, 4);
    const lastFull = [...M.months].reverse().find((m) => !M.info[m].partial) || last;
    const P = {
      last: [last, last],
      lastfull: [lastFull, lastFull],
      qtd: [y + '-' + String(Math.floor((+last.slice(5) - 1) / 3) * 3 + 1).padStart(2, '0'), last],
      ytd: [y + '-01', last],
      l12: [C.addMonths(last, -11), last],
      lyear: [(+y - 1) + '-01', (+y - 1) + '-12'],
      all: [M.firstMonth, last],
    };
    if (P[f.preset]) { f.from = P[f.preset][0]; f.to = P[f.preset][1]; }
    if (f.from < M.firstMonth) f.from = M.firstMonth;
  }
  S.cur = () => ({ from: S.flt.from, to: S.flt.to, cm: S.flt.cm, groups: S.flt.groups });
  S.cmpFlt = () => {
    const cp = C.comparePeriod(S.flt.from, S.flt.to, S.flt.cmp);
    return cp ? Object.assign(S.cur(), { from: cp.from, to: cp.to }) : null;
  };
  S.cmpLabel = () => (S.flt.cmp === 'yoy' ? 'cùng kỳ năm trước' : S.flt.cmp === 'prev' ? 'kỳ trước' : '');

  function rebuild() {
    S.M = C.buildModel(S.sales, S.inv);
    S.R = null;
    // cache theo kênh (7 = tất cả); đặt S.R = null để tính lại
    S.getR = (cm) => { cm = cm || 7; S.R = S.R || {}; return S.R[cm] || (S.R[cm] = C.restock(S.M, S.settings, cm)); };
    S.settings = SD.data.getSettings();
    if (S.flt.groups) {
      const ok = new Set(S.M.groups);
      S.flt.groups = new Set([...S.flt.groups].filter((g) => ok.has(g)));
      if (!S.flt.groups.size || S.flt.groups.size === S.M.groups.length) S.flt.groups = null;
    }
    if (S.flt.preset !== 'custom') applyPreset();
  }
  S.rebuild = rebuild;

  /* bấm một lần là xem riêng kênh đó; 7 = tất cả */
  function chips() {
    const chip = (cm, name, color) => h('span', { class: 'chip ' + (S.flt.cm === cm ? 'on' : ''), onclick: () => { S.flt.cm = cm; render(); } },
      color ? h('i', { style: { background: color } }) : null, name);
    return [chip(7, 'Tất cả'), ...SD.parse.CHANNELS.map((ch, i) => chip(1 << i, ch.name, ['var(--off)', 'var(--kg)', 'var(--onl)'][i]))];
  }

  function filterBar(route) {
    const M = S.M, f = S.flt;
    const monthOpts = (sel) => M.months.map((m) => h('option', { value: m, selected: m === sel }, U.monthVN(m)));
    const bar = h('div', { class: 'filters' });
    if (route.filters === true) {
      bar.append(
        h('span', { class: 'lbl' }, 'Kỳ'),
        h('select', { class: 'sel', onchange: (e) => { f.preset = e.target.value; applyPreset(); render(); } },
          [['last', 'Tháng mới nhất'], ['lastfull', 'Tháng đủ gần nhất'], ['qtd', 'Quý này'], ['ytd', 'Từ đầu năm'], ['l12', '12 tháng gần nhất'], ['lyear', 'Năm trước'], ['all', 'Toàn bộ'], ['custom', 'Tùy chọn…']]
            .map(([v, l]) => h('option', { value: v, selected: f.preset === v }, l))),
        h('select', { class: 'sel', onchange: (e) => { f.from = e.target.value; f.preset = 'custom'; if (f.to < f.from) f.to = f.from; render(); } }, monthOpts(f.from)),
        h('span', { class: 'mute' }, '→'),
        h('select', { class: 'sel', onchange: (e) => { f.to = e.target.value; f.preset = 'custom'; if (f.to < f.from) f.from = f.to; render(); } }, monthOpts(f.to)),
        h('span', { class: 'lbl', style: { marginLeft: '8px' } }, 'So với'),
        h('select', { class: 'sel', onchange: (e) => { f.cmp = e.target.value; render(); } },
          [['prev', 'Kỳ trước'], ['yoy', 'Cùng kỳ năm trước'], ['none', 'Không so sánh']].map(([v, l]) => h('option', { value: v, selected: f.cmp === v }, l))));
    }
    if (route.filters) {
      bar.append(h('span', { class: 'lbl', style: { marginLeft: '8px' } }, 'Kênh'), ...chips());
      const gbtn = h('button', { class: 'btn', onclick: (e) => {
        U.multiPicker(gbtn, M.groups, f.groups || M.groups, (s) => { f.groups = s.size === M.groups.length || s.size === 0 ? null : s; render(); });
      } }, 'Nhóm hàng: ' + (f.groups ? f.groups.size + ' chọn' : 'tất cả'));
      bar.append(gbtn);
      if (f.groups || f.cm !== 7) bar.append(h('button', { class: 'btn', onclick: () => { f.groups = null; f.cm = 7; render(); } }, U.ico('close'), ' Bỏ lọc'));
    }
    return bar;
  }

  /* ---------- khung trang ---------- */
  function sidebar() {
    const nav = h('div', { class: 'nav' });
    const alertN = S.M && S.inv && S.inv.rows.length ? (() => { try { const k = S.getR().kpi.byStatus; return (k.out || 0) + (k.crit || 0); } catch (e) { return 0; } })() : 0;
    const viewOnly = S.role === 'view';
    const link = (r) => h('a', { class: S.route === r.id ? 'on' : '', href: '#' + r.id }, icon(r.ic), r.label, r.badge && alertN ? h('span', { class: 'badge', title: 'Mã cha hết hàng / cần nhập gấp' }, alertN) : null);
    for (const r of ROUTES) {
      if (viewOnly && (r.id === 'data' || r.sep === 'Hệ thống')) continue;
      if (r.sep) { nav.append(h('div', { class: 'sep' }, r.sep)); continue; }
      if (r.line) { nav.append(h('div', { class: 'line' })); continue; }
      if (r.parent) continue; // mục con vẽ cùng mục cha
      const kids = ROUTES.filter((k) => k.parent === r.id);
      if (!kids.length) { nav.append(link(r)); continue; }
      /* mục cha thu gọn được: mặc định chỉ mở phần đang xem */
      const open = S.navOpen[r.id] !== undefined ? S.navOpen[r.id] : S.route === r.id || kids.some((k) => k.id === S.route);
      const box = h('div', { class: 'grp' + (open ? ' open' : '') });
      box.append(h('div', { class: 'grp-head' }, link(Object.assign({}, r, { badge: kids.some((k) => k.badge) })),
        h('button', { class: 'chev', type: 'button', 'aria-label': 'Mở hoặc đóng mục con của ' + r.label, onclick: () => { S.navOpen[r.id] = box.classList.toggle('open'); } }, '›')),
        h('div', { class: 'kids' }, kids.map(link)));
      nav.append(box);
    }
    const M = S.M;
    return h('aside', { class: 'side' },
      h('div', { class: 'brand' }, h('div', { class: 'logo' }, 'S'), h('div', null, h('b', null, 'SUNDAY'), h('small', null, 'Báo cáo điều hành'))),
      nav,
      h('div', { class: 'foot' },
        h('div', null, 'Doanh thu đến ', h('b', null, M.asOfSales ? U.dateVN(M.asOfSales) : '–')),
        h('div', null, 'Tồn kho đến ', h('b', null, S.inv.asOf ? U.dateVN(S.inv.asOf) : '–')),
        h('div', { style: { marginTop: '6px', opacity: .8 } }, 'Nguồn: ' + (viewOnly ? 'đồng bộ từ Google Drive' : S.from.sales === 'local' ? 'dữ liệu import trên máy này' : 'dữ liệu đóng gói')),
        viewOnly ? h('div', { style: { marginTop: '8px', display: 'flex', gap: '6px', flexWrap: 'wrap' } },
          h('span', { class: 'pill' }, 'Chỉ xem'),
          h('button', { class: 'btn', onclick: async () => { await S.refresh(false, true); } }, U.ico('refresh'), ' Làm mới'),
          h('button', { class: 'btn', title: 'Xóa mã và dữ liệu lưu trên thiết bị này', onclick: async () => { if (!confirm('Đăng xuất khỏi thiết bị này?')) return; await SD.data.resetLocal(); await SD.data.saveOrders({ orders: {}, files: [], updatedAt: null }); localStorage.removeItem('bcn_settings'); location.hash = ''; location.reload(); } }, 'Đăng xuất')) : null));
  }

  S.theme = localStorage.getItem('bcn_theme') || 'light';
  function applyTheme() {
    document.documentElement.dataset.theme = S.theme;
    localStorage.setItem('bcn_theme', S.theme);
  }
  applyTheme();

  function toggleTheme() { S.theme = S.theme === 'dark' ? 'light' : 'dark'; applyTheme(); render(); }

  /* tự lấy bản mới của trang: so version.json (luôn tải mới) với số phiên bản trong index.html đang chạy */
  async function checkVersion() {
    try {
      if (location.protocol === 'file:') return;
      const cur = (document.querySelector('meta[name=app-version]') || {}).content;
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const v = (await r.json()).v;
      if (!v || v === cur) return;
      if (sessionStorage.getItem('bcn_ver_try') === v) return; // đã thử tải lại cho bản này, tránh lặp
      sessionStorage.setItem('bcn_ver_try', v);
      const a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
      location.reload();
    } catch (e) { /* offline: bỏ qua */ }
  }

  function render() {
    U.destroyCharts();
    const root = $('#app');
    let route = ROUTES.find((r) => r.id === S.route) || ROUTES[0];
    if (S.role === 'view' && route.id === 'data') { route = ROUTES[0]; S.route = route.id; }
    if (!S.M || !S.M.months.length) {
      let body;
      if (S.loading) body = h('div', { class: 'card', style: { maxWidth: '460px', margin: '12vh auto 0', textAlign: 'center' } }, h('h3', null, 'Đang tải dữ liệu từ Google Drive…'), h('div', { class: 'hint' }, 'Lần đầu có thể mất 10–20 giây. Những lần sau mở nhanh hơn.'));
      else if (!S.settings.cloudKey || S.gateMsg) body = SD.views.gate(S);
      else body = SD.views.data(S, true);
      if (S.loading || !S.settings.cloudKey || S.gateMsg) {
        body.style.margin = '0';
        body.style.width = '100%';
        root.replaceChildren(h('div', { style: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' } }, body));
        return;
      }
      root.replaceChildren(h('div', { class: 'app' }, sidebar2(), h('div', { class: 'main' }, h('div', { class: 'content' }, body))));
      return;
    }
    const top = h('div', { class: 'topbar' },
      h('div', { class: 'row1' },
        h('div', null, h('h1', null, route.title || route.label), h('div', { class: 'sub' }, route.sub)),
        h('span', { class: 'sp' }),
        (route.parent || route.id) !== 'daily' && S.M.info[S.M.lastMonth].partial ? h('span', { class: 'pill', style: { background: 'var(--warn-bg)', color: 'var(--warn)' }, title: 'Tháng mới nhất chưa đủ ngày' }, U.ico('warn'), ` ${U.monthVN(S.M.lastMonth)} mới có ${S.M.info[S.M.lastMonth].days}/${S.M.info[S.M.lastMonth].dim} ngày`) : null,
        route.filters ? h('button', { class: 'btn ftoggle', onclick: (e) => e.currentTarget.closest('.topbar').classList.toggle('fopen') }, U.ico('sliders'), ' Bộ lọc') : null,
        h('button', { class: 'btn srchbtn dt', title: 'Tìm nhanh sản phẩm (phím /)', onclick: () => SD.search.open(S) }, U.ico('search'), ' Tìm sản phẩm…', h('kbd', null, '/')),
        h('button', { class: 'btn orb dt', title: 'Đổi sáng / tối', onclick: toggleTheme }, U.ico(S.theme === 'dark' ? 'sun' : 'moon')),
        h('button', { class: 'btn dt', onclick: () => window.print() }, U.ico('print'), ' In / PDF')),
      route.filters ? filterBar(route) : null);
    const view = SD.views[route.id];
    let content;
    try { content = view(S); } catch (e) { console.error(e); content = h('div', { class: 'banner err' }, 'Lỗi hiển thị: ' + e.message); }
    // thanh trên cùng + menu trượt cho điện thoại (ẩn trên máy tính bằng CSS)
    const appEl = h('div', { class: 'app' });
    const mbar = h('div', { class: 'mbar' },
      h('button', { class: 'btn orb', 'aria-label': 'Mở menu', onclick: () => appEl.classList.toggle('nav-open') }, U.ico('menu')),
      h('div', { class: 'ttl' }, route.title || route.label),
      h('button', { class: 'btn msrch', 'aria-label': 'Tìm sản phẩm', onclick: () => SD.search.open(S) }, U.ico('search'), ' ', h('span', null, 'Tìm sản phẩm')),
      h('button', { class: 'btn orb', title: 'Đổi sáng / tối', onclick: toggleTheme }, U.ico(S.theme === 'dark' ? 'sun' : 'moon')));
    const scrim = h('div', { class: 'scrim', onclick: () => appEl.classList.remove('nav-open') });
    appEl.append(mbar, scrim, sidebar(), h('div', { class: 'main' }, top, h('div', { class: 'content' }, content)));
    root.replaceChildren(appEl);
    window.scrollTo(0, 0);
  }
  const sidebar2 = () => h('aside', { class: 'side' }, h('div', { class: 'brand' }, h('div', { class: 'logo' }, 'S'), h('div', null, h('b', null, 'SUNDAY'), h('small', null, 'Báo cáo điều hành'))));
  S.render = render;
  S.navOpen = {};
  S.go = (id) => { location.hash = id; };

  /* link có sẵn mã xem: .../#k=MÃ — lưu mã rồi bỏ khỏi thanh địa chỉ */
  function keyFromHash() {
    const mk = /^#k=(.+)$/.exec(location.hash);
    if (!mk) return false;
    let k = mk[1]; try { k = decodeURIComponent(k); } catch (e) { /* giữ nguyên */ }
    const n = Object.assign(SD.data.getSettings(), { cloudKey: k.trim(), cloudRole: null });
    SD.data.setSettings(n); S.settings = n; S.role = null; S.gateMsg = null;
    history.replaceState(null, '', location.pathname + location.search + '#total');
    return true;
  }

  window.addEventListener('hashchange', () => {
    if (keyFromHash()) { S.route = 'total'; refresh(true); return; }
    const id = location.hash.slice(1);
    if (ROUTES.some((r) => r.id === id) && id !== S.route && !(S.role === 'view' && id === 'data')) { S.route = id; S.navOpen = {}; render(); }
  });

  /* tải bản mới từ Drive. Đang trống dữ liệu thì hiện màn hình chờ. */
  let busy = false;
  async function refresh(first, manual) {
    if (busy || !SD.cloud || !SD.cloud.cfg()) return;
    busy = true;
    const empty = !S.M || !S.M.months.length;
    if (empty) { S.loading = true; render(); }
    try {
      await SD.cloud.autoPull(S);
      S.gateMsg = null;
      if (manual) U.toast('Đã kiểm tra: đang là bản mới nhất.');
    } catch (e) {
      console.warn('cloud', e);
      if (/Sai mã/.test(e.message)) {
        const n = Object.assign(SD.data.getSettings(), { cloudKey: '', cloudRole: null });
        SD.data.setSettings(n); S.settings = n; S.role = null;
        S.gateMsg = 'Phiên đăng nhập không còn hiệu lực. Hãy nhập lại mã 6 số trong Google Authenticator.';
      } else if (empty) S.gateMsg = 'Không tải được dữ liệu: ' + e.message + '. Kiểm tra mạng rồi thử lại.';
      else if (manual) U.toast('Không làm mới được: ' + e.message, 5000);
    } finally {
      busy = false; S.loading = false;
      if (empty || S.gateMsg) render();
    }
  }
  S.refresh = refresh;

  /* ---------- khởi động ---------- */
  async function boot() {
    const d = await SD.data.load();
    S.sales = d.sales; S.inv = d.inv; S.from = d.from;
    S.sales.log = S.sales.log || [];
    keyFromHash();
    rebuild();
    /* mở web hoặc tải lại đều vào Tổng quan chung, bỏ mục còn sót trên thanh địa chỉ */
    if (location.hash && location.hash !== '#total') history.replaceState(null, '', location.pathname + location.search + '#total');
    render();
    // luôn lấy bản mới nhất từ Drive nếu đã có mã; sau đó tự kiểm tra định kỳ và khi quay lại tab
    await refresh(true);
    setInterval(() => refresh(false), 5 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { refresh(false); checkVersion(); } });
    setInterval(checkVersion, 5 * 60 * 1000);
    checkVersion();
  }
  window.addEventListener('DOMContentLoaded', boot);
  SD.views = SD.views || {};
})();
