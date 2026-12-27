/* Gọi ngày cho dễ hình dung (dùng chung): Hôm qua, Hôm nay, Ngày mai, còn lại là thứ trong tuần.
   Mọi chỗ hiện ngày đi qua U.dateVN, U.dateS, U.dtVN (util.js) nên tự có chữ này. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const WEEK = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  const SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const NEAR = { '-1': 'Hôm qua', 0: 'Hôm nay', 1: 'Ngày mai' };

  /* iso: 'YYYY-MM-DD…'. short: T5, CN thay cho Thứ 5, Chủ nhật (nhãn biểu đồ, khoảng ngày) */
  function dayWord(iso, short, now = new Date()) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    if (!m) return '';
    const at = Date.UTC(+m[1], m[2] - 1, +m[3]);
    const diff = Math.round((at - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    return NEAR[diff] || (short ? SHORT : WEEK)[new Date(at).getUTCDay()];
  }

  SD.dayWord = dayWord;
  if (typeof module !== 'undefined' && module.exports) module.exports = dayWord;
})(typeof window !== 'undefined' ? window : globalThis);
