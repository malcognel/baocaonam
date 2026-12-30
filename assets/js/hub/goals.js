/* Mục tiêu tháng (targets.json trên Drive): đọc, lưu kèm Hoàn tác, nút mở popup. Dùng chung cho các trang có chấm đèn.
   Máy chủ chỉ cho tài khoản có quyền trang d-hub đọc, nên tài khoản khác không đọc và không báo lỗi. */
(function () {
  'use strict';
  const SD = window.SD;
  const H = SD.hub;
  let doc = null;
  let problem = null;
  let undo = null; // { message, changes, sent }

  const store = () => SD.cloudStore.store('targets');
  const mayRead = () => SD.perms.canSee(SD.state.perms, 'd-hub');

  /* note: ghi chú của dòng nhật ký (ví dụ Hoàn tác). Trả false khi lưu lỗi để popup mở lại, giữ số đã gõ */
  async function commit(changes, message, redraw, note, base) {
    const user = SD.state.settings.cloudUser;
    const entry = SD.target.changeLog(H.goals.items(), changes, { at: new Date().toISOString(), by: user ? user.name : SD.perms.roleName(SD.state.role) || 'Quản lý', note: note || message });
    const back = SD.cloudStore.inverse(doc || SD.cloudStore.empty(), changes);
    if (entry) changes = Object.assign({ ['log:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)]: entry }, changes); // hoàn tác không xóa nhật ký
    let ok = true;
    try {
      doc = await store().save(changes, { base: base || back });
      undo = message ? { message, changes: back, sent: changes } : null;
    } catch (e) { ok = false; SD.u.toast('Chưa lưu được: ' + e.message, 7000); }
    redraw();
    return ok;
  }

  H.goals = {
    items: () => (doc ? doc.items : {}),
    /* sửa vài khóa của bản ghi tháng, giữ các khóa khác; giá trị null là bỏ khóa. patches = { tháng: { khóa: giá trị } } */
    save(patches, message, redraw) {
      const changes = {};
      for (const [month, patch] of Object.entries(patches)) {
        const record = Object.assign({}, H.goals.items()[month], patch);
        if (['off', 'kg', 'onl'].some((k) => k in patch)) SD.target.deriveSd(record, H.goals.items()[month]);
        for (const k of Object.keys(record)) if (record[k] === null) delete record[k];
        changes[month] = Object.keys(record).length ? record : null;
      }
      return commit(changes, message, redraw);
    },
    /* lịch sử theo tháng kèm số Shopee Ads đã nhập ở Mục tiêu tháng */
    /* nhật ký đặt, sửa mục tiêu, mới nhất trước */
    log: () => Object.entries(H.goals.items()).filter(([k]) => k.startsWith('log:')).map(([, v]) => v).sort((a, b) => b.at.localeCompare(a.at)),
    withShopee(history) {
      const out = Object.assign({}, history);
      for (const [m, t] of Object.entries(H.goals.items())) if (t.shopee !== undefined) out[m] = Object.assign({}, out[m], { shopee: t.shopee });
      return out;
    },
    /* trần CIR (0.15) của tháng; tháng chưa đặt thì lấy tháng gần nhất trước đó; null nếu chưa từng đặt */
    ceiling(month) {
      const items = H.goals.items();
      const m = Object.keys(items).filter((k) => k <= month && items[k].cir).sort().pop();
      return m ? items[m].cir / 100 : null;
    },
    problem: () => problem,
    cached: async () => { if (mayRead() && !doc) doc = await store().cached(); },
    async pull() {
      if (!mayRead()) return;
      try { doc = await store().pull(); problem = null; } catch (e) { problem = 'Chưa lấy được mục tiêu tháng: ' + e.message; }
    },
    watch: (root, redraw) => { if (mayRead()) SD.live.watch('targets', root, async () => { doc = await store().pull(); redraw(); }); },
    /* nút "Mục tiêu tháng"; null nếu không được sửa */
    button(month, redraw) {
      if (!SD.state.perms.manageData) return null;
      return SD.u.btn('edit', 'Mục tiêu tháng', () => H.form({
        month, value: H.goals.items()[month],
        onSave: (record) => commit({ [month]: record }, 'Đã lưu mục tiêu tháng ' + SD.u.monthVN(month), redraw),
      }));
    },
    undoBanner(redraw) {
      if (!undo) return null;
      return SD.vc.undoBanner([undo.message], () => { const u = undo; undo = null; commit(u.changes, '', redraw, 'Hoàn tác', u.sent); });
    },
  };
})();
