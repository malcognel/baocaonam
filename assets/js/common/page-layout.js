/* Khung trang chung: thứ tự khối của trang báo cáo được giữ ở một chỗ này (COMPONENTS.md, Chuẩn xếp trang).
   const lay = SD.vc.page(root); lay.filter(x); lay.alert(x); lay.kpi(x); lay.chart(x); lay.table(x); lay.note(x);
   Gọi theo thứ tự nào cũng được: khối luôn nằm đúng chỗ; cùng loại thì giữ thứ tự gọi. Bỏ qua '', null, false. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const SLOTS = ['filter', 'alert', 'kpi', 'chart', 'table', 'note'];

  function page(el) {
    el.classList.add('page');
    const add = (rank) => (...nodes) => {
      for (const node of nodes.flat()) {
        if (!node) continue;
        node.dataset.slot = rank;
        el.insertBefore(node, [...el.children].find((c) => Number(c.dataset.slot) > rank) || null);
      }
    };
    return Object.fromEntries(SLOTS.map((name, i) => [name, add(i)]));
  }

  (SD.vc || (SD.vc = {})).page = page;
  if (typeof module !== 'undefined' && module.exports) module.exports = { page, SLOTS };
})(typeof window !== 'undefined' ? window : globalThis);
