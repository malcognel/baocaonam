/* Doanh số Online · Nhập đơn hàng: đọc file, cho xem trước, bấm ghi mới lưu */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const V = SD.vc;
  const C = SD.calc;
  const Y = SD.daily;

  let waiting = []; // file đã đọc, chờ ghi
  let result = null; // thông báo sau lần ghi hoặc xóa gần nhất
  let undo = null; // { before, after } của lần đó, để hoàn tác
  let take = new Set(); // chỗ lệch chọn lấy theo file
  let table = {};
  const reset = () => { waiting = []; take = new Set(); table = {}; };

  async function readFiles(files) {
    const out = [];
    for (const f of files) {
      try {
        const XLSX = await SD.excel();
        const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: null, blankrows: false });
        const list = SD.invoiceList.read(rows);
        out.push(list ? { name: f.name, list, include: true } : { name: f.name, res: Y.parse(rows), include: true });
      } catch (e) { console.warn(e); out.push({ name: f.name, error: e.message }); }
    }
    return out;
  }

  /* file làm mất nhiều đơn hoặc cũ hơn dữ liệu đang có: mặc định không ghi, người dùng tự bật */
  function add(store, items) {
    const all = waiting.concat(items);
    const info = Y.plan(store.orders, all.filter((x) => x.res), store.edits).items;
    info.forEach((i) => { if (items.includes(i.item) && i.why.length) i.item.include = false; });
    waiting = all;
  }

  const scopeText = (scopes) => [...new Set(scopes.map((s) => s.split(':')[1]))].sort().map((m) => U.monthVN(m)).join(', ');
  const delta = (a, b, fmt) => h('span', { class: b > a ? 'up-t' : b < a ? 'down-t' : 'mute' }, (b > a ? '+' : '') + fmt(b - a));

  function previewCard(info, redraw) {
    const { item: it, before: a, after: b } = info;
    const issues = info.why.map((t) => ({ level: 'warn', text: `File ${t}. Kiểm lại đây có đúng là bản xuất đủ cả tháng mới nhất không rồi mới bật "Sẽ ghi".` }));
    if (info.removed.length) issues.push({ level: 'info', text: `${info.removed.length} đơn đang có không còn trong file và sẽ bị bỏ: ${info.removed.slice(0, 10).join(', ')}${info.removed.length > 10 ? '…' : ''}` });
    const old = (v) => (a.n ? v : '—');
    return V.fileCard({ title: `${it.res.src} · ${scopeText(info.scopes)}`, pill: a.n ? 'cập nhật tháng đã có' : 'tháng mới', file: it.name, include: it.include, onToggle: () => { it.include = !it.include; redraw(); } },
      V.diffTable('Sau khi ghi', [
        ['Đơn mới nhất', old(U.dateVN(a.last)), U.dateVN(b.last), ''],
        ['Số đơn', old(U.int(a.n)), U.int(b.n), a.n ? delta(a.n, b.n, U.int) : ''],
        ['Số dòng hàng', old(U.int(a.lines)), U.int(b.lines), a.n ? delta(a.lines, b.lines, U.int) : ''],
        ['Doanh thu (trừ đơn hủy)', old(U.vnd(a.rev)), U.vnd(b.rev), a.n ? delta(a.rev, b.rev, U.vnd) : ''],
      ]),
      h('div', { class: 'mute' }, `${U.int(info.added)} đơn mới chưa từng nhập`),
      V.issues(issues));
  }

  async function write(next, redraw) {
    try { await Y.save(next); } catch (e) { U.toast('Không lưu được trên máy này: ' + e.message, 6000); return false; }
    redraw();
    return true;
  }

  const picked = () => waiting.filter((x) => (x.res || x.list) && x.include);

  const fresh = () => Y.fresh().catch((e) => { U.toast('Không đọc được đơn trên máy này: ' + e.message, 6000); return null; });

  async function apply(redraw) {
    const chosen = picked();
    if (!chosen.length) { U.toast('Chưa chọn file nào để ghi.'); return; }
    const store = await fresh(); // tab khác có thể vừa ghi đơn
    if (!store || !picked().length) return;
    const p = Y.plan(store.orders, chosen.filter((x) => x.res), store.edits); // ghi đơn trước, bảng kê điền sau
    const at = new Date().toISOString();
    const log = chosen.filter((x) => x.res).map((x) => ({ name: x.name, src: x.res.src, orders: Object.keys(x.res.orders).length, lines: x.res.nLines, at }));
    const done = p.items.map((i) => `${i.item.res.src} ${scopeText(i.scopes)}: ${U.int(i.after.n)} đơn, ${U.vnd(i.after.rev)} đ (${U.int(i.added)} đơn mới)`);
    const r = SD.orders.reimport.reconcile(store.orders, p.next, store.edits, take);
    let edits = r.edits;
    for (const x of chosen.filter((c) => c.list)) {
      const f = SD.invoiceList.plan(p.next, edits, x.list);
      edits = SD.invoiceList.apply(edits, f.changes);
      log.push({ name: x.name, src: 'Bảng kê hóa đơn', orders: x.list.length, lines: 0, at });
      done.push(`Bảng kê: ${U.int(f.date)} đơn đổi ngày, ${U.int(f.fee)} đơn thêm phí giao (${U.vnd(f.feeSum)} đ)`);
    }
    const after = { orders: p.next, files: store.files.concat(log), updatedAt: at, edits };
    undo = { before: store, after }; reset(); result = done;
    Y.needBackup().then(() => write(after, redraw));
  }

  SD.views['d-import'] = () => {
    const root = h('div');
    const draw = () => {
      const store = Y.cached();
      root.replaceChildren();
      const note = Y.syncNote();
      if (note) root.append(note);
      const orders = Object.values(store.orders);
      const lines = Y.flatten(store.orders, store.edits);

      if (result) {
        root.append(V.undoBanner(result, undo ? async () => { const now = await fresh(); if (!now || !undo) return; const { before, after } = undo; undo = null; result = null; write(Y.revert(now, before, after), draw); } : null));
      }

      const src = (name) => {
        const list = orders.filter((o) => o.src === name && o.t);
        if (!list.length) return 'trống';
        const days = list.map((o) => o.t.slice(0, 10)).sort();
        return `${U.int(list.length)} đơn, ${U.dateVN(days[0])} → ${U.dateVN(days[days.length - 1])}`;
      };
      root.append(V.dropzone('Kéo thả file vào đây hoặc bấm để chọn', 'Nhận: chi tiết đặt hàng của KiotViet · thống kê hàng hóa theo đơn hàng và bảng kê hóa đơn của mshopkeeper (.xlsx) · chọn được nhiều file cùng lúc',
        async (files) => { add(store, await readFiles(files)); result = null; draw(); }));

      if (waiting.length) {
        const box = h('div', { style: { marginTop: '16px' } });
        const info = Y.plan(store.orders, waiting.filter((x) => x.res), store.edits).items;
        const next = Y.plan(store.orders, waiting.filter((x) => x.res && x.include), store.edits).next;
        const rec = SD.orders.reimport.reconcile(store.orders, next, store.edits, take);
        let edits = rec.edits;
        for (const it of waiting) {
          if (it.error) box.append(h('div', { class: 'banner err' }, h('div', null, h('b', null, it.name + ': '), it.error)));
          else if (it.list) {
            const f = SD.invoiceList.plan(next, edits, it.list);
            box.append(SD.invoiceList.card(it, f, next, edits, draw));
            if (it.include) edits = SD.invoiceList.apply(edits, f.changes);
          } else box.append(previewCard(info.find((i) => i.item === it), draw));
        }
        box.append(...SD.orders.reimportNotes(rec, take, table));
        box.prepend(V.applyBar(picked().length, () => apply(draw), () => { reset(); draw(); })); // nút ghi đứng trên, khỏi kéo xuống
        root.append(box);
      }
      root.append(h('div', { class: 'grid g2', style: { marginTop: '16px' } },
        V.stepsCard('Cập nhật hằng ngày — cách web xử lý', [
          'Xuất file của cả tháng, từ ngày 01 đến nay: chi tiết đặt hàng (KiotViet) và thống kê hàng hóa theo đơn hàng (mshopkeeper).',
          'Kéo file vào ô ở đầu trang. Web đọc đơn và so với bản đang có, chưa ghi gì.',
          'Bấm "Ghi vào hệ thống": đơn cùng nguồn trong tháng đó được thay bằng file mới, nên đơn đã hủy hoặc xóa không còn sót. Các tháng khác giữ nguyên.',
          'Tag, chỉnh sửa trên web và đơn nhập tay lưu riêng, nhập lại file vẫn giữ (khớp theo mã đơn). Ô đã sửa mà file ghi khác thì được liệt kê: tiền, số lượng, trạng thái theo file; người nhận, địa chỉ, ghi chú giữ bản web.',
          'Kéo thêm bảng kê hóa đơn và đơn hàng của mshopkeeper để điền phí giao và ngày hóa đơn. Bảng kê không thay đơn.',
          'Web lưu cả người nhận, số điện thoại, địa chỉ, ghi chú để xem phiếu hóa đơn; ai đăng nhập xem được web đều thấy. Đơn nhập tay không bị file thay.',
        ]),
        V.statusCard('Đồng bộ qua Google Drive giữa các máy đã đăng nhập', [
          ['KiotViet', src('KiotViet')], ['mshopkeeper', src('mshopkeeper')],
          ['Cập nhật lần cuối', store.updatedAt && orders.length ? U.dtVN(store.updatedAt) : '—'],
        ])));

      if (!orders.length) return;

      const byMonth = {};
      lines.forEach((l) => { const m = l.d.slice(0, 7); (byMonth[m] = byMonth[m] || []).push(l); });
      const months = Object.keys(byMonth).sort();
      const newest = months[months.length - 1];
      root.append(h('div', { style: { marginTop: '16px' } }, V.monthGrid('Tháng nào đã có dữ liệu', 'Doanh thu sau giảm giá, trừ đơn hủy. Ô vàng = tháng mới nhất chưa hết.',
        [...new Set(months.map((m) => m.slice(0, 4)))], (m) => {
          const list = byMonth[m];
          if (!list) return null;
          const last = list.reduce((a, l) => (l.d > a ? l.d : a), '');
          const part = m === newest && Number(last.slice(8)) < C.dIM(m);
          return { cls: part ? 'part' : '', title: `${list.length} dòng`, value: U.short(list.reduce((a, l) => a + (Y.dropped(l) ? 0 : l.net), 0)), note: 'đến ' + U.dateS(last) };
        })));

      root.append(h('div', { style: { marginTop: '16px' } }, h('div', { class: 'card' }, h('h3', null, 'Nhật ký import'), U.dataTable({
        rows: store.files, pageSize: 10, sort: { k: 'at', dir: 'desc' }, cols: [
          { k: 'at', label: 'Lúc', get: (r) => r.at, fmt: (v) => U.dtVN(v) },
          { k: 'src', label: 'Nguồn', get: (r) => r.src },
          { k: 'orders', label: 'Số đơn', num: true, get: (r) => r.orders, fmt: U.int },
          { k: 'lines', label: 'Dòng', num: true, get: (r) => r.lines, fmt: U.int },
          { k: 'name', label: 'File', get: (r) => r.name, cls: 'wrap' },
        ] }).el)));

      if (!SD.state.perms.orders.remove) return; // xóa toàn bộ: chỉ Quản lý
      root.append(h('div', { style: { marginTop: '16px' } }, h('div', { class: 'card' }, h('h3', null, 'Dữ liệu đơn hàng'),
        h('div', { class: 'hint' }, 'Xóa hết đơn đã nhập và đơn nhập tay. Bấm "Hoàn tác" ngay sau đó để lấy lại; tải lại trang thì không lấy lại được.'),
        h('button', { class: 'btn danger', onclick: () => {
          if (!confirm('Xóa toàn bộ đơn hàng (kể cả đơn nhập tay) và mọi chỉnh sửa? Đơn cũng bị xóa trên Drive và trên mọi máy khác.')) return;
          const after = { orders: {}, files: [], edits: {}, updatedAt: null };
          undo = { before: store, after }; reset(); result = ['Đã xóa toàn bộ đơn hàng đã nhập'];
          write(after, draw);
        } }, 'Xóa dữ liệu đã nhập'))));
    };

    if (Y.cached()) draw();
    else {
      root.append(V.banner('info', 'Đang mở dữ liệu đã nhập…'));
      Y.load().then(() => { if (root.isConnected) draw(); });
    }
    Y.watch(root, (remote) => { if (remote) undo = null; if (root.isConnected) draw(); }); // máy khác vừa đổi thì bỏ Hoàn tác cũ
    return root;
  };
})();
