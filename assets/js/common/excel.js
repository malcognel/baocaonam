/* Thư viện đọc Excel (gần 900 KB): chỉ nạp khi có người chọn file. SD.excel() trả XLSX */
(function () {
  'use strict';
  const SD = window.SD;
  let loading = null;
  SD.excel = () => {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    loading = loading || new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'vendor/xlsx.full.min.js';
      s.onload = () => ok(window.XLSX);
      s.onerror = () => { loading = null; s.remove(); no(new Error('Không tải được thư viện đọc Excel, kiểm tra mạng rồi thử lại')); };
      document.head.append(s);
    });
    return loading;
  };
})();
