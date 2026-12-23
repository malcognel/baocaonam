/* Tự lấy bản mới của web: so version.json (luôn tải mới) với số phiên bản trong index.html đang chạy. */
(function () {
  'use strict';
  const SD = window.SD;

  SD.checkVersion = async () => {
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
  };
})();
