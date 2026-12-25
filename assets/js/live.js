/* Cập nhật gần như ngay: vài giây một lần hỏi Drive "tệp nào vừa đổi" (action "rev", trả lời rất nhẹ).
   Chỉ hỏi khi tab đang mở trước mắt. Trang cần dữ liệu nào thì đăng ký bằng SD.live.watch. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const EVERY = 4000;
  const WAIT_AFTER_ERROR = 60000;
  const pages = new Map(); // tệp → { el, onChange, pending() }
  let busy = false;
  let restUntil = 0;
  const last = {}; // sales, inv: mốc ở lần hỏi trước

  /* đang gõ trong trang hoặc đang mở popup thì chờ, vẽ lại lúc đó sẽ mất chỗ đang làm */
  const typing = (el) => !!document.querySelector('.mask,.dpick,.colpop') || (el.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT|OPTION)$/.test(document.activeElement.tagName) && document.activeElement.type !== 'checkbox');

  async function tick(S) {
    const s = SD.cloud.cfg();
    if (!s || busy || document.visibilityState !== 'visible' || Date.now() < restUntil) return;
    busy = true;
    try {
      const { rev } = await SD.data.cloudCall(s.cloudUrl, s.cloudKey, 'rev');
      const moved = ['sales', 'inv'].some((k) => k in last && last[k] !== rev[k]);
      Object.assign(last, { sales: rev.sales, inv: rev.inv });
      if (moved) S.refresh(false);
      for (const [what, page] of pages) {
        if (!page.el.isConnected) { pages.delete(what); continue; }
        if (!typing(page.el) && ((rev[what] || null) !== (SD.cloudStore.seen[what] || null) || (page.pending && page.pending()))) await page.onChange();
      }
    } catch (e) {
      restUntil = Date.now() + WAIT_AFTER_ERROR; // mất mạng hoặc Apps Script chưa cập nhật: hỏi thưa lại
    } finally { busy = false; }
  }

  SD.live = {
    /* el: khung của trang (rời trang thì thôi theo dõi); pending(): còn thay đổi chưa gửi được */
    watch(what, el, onChange, pending) { pages.set(what, { el, onChange, pending }); },
    start(S) { setInterval(() => tick(S), EVERY); document.addEventListener('visibilitychange', () => tick(S)); },
  };
})(typeof window !== 'undefined' ? window : globalThis);
