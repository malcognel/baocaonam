/* Chọn nhiều trong một hàng chip nguồn hoặc kênh (dùng chung mọi trang, có test).
   Đang "tất cả" thì bấm một mục là xem riêng mục đó; bấm thêm mục khác để cộng gộp, bấm lại để bỏ; bỏ hết hoặc chọn đủ thì về tất cả. */
(function () {
  'use strict';
  const SD = window.SD;

  /* sel: Set đang chọn (đủ mọi mục = tất cả); trả Set mới */
  SD.pickMany = (sel, key, all) => {
    const s = new Set(all.every((k) => sel.has(k)) ? [] : sel);
    if (!s.delete(key)) s.add(key);
    return new Set(s.size && !all.every((k) => s.has(k)) ? s : all);
  };
  /* kênh lọc theo tên: mảng rỗng = tất cả */
  SD.pickList = (list, key, all) => {
    const s = SD.pickMany(new Set(list), key, all);
    return s.size === all.length ? [] : [...s];
  };
  /* kênh SUNDAY dạng mặt nạ bit (1, 2, 4; 7 = tất cả) */
  SD.toggleCm = (cm, bit) => [...SD.pickMany(new Set([1, 2, 4].filter((b) => cm & b)), bit, [1, 2, 4])].reduce((a, b) => a | b, 0);
})();
