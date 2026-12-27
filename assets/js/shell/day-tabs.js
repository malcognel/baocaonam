/* Điều hướng tab Theo kỳ / Theo ngày của dashboard (route có dayView). app.js gọi SD.dayTabs.
   S.tab[id]: tab đang mở. S.dayPick[id]: ngày người dùng tự chọn; đổi trang hay đổi tab là về hôm nay */
(function () {
  'use strict';
  const SD = window.SD;

  SD.dayTabs = {
    /* view, route cho thanh lọc và hàng tab của một route. top: thanh tiêu đề đã dựng */
    of(S, route, top) {
      const mode = route.dayView ? S.tab[route.id] || 'period' : null;
      const day = mode === 'day';
      if (day) top.querySelector('.sub').textContent = route.daySub;
      return {
        view: SD.views[day ? route.dayView : route.id],
        /* tab Theo ngày chọn ngày riêng nên thanh lọc SUNDAY bỏ ô Kỳ */
        bar: day && route.filters === true ? Object.assign({}, route, { filters: 'noRange' }) : route,
        tabs: mode ? SD.vc.viewTabs(mode, (k) => S.showTab(route.id, k)) : null,
      };
    },
    show(S, id, mode, date) {
      S.tab[id] = mode;
      S.dayPick = date ? { [id]: date } : {};
      SD.vc.filterOpen = false;
      if (S.route === id) S.render(); else location.hash = id;
    },
    /* #total-days, #s-days (link cũ) → dashboard, tab Theo ngày */
    unalias(S) {
      const to = SD.DAY_ALIAS[location.hash.slice(1)];
      if (!to) return false;
      S.tab[to] = 'day';
      history.replaceState(null, '', location.pathname + location.search + '#' + to);
      return true;
    },
  };
})();
