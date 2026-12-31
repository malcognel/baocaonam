/* Công tắc Chưa VAT / Gồm VAT chung cho mọi dashboard doanh thu (route có vat: true).
   "Số chính" là số đang chọn xem, "số còn lại" là số kia. Dữ liệu lưu không đổi.
   SUNDAY: k() nhân vào chỗ quy số file về chưa VAT (calc.js, sunday/day-model.js, total/sold-period.js).
   Doanh số Online: orders/model.js vatLines() đổi từng dòng đơn theo phần mềm bán hàng.
   moments: pick(chưa VAT, gồm VAT) lấy số thật của CukCuk; ratio() ước tính cho tiền món (CukCuk chỉ gửi chưa VAT).
   Mục tiêu đặt và lưu bằng chưa VAT: tính trong base(), hiện bằng lens(). Trang không có công tắc (scope false) luôn là chưa VAT. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const RATE = 1.08;
  const KEY = 'bcn_vat';
  const NAMES = ['chưa VAT', 'gồm VAT'];
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  let want = false, scoped = true, paused = 0;
  try { want = root.localStorage.getItem(KEY) === '1'; } catch (e) { /* không có localStorage: mặc định chưa VAT */ }
  const on = () => want && scoped && !paused;

  const T = (SD.vat = {
    RATE,
    on,
    set(v) {
      want = !!v;
      try { root.localStorage.setItem(KEY, want ? '1' : '0'); } catch (e) { /* chỉ giữ trong phiên này */ }
    },
    scope(v) { scoped = !!v; },
    k: () => (on() ? RATE : 1),
    word: () => NAMES[on() ? 1 : 0],
    alt: () => NAMES[on() ? 0 : 1],
    Word: () => cap(T.word()),
    Alt: () => cap(T.alt()),
    /* số còn lại của một số SUNDAY */
    other: (v) => (on() ? v / RATE : v * RATE),
    /* [số chính, số còn lại] từ số thật chưa VAT và gồm VAT */
    pick: (net, gross) => (on() ? [gross, net] : [net, gross]),
    /* tiền món: × 1,08 ở ngày CukCuk có tách VAT (2023–2025 hai số bằng nhau). Không lấy đúng tỷ lệ hóa đơn vì lệch lẻ từng ngày làm món bằng nhau thành tăng, giảm */
    ratio: (net, gross) => (on() && net && gross / net > 1.04 ? RATE : 1),
    base(fn) {
      paused++;
      try { return fn(); } finally { paused--; }
    },
    /* bộ định dạng tiền cho số luôn tính bằng chưa VAT (mục tiêu): chỉ đổi lúc hiện */
    lens(U) {
      const scaled = (f) => (v, ...rest) => f(typeof v === 'number' ? v * T.k() : v, ...rest);
      const vnd = scaled(U.vnd);
      const moneyTip = { callbacks: { label: (c) => ' ' + (c.dataset.label ? c.dataset.label + ': ' : '') + vnd(typeof c.parsed === 'number' ? c.parsed : c.chart.options.indexAxis === 'y' ? c.parsed.x : c.parsed.y) + ' đ' } };
      return Object.assign({}, U, { vnd, short: scaled(U.short), shortAxis: scaled(U.shortAxis), moneyTip });
    },
    /* một công tắc, gắn ở thanh tiêu đề (máy tính) và đầu trang (điện thoại) */
    toggle(onChange, cls) {
      const { h } = SD.u;
      return h('div', { class: 'vatsw ' + (cls || ''), role: 'group', 'aria-label': 'Số tiền chưa VAT hoặc gồm VAT' },
        [false, true].map((v) => SD.vc.chip(cap(NAMES[v ? 1 : 0]), { tag: 'button', on: want === v, onClick: () => { if (want === v) return; T.set(v); onChange(); } })));
    },
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
})(typeof window !== 'undefined' ? window : globalThis);
