/* Đang xem trang có số moments thì 5 phút đọc lại file trên Drive một lần; có số mới mới vẽ lại, giữ nguyên chỗ cuộn.
   Số từ CukCuk về Drive do trigger của Apps Script lo, ở đây chỉ đọc. SD.momAuto.tick có test. */
(function () {
  'use strict';
  const SD = window.SD;
  const EVERY = 5 * 60 * 1000;

  /* trang "Dữ liệu & Import" đang giữ file chờ nhập: vẽ lại sẽ mất */
  const uses = (id) => id !== 'data' && SD.freshness.sources(id).includes('moments');
  /* đang mở popup, bảng chọn hoặc đang gõ thì để lần sau */
  const busy = () => {
    const a = document.activeElement;
    return !!document.querySelector('.mask,.dpick,.colpop,.pop,.app.nav-open') || (!!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox');
  };

  let owed = false; // có số mới mà đang bận: vẽ ở lượt rảnh đầu tiên
  function paint(S) {
    if (!owed || busy()) return;
    owed = false;
    const y = window.scrollY;
    S.render();
    window.scrollTo(0, y);
  }

  async function tick(S, now = Date.now()) {
    const was = S.mom;
    if (!was || document.visibilityState !== 'visible') return;
    if (!uses(S.route)) { owed = false; return; } // sang trang khác rồi quay lại là vẽ mới
    if (owed) { paint(S); return; }
    if (now - (was.readAt || 0) < EVERY || busy()) return;
    was.readAt = now; // lỗi mạng cũng chờ đủ 5 phút mới thử lại
    try { await SD.loadMoments(S); } catch (e) { console.warn('moments', e); return; }
    if (S.mom.updatedAt === was.updatedAt || !uses(S.route)) return;
    owed = true;
    paint(S);
  }

  SD.momAuto = {
    tick,
    start(S) { setInterval(() => tick(S), 30000); document.addEventListener('visibilitychange', () => tick(S)); },
  };
})();
