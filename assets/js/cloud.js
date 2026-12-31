/* Đồng bộ doanh thu và tồn kho với Drive qua Apps Script (đơn hàng ở daily-sync.js, bản ghi ở cloud-store.js). */
(function () {
  'use strict';
  const SD = window.SD;
  const D = SD.data;
  const KINDS = ['sales', 'inv'];
  const DIRTY = 'unpushed'; // phần đã nhập trên máy này mà chưa đẩy được lên Drive
  const dirty = () => D.kvGet(DIRTY).then((x) => x || []).catch(() => []);
  const mark = async (list, on) => D.kvSet(DIRTY, [...new Set([...(await dirty()).filter((w) => !list.includes(w)), ...(on ? list : [])])]);

  SD.cloud = {
    cfg: () => { const s = D.getSettings(); return s.cloudUrl && s.cloudKey ? s : null; },
    async meta() { const s = this.cfg(); return D.cloudCall(s.cloudUrl, s.cloudKey, 'meta'); },
    /* gọi sau khi nhập file: nhớ là còn phải đẩy */
    keep: (kinds = KINDS) => mark(kinds, true),
    /* mốc cho lần nhập này: luôn sau bản đang có, kể cả khi đồng hồ máy chậm hơn máy đã ghi trước */
    stamp(S) {
      const last = Math.max(0, ...KINDS.map((w) => Date.parse((S[w] && S[w].updatedAt) || '') || 0));
      return new Date(Math.max(Date.now(), last + 1)).toISOString();
    },
    /* chỉ đẩy phần máy này mới hơn Drive: máy đang giữ bản cũ không đè được lên bản mới. Trả về các phần đã đẩy */
    async push(S) {
      const s = this.cfg();
      const m = await this.meta();
      const mine = (w) => S[w].updatedAt || '';
      const theirs = (w) => (m[w] && m[w].updatedAt) || '';
      const newer = KINDS.filter((w) => mine(w) > theirs(w));
      for (const w of newer) await D.cloudCall(s.cloudUrl, s.cloudKey, 'put', { what: w, data: S[w] });
      S.onDrive = !KINDS.some((w) => mine(w) < theirs(w));
      await mark(KINDS.filter((w) => mine(w) >= theirs(w)), false);
      return newer;
    },
    /* trước khi ghi file mới: lấy bản mới hơn trên Drive về, để ghi chồng lên số mới nhất.
       Trả các phần nhập trước đó chưa đẩy được mà vừa bị bản mới thay */
    async freshen(S) {
      const m = await this.meta();
      const need = KINDS.filter((w) => m[w] && (m[w].updatedAt || '') > (S[w].updatedAt || ''));
      const unsent = await dirty();
      if (need.length) await this.pull(S, need);
      return need.filter((w) => unsent.includes(w));
    },
    /* câu nói số đang xem lấy từ đâu. onDrive: true đã khớp Drive, false máy này mới hơn, chưa có là chưa hỏi được */
    source(S) {
      if (S.from.sales !== 'local') return 'dữ liệu đóng gói';
      if (S.onDrive === true) return 'Google Drive, đã đồng bộ';
      return S.onDrive === false ? 'máy này mới hơn Drive, chưa đẩy lên' : 'bản lưu trên máy này, chưa kiểm được với Drive';
    },
    async pull(S, what) {
      const s = this.cfg();
      const out = {};
      for (const w of what || KINDS) {
        const r = await D.cloudCall(s.cloudUrl, s.cloudKey, 'get', { what: w });
        if (r.data) out[w] = r.data;
      }
      if (out.sales) { S.sales = out.sales; await D.saveSales(out.sales); S.from.sales = 'local'; }
      if (out.inv) { S.inv = out.inv; await D.saveInv(out.inv); S.from.inv = 'local'; }
      await mark(Object.keys(out), false);
      S.rebuild();
      return out;
    },
    async autoPull(S) {
      if (!this.cfg()) return;
      const m = await this.meta();
      if (SD.session.apply(S, m)) S.render();
      if (!S.perms.data) return; // nhân viên không tải số liệu SUNDAY, tồn kho
      const theirs = (w) => (m[w] && m[w].updatedAt) || '';
      const need = KINDS.filter((w) => m[w] && theirs(w) > (S[w].updatedAt || ''));
      const unsent = await dirty();
      const lost = need.filter((w) => unsent.includes(w));
      if (need.length) await this.pull(S, need);
      if (lost.length) SD.u.toast('Máy khác đã ghi số mới hơn lên Drive. Số nhập trên máy này chưa đẩy được nên đã bị thay: hãy nhập lại file.', 12000);
      let on = !KINDS.some((w) => (S[w].updatedAt || '') > theirs(w));
      if (!lost.length && S.perms.manageData && unsent.length) { // lần trước đẩy lỗi thì tự đẩy lại; lỗi nữa thì vẫn vẽ số vừa tải
        try { await this.push(S); on = S.onDrive; } catch (e) { SD.u.toast('Chưa đẩy được số nhập trên máy này lên Drive: ' + e.message, 6000); }
      }
      if (S.perms.manageData && on && SD.bills) SD.bills.push(S).catch(() => {}); // hóa đơn còn nợ: đẩy ngầm, lỗi thì lần sau
      const changed = on !== S.onDrive;
      S.onDrive = on;
      if (need.length && !lost.length) SD.u.toast('Đã tải dữ liệu mới hơn từ Drive.');
      if (need.length || changed) S.render();
    },
  };
})();
