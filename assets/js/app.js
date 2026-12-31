/* app.js — trạng thái, bộ lọc, điều hướng. */
(function () {
  'use strict';
  const { h, $ } = SD.u;
  const C = SD.calc;
  const U = SD.u;

  const S = (SD.state = {
    sales: null, inv: null, M: null, R: null, settings: SD.data.getSettings(), from: { sales: 'web', inv: 'web' },
    role: SD.data.getSettings().cloudRole, loading: false, gateMsg: null,
    perms: SD.perms.of(SD.data.getSettings().cloudRole, SD.data.getSettings().cloudPerms),
    flt: { preset: 'last', from: null, to: null, dayFrom: null, dayTo: null, cm: 7, groups: null, cmp: 'prev' },
    route: 'total', tab: {}, dayPick: {},
  });
  const ROUTES = SD.ROUTES;
  const hasData = () => !!(S.M && S.M.months.length);

  /* ---------- bộ lọc ---------- */
  function applyPreset() {
    const M = S.M, f = S.flt;
    if (!M || !M.months.length) return;
    /* khoảng ngày (SUNDAY › Theo kỳ): trang con vẫn lọc theo tháng nên from, to là các tháng chứa khoảng đó */
    if (f.preset === 'range') { f.from = f.dayFrom.slice(0, 7); f.to = f.dayTo.slice(0, 7); return; }
    const last = M.lastMonth;
    const lastFull = [...M.months].reverse().find((m) => !M.info[m].partial) || last;
    const P = {
      last: [last, last],
      lastfull: [lastFull, lastFull],
      l12: [C.addMonths(last, -11), last],
      all: [M.firstMonth, last],
    };
    if (P[f.preset]) { f.from = P[f.preset][0]; f.to = P[f.preset][1]; }
    const quick = SD.periods.monthsIn(f.preset, M.months);
    if (quick.length) { f.from = quick[0]; f.to = quick[quick.length - 1]; }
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

  function filterBar(route) {
    const M = S.M, f = S.flt, V = SD.vc;
    const months = M.months.map((m) => [m, U.monthVN(m)]);
    const full = route.filters === true; // trang xu hướng chỉ lọc kênh và nhóm
    const dirty = f.groups || f.cm !== 7 || (full && (f.preset !== 'last' || f.cmp !== 'prev'));
    const clear = () => { f.groups = null; f.cm = 7; if (full) { f.preset = 'last'; f.cmp = 'prev'; applyPreset(); } render(); };
    /* mục "Khoảng ngày" chỉ có ở SUNDAY › Theo kỳ; trang con đang giữ khoảng ngày thì hiện là "Khác" theo tháng */
    const byDay = route.id === 'overview', inRange = byDay && f.preset === 'range';
    const pick = (v) => {
      if (v === 'range') { const d = SD.sundayRange.start(S.sales, f.from, f.to); f.dayFrom = d.from; f.dayTo = d.to; }
      f.preset = v; applyPreset(); render();
    };
    const limits = { min: SD.sundayRange.firstDay(S.sales), max: SD.periods.today() };
    const dayBox = (key) => V.dateInput(f[key], (v) => { f[key] = v; if (f.dayFrom > f.dayTo) f[key === 'dayFrom' ? 'dayTo' : 'dayFrom'] = v; applyPreset(); render(); }, limits);
    return V.filterCard(
      full ? V.fields(
        V.field('Kỳ', V.periodSelect(['last', ...SD.periods.MONTHLY.filter((k) => SD.periods.monthsIn(k, M.months).length), 'lastfull', 'l12', 'all', ...(byDay ? ['range'] : []), 'custom'], f.preset === 'range' && !byDay ? 'custom' : f.preset, pick)),
        inRange ? V.field('Từ ngày', dayBox('dayFrom'), { tag: 'div' }) : V.field('Từ tháng', V.select(months, f.from, (v) => { f.from = v; f.preset = 'custom'; if (f.to < f.from) f.to = f.from; render(); })),
        inRange ? V.field('Đến ngày', dayBox('dayTo'), { tag: 'div' }) : V.field('Đến tháng', V.select(months, f.to, (v) => { f.to = v; f.preset = 'custom'; if (f.to < f.from) f.from = f.to; render(); })),
        V.field('So với', V.select(V.CMP, f.cmp, (v) => { f.cmp = v; render(); }))) : null,
      V.channelRow(f.cm, (cm) => { f.cm = cm; render(); }, { extra: [
        V.groupBtn(M.groups, f.groups, (s) => { f.groups = s; render(); }),
        dirty ? V.clearBtn(clear) : null] }));
  }

  S.theme = localStorage.getItem('bcn_theme') || 'light';
  function applyTheme() {
    document.documentElement.dataset.theme = S.theme;
    localStorage.setItem('bcn_theme', S.theme);
  }
  applyTheme();
  function toggleTheme() { S.theme = S.theme === 'dark' ? 'light' : 'dark'; applyTheme(); render(); }

  function render() {
    U.destroyCharts(); SD.total.rankStores(S); // cửa hàng SUNDAY xếp theo doanh thu kỳ đang lọc
    const root = $('#app');
    let route = ROUTES.find((r) => r.id === S.route) || ROUTES[0];
    if (!SD.perms.canSee(S.perms, route.id)) { S.route = SD.perms.home(S.perms); route = ROUTES.find((r) => r.id === S.route); }
    /* cần đăng nhập: chưa có mã mà cũng không có dữ liệu, hoặc mã hết hiệu lực */
    const locked = !!S.gateMsg || (!S.settings.cloudKey && (!hasData() || !!S.settings.cloudExpired));
    if (locked || (S.perms.data && !hasData())) {
      let body;
      if (S.loading) body = h('div', { class: 'card', style: { maxWidth: '460px', margin: '12vh auto 0', textAlign: 'center' } }, h('h3', null, 'Đang tải dữ liệu từ Google Drive…'), h('div', { class: 'hint' }, 'Lần đầu có thể mất 10–20 giây. Những lần sau mở nhanh hơn.'));
      else if (locked) body = SD.views.gate(S);
      else body = SD.views.data(S, true);
      if (S.loading || locked) {
        body.style.margin = '0';
        body.style.width = '100%';
        root.replaceChildren(h('div', { style: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' } }, body));
        return;
      }
      root.replaceChildren(h('div', { class: 'app' }, SD.sidebarPlain(), h('div', { class: 'main' }, h('div', { class: 'content' }, body))));
      return;
    }
    /* công tắc Chưa VAT / Gồm VAT: chỉ trang route.vat; đổi cơ sở thì dựng lại mô hình SUNDAY */
    SD.vat.scope(!!route.vat);
    if (S.M && S.M.k !== SD.vat.k()) { S.M = C.buildModel(S.sales, S.inv); S.R = null; }
    const vatSwitch = (cls) => (route.vat && S.perms.data ? SD.vat.toggle(() => { const y = window.scrollY; render(); window.scrollTo(0, y); }, cls) : null);
    const fresh = SD.freshness.badge(S, route.id), top = h('div', { class: 'topbar' },
      h('div', { class: 'row1' },
        h('div', null, h('h1', null, route.title || route.label), h('div', { class: 'sub' }, route.sub)), fresh.el,
        h('span', { class: 'sp' }),
        S.perms.data && (route.parent || route.id) !== 'daily' && hasData() && S.M.info[S.M.lastMonth].partial ? h('span', { class: 'pill', style: { background: 'var(--warn-bg)', color: 'var(--warn)' }, title: 'Tháng mới nhất chưa đủ ngày' }, U.ico('warn'), ` ${U.monthVN(S.M.lastMonth)} mới có ${S.M.info[S.M.lastMonth].days}/${S.M.info[S.M.lastMonth].dim} ngày`) : null,
        vatSwitch('dt'),
        S.perms.data && h('button', { class: 'btn srchbtn dt', title: 'Tìm nhanh sản phẩm (phím /)', onclick: () => SD.search.open(S) }, U.ico('search'), ' Tìm sản phẩm…', h('kbd', null, '/')),
        h('button', { class: 'btn orb dt', title: 'Đổi sáng / tối', onclick: toggleTheme }, U.ico(S.theme === 'dark' ? 'sun' : 'moon')),
        S.perms.data && h('button', { class: 'btn dt', onclick: () => window.print() }, U.ico('print'), ' In / PDF'))); // in ra PDF là xuất file, tài khoản nhân viên không có
    const { view, bar, tabs } = SD.dayTabs.of(S, route, top);
    let content;
    try { content = view(S); } catch (e) { console.error(e); content = h('div', { class: 'banner err' }, 'Lỗi hiển thị: ' + e.message); }
    // thanh trên cùng + menu trượt cho điện thoại (ẩn trên máy tính bằng CSS)
    const appEl = h('div', { class: 'app' });
    const mbar = h('div', { class: 'mbar' },
      h('button', { class: 'btn orb', 'aria-label': 'Mở menu', onclick: () => appEl.classList.toggle('nav-open') }, U.ico('menu')),
      h('div', { class: 'ttl' }, route.title || route.label),
      S.perms.data && h('button', { class: 'btn msrch', 'aria-label': 'Tìm sản phẩm', onclick: () => SD.search.open(S) }, U.ico('search'), ' ', h('span', null, 'Tìm sản phẩm')),
      h('button', { class: 'btn orb', title: 'Đổi sáng / tối', onclick: toggleTheme }, U.ico(S.theme === 'dark' ? 'sun' : 'moon')));
    const scrim = h('div', { class: 'scrim', onclick: () => appEl.classList.remove('nav-open') });
    appEl.append(mbar, scrim, SD.sidebar(S), SD.sideGrip(), h('div', { class: 'main', role: 'main' }, top, h('div', { class: 'content' }, vatSwitch('mb'), tabs, bar.filters ? filterBar(bar) : null, content)));
    root.replaceChildren(appEl); fresh.watch(appEl.querySelector('.content'));
    window.scrollTo(0, 0);
  }
  S.render = render;
  S.showTab = (id, mode, day) => SD.dayTabs.show(S, id, mode, day);
  S.navOpen = {};
  S.go = (id) => { location.hash = id; };

  /* link có sẵn mã xem: .../#k=MÃ — lưu mã rồi bỏ khỏi thanh địa chỉ */
  function keyFromHash() {
    const mk = /^#k=(.+)$/.exec(location.hash);
    if (!mk) return false;
    let k = mk[1]; try { k = decodeURIComponent(k); } catch (e) { /* giữ nguyên */ }
    const n = SD.data.getSettings();
    if (n.cloudOwner !== 'link' && (n.cloudOwner || n.cloudKey)) { history.replaceState(null, '', location.pathname + location.search + '#total'); SD.session.signIn(k.trim(), null, 'link'); return true; } // đổi người: xóa bản lưu rồi tải lại
    Object.assign(n, { cloudKey: k.trim(), cloudRole: null, cloudPerms: null, cloudUser: null, cloudOwner: 'link', cloudExpired: null });
    SD.data.setSettings(n); S.settings = n; S.role = null; S.perms = SD.perms.of(null); S.gateMsg = null;
    history.replaceState(null, '', location.pathname + location.search + '#total');
    return true;
  }

  window.addEventListener('hashchange', () => {
    if (keyFromHash()) { S.route = 'total'; refresh(true); return; }
    const old = SD.dayTabs.unalias(S);
    const id = location.hash.slice(1);
    if (ROUTES.some((r) => r.id === id) && (id !== S.route || old) && SD.perms.canSee(S.perms, id)) { S.route = id; S.navOpen = {}; S.dayPick = {}; SD.vc.filterOpen = false; document.querySelectorAll('.mask .modal > .mh > .x').forEach((b) => b.click()); render(); }
  });

  /* tải bản mới từ Drive. Đang trống dữ liệu thì hiện màn hình chờ. */
  let busy = false;
  async function refresh(first, manual) {
    if (busy || !SD.cloud || !SD.cloud.cfg()) return;
    busy = true;
    const empty = S.perms.data && !hasData(); // tài khoản nhân viên không có số liệu để chờ
    if (empty) { S.loading = true; render(); }
    try {
      await SD.cloud.autoPull(S);
      S.gateMsg = null;
      if (manual) U.toast('Đã kiểm tra: đang là bản mới nhất.');
    } catch (e) {
      console.warn('cloud', e);
      if (/Sai mã/.test(e.message)) {
        await SD.session.expire(); S.settings = SD.data.getSettings(); S.role = null;
        S.gateMsg = 'Phiên đăng nhập không còn hiệu lực. Hãy đăng nhập lại.';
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
    /* tải lại thì ở nguyên trang đang xem (theo #… trên thanh địa chỉ); mở web không kèm #… thì vào trang đầu */
    SD.dayTabs.unalias(S);
    const asked = location.hash.slice(1);
    const stay = ROUTES.some((r) => r.id === asked) && SD.perms.canSee(S.perms, asked);
    S.route = stay ? asked : SD.perms.home(S.perms);
    if (location.hash && !stay) history.replaceState(null, '', location.pathname + location.search + '#' + S.route);
    render();
    // luôn lấy bản mới nhất từ Drive nếu đã có mã; sau đó tự kiểm tra định kỳ và khi quay lại tab
    await refresh(true);
    SD.live.start(S); SD.momAuto.start(S);
    setInterval(() => refresh(false), 5 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { refresh(false); SD.checkVersion(); } });
    setInterval(SD.checkVersion, 5 * 60 * 1000);
    SD.checkVersion();
  }
  window.addEventListener('DOMContentLoaded', boot);
  SD.views = SD.views || {};
})();
