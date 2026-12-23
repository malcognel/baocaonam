/* Trang Dữ liệu & Import + đồng bộ Drive */
(function () {
  'use strict';
  const { h } = SD.u;
  const V = SD.vc;
  const U = SD.u;
  const C = SD.calc;
  const D = SD.data;

  const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  let pending = []; // các file đã đọc, chờ áp dụng
  let lastResult = null;

  /* ---------- đồng bộ Drive qua Apps Script ---------- */
  SD.cloud = {
    cfg: () => { const s = D.getSettings(); return s.cloudUrl && s.cloudKey ? s : null; },
    async meta() { const s = this.cfg(); return D.cloudCall(s.cloudUrl, s.cloudKey, 'meta'); },
    async push(S) {
      const s = this.cfg();
      await D.cloudCall(s.cloudUrl, s.cloudKey, 'put', { what: 'sales', data: S.sales });
      await D.cloudCall(s.cloudUrl, s.cloudKey, 'put', { what: 'inv', data: S.inv });
    },
    async pull(S, what) {
      const s = this.cfg();
      const out = {};
      for (const w of what || ['sales', 'inv']) {
        const r = await D.cloudCall(s.cloudUrl, s.cloudKey, 'get', { what: w });
        if (r.data) out[w] = r.data;
      }
      if (out.sales) { S.sales = out.sales; await D.saveSales(out.sales); S.from.sales = 'local'; }
      if (out.inv) { S.inv = out.inv; await D.saveInv(out.inv); S.from.inv = 'local'; }
      S.rebuild();
      return out;
    },
    async autoPull(S) {
      if (!this.cfg()) return;
      const m = await this.meta();
      if (m.role && m.role !== S.settings.cloudRole) {
        const n = Object.assign(D.getSettings(), { cloudRole: m.role });
        D.setSettings(n); S.settings = n; S.role = m.role; S.render();
      }
      const need = [];
      if (m.sales && (m.sales.updatedAt || '') > (S.sales.updatedAt || '')) need.push('sales');
      if (m.inv && (m.inv.updatedAt || '') > (S.inv.updatedAt || '')) need.push('inv');
      if (need.length) {
        await this.pull(S, need);
        U.toast('Đã tải dữ liệu mới hơn từ Drive.');
        S.render();
      }
    },
  };

  /* ---------- đọc file ---------- */
  async function readFiles(files, S) {
    const out = [];
    for (const f of files) {
      try {
        const buf = new Uint8Array(await f.arrayBuffer());
        const p = SD.parse.detectAndParse(XLSX, buf, f.name, { today: todayISO() });
        if (p.kind === 'sales') out.push({ kind: 'sales', parsed: p, info: D.previewSales(S.sales, p), include: true, to: p.cover.to });
        else if (p.kind === 'sales-multi') out.push({ kind: 'multi', parsed: p, include: true, infos: p.items.map((it) => D.previewSales(S.sales, it)) });
        else out.push({ kind: 'inv', parsed: p, info: D.previewInventory(S.inv, p), include: true, asOf: p.asOf || todayISO() });
        const last = out[out.length - 1];
        if (last.info && last.info.issues.some((i) => i.level === 'error')) last.include = false;
      } catch (e) {
        out.push({ kind: 'err', name: f.name, error: e.message });
      }
    }
    return out;
  }

  /* ---------- thành phần giao diện ---------- */
  const delta = (n, fmt) => h('span', { class: n > 0 ? 'up-t' : n < 0 ? 'down-t' : 'mute' }, (n > 0 ? '+' : '') + (fmt || U.vnd)(n));

  function salesCard(it, redraw) {
    const i = it.info, p = it.parsed;
    const dim = p.daysInMonth;
    const full = it.to >= D.monthEnd(p.month);
    return V.fileCard({ title: `Doanh thu ${U.monthVN(p.month)}`, pill: i.isNew ? 'tháng mới' : 'cập nhật tháng đã có', file: p.fileName, include: it.include, onToggle: () => { it.include = !it.include; redraw(); } },
      h('div', { style: { display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '8px' } },
        V.lbl('Dữ liệu đến ngày'),
        V.dateInput(it.to, (v) => { it.to = v; redraw(); }, { min: p.cover.from, max: p.period.to }),
        h('span', { class: 'mute' }, `(đọc từ ${p.toSource}) · ${full ? 'đủ tháng' : `mới ${Number(it.to.slice(8))}/${dim} ngày — tháng sẽ đánh dấu "chưa đủ"`}`)),
      V.diffTable('File mới', [
        ['Dữ liệu đến', i.oldCover ? U.dateVN(i.oldCover.to) : '—', U.dateVN(it.to), ''],
        ['Doanh thu', i.isNew ? '—' : U.vnd(i.oldRev), U.vnd(i.newRev), i.isNew ? '' : delta(i.dRev)],
        ['Số lượng', i.isNew ? '—' : U.int(i.oldQty), U.int(i.newQty), i.isNew ? '' : delta(i.dQty, U.int)],
        ['Số dòng hàng', i.isNew ? '—' : U.int(i.oldRows), U.int(i.newRows), i.isNew ? '' : delta(i.newRows - i.oldRows, U.int)],
      ]),
      h('div', { class: 'mute' }, `${U.int(i.newSkus)} mã hàng mới chưa từng xuất hiện` + (i.missingCount ? ` · ${U.int(i.missingCount)} dòng có trong bản cũ nhưng không còn trong file mới (${U.vnd(i.missingRev)} đ)` : '')),
      V.issues(i.issues));
  }

  function invCard(it, redraw) {
    const i = it.info;
    return V.fileCard({ title: 'Tồn kho', pill: 'thay toàn bộ ảnh chụp tồn', file: it.parsed.fileName, include: it.include, onToggle: () => { it.include = !it.include; redraw(); } },
      h('div', { style: { display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '8px' } },
        V.lbl('Tồn tại ngày'), V.dateInput(it.asOf, (v) => { it.asOf = v; redraw(); }),
        h('span', { class: 'mute' }, `(đọc từ ${it.parsed.asOfSource})`)),
      V.diffTable('File mới', [
        ['Tồn đến ngày', i.old ? U.dateVN(i.old.asOf) : '—', U.dateVN(it.asOf), null],
        ['Tổng tồn (cái)', i.old ? U.int(i.old.tot.q) : '—', U.int(i.tot.q), i.old ? delta(i.tot.q - i.old.tot.q, U.int) : ''],
        ['Giá trị tồn', i.old ? U.vnd(i.old.tot.v) : '—', U.vnd(i.tot.v), i.old ? delta(i.tot.v - i.old.tot.v) : ''],
        ['Số dòng', null, U.int(i.rows), null],
      ]),
      V.issues(i.issues));
  }

  /* ---------- áp dụng ---------- */
  async function apply(S) {
    const now = new Date().toISOString();
    const done = [];
    for (const it of pending) {
      if (!it.include) continue;
      if (it.kind === 'sales') {
        const before = S.sales.months[it.parsed.month];
        it.parsed.cover = { from: it.parsed.cover.from, to: it.to };
        D.applySales(S.sales, it.parsed, now);
        done.push(`Doanh thu ${U.monthVN(it.parsed.month)}: ${before ? U.dateVN(before.cover.to) + ' → ' : ''}${U.dateVN(it.to)} (${it.info.isNew ? 'mới ' : ''}${U.vnd(it.info.newRev)} đ)`);
      } else if (it.kind === 'multi') {
        for (const x of it.parsed.items) { D.applySales(S.sales, x, now); }
        done.push(`CSV: ${it.parsed.items.length} tháng (${it.parsed.items[0].month} → ${it.parsed.items[it.parsed.items.length - 1].month})`);
      } else if (it.kind === 'inv') {
        D.applyInventory(S.inv, it.parsed, now, it.asOf);
        done.push(`Tồn kho đến ${U.dateVN(it.asOf)} (${U.int(it.info.tot.q)} cái)`);
      }
    }
    if (!done.length) return U.toast('Chưa chọn file nào để ghi.');
    await D.saveSales(S.sales);
    await D.saveInv(S.inv);
    S.from.sales = 'local'; S.from.inv = 'local';
    S.rebuild();
    pending = [];
    lastResult = done;
    S.render();
    if (SD.cloud.cfg()) { try { await SD.cloud.push(S); U.toast('Đã ghi và đồng bộ lên Drive.'); } catch (e) { U.toast('Đã ghi trên máy này, nhưng lỗi đồng bộ Drive: ' + e.message, 6000); } } else U.toast('Đã cập nhật dữ liệu.');
  }

  /* ---------- trang ---------- */
  SD.views.data = (S, empty) => {
    const root = h('div');
    const draw = () => {
      root.replaceChildren();
      if (empty) root.append(h('div', { class: 'banner info' }, 'Chưa có dữ liệu. Kéo các file "Doanh thu theo mặt hàng" và "Tổng hợp nhập xuất tồn kho" vào ô bên dưới để bắt đầu.'));
      if (lastResult) root.append(V.doneBanner(lastResult));

      /* hướng dẫn nhanh */
      root.append(h('div', { class: 'grid g2', style: { marginBottom: '16px' } },
        V.stepsCard('Cập nhật hằng ngày — cách web xử lý', [
          'Xuất file Doanh thu theo mặt hàng của tháng hiện tại, từ ngày 01 đến hôm qua (ví dụ 01/12 → 15/12).',
          'Kéo file vào ô bên dưới. Web đọc tháng và ngày dữ liệu, rồi so với bản đang có (ví dụ 01/12 → 14/12).',
          'Bấm "Ghi vào hệ thống": web thay cả tháng đó bằng file mới (vì file luôn tính từ ngày 01 nên bản mới là bản đầy đủ nhất). Các tháng khác giữ nguyên.',
          'Tồn kho cũng vậy: mỗi file mới thay ảnh chụp tồn cũ, lịch sử tổng tồn được giữ để vẽ biểu đồ.',
        ]),
        V.statusCard('Nguồn đang dùng: ' + (S.from.sales === 'local' ? 'bản import trên máy/Drive (mới hơn bản đóng gói)' : 'bản đóng gói cùng web'), [
          ['Doanh thu', S.M && S.M.months.length ? `${S.M.months.length} tháng (${U.monthVN(S.M.firstMonth)} → ${U.monthVN(S.M.lastMonth)}), đến ${U.dateVN(S.M.asOfSales)}` : 'trống'],
          ['Tồn kho', S.inv.asOf ? `đến ${U.dateVN(S.inv.asOf)} · ${U.int(S.inv.rows.length)} dòng` : 'trống'],
          ['Cập nhật lần cuối', S.sales.updatedAt ? U.dtVN(S.sales.updatedAt) : '—'],
        ])));

      /* dropzone */
      root.append(V.dropzone('Kéo thả file vào đây hoặc bấm để chọn', 'Nhận: Doanh thu theo mặt hàng (.xlsx, mỗi file 1 tháng) · Tổng hợp nhập xuất tồn kho (.xlsx) · CSV gộp nhiều tháng · chọn được nhiều file cùng lúc',
        async (files) => { pending = pending.concat(await readFiles(files, S)); draw(); }));

      /* xem trước */
      if (pending.length) {
        const list = h('div', { style: { marginTop: '16px' } });
        for (const it of pending) {
          if (it.kind === 'err') list.append(h('div', { class: 'banner err' }, h('div', null, h('b', null, it.name + ': '), it.error)));
          else if (it.kind === 'sales') list.append(salesCard(it, draw));
          else if (it.kind === 'inv') list.append(invCard(it, draw));
          else list.append(V.fileCard({ title: 'CSV gộp ' + it.parsed.items.length + ' tháng', file: it.parsed.fileName, include: it.include, onToggle: () => { it.include = !it.include; draw(); } },
            h('div', { class: 'mute' }, 'Mỗi tháng trong CSV được coi là đủ tháng và thay thế tháng tương ứng đang có. Với tháng hiện tại chưa đủ ngày, hãy dùng file xlsx của tháng đó.'),
            h('div', { class: 'mgrid', style: { marginTop: '10px' } }, it.parsed.items.map((x, k) => h('div', { class: 'mcell' }, h('b', null, U.monthVN(x.month)), U.short(x.totals.r), it.infos[k].isNew ? ' · mới' : ''))),
            V.issues(it.infos.flatMap((x) => x.issues))));
        }
        const nInc = pending.filter((x) => x.include).length;
        list.append(V.applyBar(nInc, () => apply(S), () => { pending = []; draw(); }));
        root.append(list);
      }
      if (empty) { root.append(h('div', { style: { marginTop: '16px' } }, cloudCard(S))); return; }

      /* lưới tháng */
      const M = S.M;
      const years = [...new Set(M.months.map((m) => m.slice(0, 4)))];
      root.append(h('div', { style: { marginTop: '16px' } }, V.monthGrid('Tháng nào đã có dữ liệu', 'Ô vàng = chưa đủ tháng (sẽ được thay khi bạn nạp file mới của tháng đó)', years, (m) => {
        const i = M.info[m];
        return i ? { cls: i.partial ? 'part' : '', title: `${i.src || ''}\n${i.rows} dòng`, value: U.short(i.rev), note: i.partial ? `đến ${U.dateS(i.cover.to)}` : 'đủ tháng' } : null;
      })));

      /* nhật ký */
      const log = S.sales.log || [];
      if (log.length) root.append(h('div', { style: { marginTop: '16px' } }, h('div', { class: 'card' }, h('h3', null, 'Nhật ký import'), U.dataTable({
        rows: log, pageSize: 10, cols: [
          { k: 'at', label: 'Lúc', get: (r) => r.at, fmt: (v) => U.dtVN(v) },
          { k: 'type', label: 'Loại', get: (r) => (r.type === 'sales' ? 'Doanh thu' : 'Tồn kho') },
          { k: 'month', label: 'Tháng', get: (r) => (r.month ? U.monthVN(r.month) : '') },
          { k: 'to', label: 'Đến ngày', get: (r) => (r.to ? U.dateVN(r.to) : '') },
          { k: 'rows', label: 'Dòng', num: true, get: (r) => r.rows, fmt: U.int },
          { k: 'rev', label: 'Doanh thu', num: true, get: (r) => r.rev, fmt: U.vnd },
          { k: 'file', label: 'File', get: (r) => r.file, cls: 'wrap' },
        ] }).el)));

      /* sao lưu */
      const jsonIn = h('input', { type: 'file', accept: '.json', style: { display: 'none' }, onchange: async (e) => {
        try {
          const j = JSON.parse(await e.target.files[0].text());
          if (!j.sales || !j.inv) throw new Error('File không đúng định dạng sao lưu.');
          S.sales = j.sales; S.inv = j.inv; await D.saveSales(S.sales); await D.saveInv(S.inv); S.from = { sales: 'local', inv: 'local' }; S.rebuild(); S.render(); U.toast('Đã khôi phục từ bản sao lưu.');
        } catch (err) { U.toast('Lỗi: ' + err.message, 5000); }
      } });
      const stamp = new Date().toISOString().slice(0, 10);
      root.append(h('div', { class: 'grid g2', style: { marginTop: '16px' } },
        h('div', { class: 'card' }, h('h3', null, 'Sao lưu & xuất bản'),
          h('div', { class: 'hint' }, 'Dữ liệu import nằm trong trình duyệt của máy này. Hãy xuất ra file để lưu lên Drive / đưa lên GitHub, để máy khác cũng thấy.'),
          h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
            h('button', { class: 'btn', onclick: () => U.download(`baocao-sao-luu-${stamp}.json`, JSON.stringify({ v: 1, sales: S.sales, inv: S.inv }), 'application/json') }, U.ico('down'), ' Sao lưu (.json)'),
            h('button', { class: 'btn', onclick: () => jsonIn.click() }, U.ico('up'), ' Khôi phục từ sao lưu'), jsonIn,
            h('button', { class: 'btn', title: 'Thay file data/sales.js và data/inventory.js trong thư mục web rồi đẩy lên GitHub', onclick: () => { U.download('sales.js', 'window.__SALES__=' + JSON.stringify(Object.assign({}, S.sales, { log: [] })) + ';\n', 'text/javascript'); setTimeout(() => U.download('inventory.js', 'window.__INVENTORY__=' + JSON.stringify(S.inv) + ';\n', 'text/javascript'), 400); } }, U.ico('down'), ' Xuất data cho web (sales.js + inventory.js)')),
          h('div', { style: { marginTop: '12px' } }, h('button', { class: 'btn danger', onclick: async () => { if (confirm('Xóa dữ liệu đã import trên máy này và quay về bản đóng gói cùng web?')) { await D.resetLocal(); location.reload(); } } }, 'Xóa dữ liệu import trên máy này'))),
        cloudCard(S)));
    };
    draw();
    return root;
  };

  function cloudCard(S) {
    const st = D.getSettings();
    const url = h('input', { class: 'inp', placeholder: 'https://script.google.com/macros/s/…/exec', value: st.cloudUrl, style: { width: '100%' } });
    const key = h('input', { class: 'inp', type: 'password', placeholder: 'Mã bí mật (đặt trong Apps Script)', value: st.cloudKey, style: { width: '100%', marginTop: '8px' } });
    const msg = h('div', { class: 'mute', style: { marginTop: '8px', minHeight: '20px' } });
    const save = () => { const n = Object.assign(D.getSettings(), { cloudUrl: url.value.trim(), cloudKey: key.value.trim() }); D.setSettings(n); S.settings = n; };
    const run = (fn) => async () => { save(); msg.textContent = 'Đang xử lý…'; try { msg.textContent = await fn(); } catch (e) { msg.textContent = 'Lỗi: ' + e.message; } };
    return h('div', { class: 'card' }, h('h3', null, 'Đồng bộ Google Drive (Apps Script)'),
      h('div', { class: 'hint' }, 'Tùy chọn. Dán địa chỉ Web App của Apps Script (xem apps-script/Code.gs). Khi bật, mỗi lần ghi dữ liệu sẽ tự lưu lên Drive và máy khác mở web sẽ tự tải về.'),
      url, key,
      h('div', { style: { display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' } },
        h('button', { class: 'btn', onclick: run(async () => { const m = await SD.cloud.meta(); return `Kết nối được. Drive: doanh thu cập nhật ${m.sales && m.sales.updatedAt ? U.dtVN(m.sales.updatedAt) : 'chưa có'}.`; }) }, 'Kiểm tra'),
        h('button', { class: 'btn', onclick: run(async () => { await SD.cloud.push(S); return 'Đã tải lên Drive.'; }) }, U.ico('up'), ' Đẩy lên Drive'),
        h('button', { class: 'btn', onclick: run(async () => { await SD.cloud.pull(S); S.render(); return 'Đã tải từ Drive.'; }) }, U.ico('down'), ' Lấy từ Drive')),
      msg,
      shareBox());
  }

  /* link chia sẻ cho người chỉ xem: mã xem nằm sau dấu #, không gửi lên máy chủ GitHub */
  const PUBLIC_URL = 'https://malcognel.github.io/baocaonam/';
  function shareBox() {
    const vk = h('input', { class: 'inp', type: 'password', placeholder: 'Mã xem (VIEW_KEY đã đặt trong Apps Script)', style: { width: '100%' } });
    const note = h('div', { class: 'mute', style: { marginTop: '8px', minHeight: '20px' } });
    return h('div', { style: { marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--line, rgba(0,0,0,.08))' } },
      h('h3', null, 'Link cho người chỉ xem'),
      h('div', { class: 'hint' }, 'Gõ mã xem rồi bấm sao chép. Người nhận bấm link là xem được ngay trên mọi thiết bị, không nhập gì thêm và không sửa được dữ liệu. Chỉ gửi link cho người cần xem.'),
      vk,
      h('div', { style: { marginTop: '10px' } }, h('button', { class: 'btn', onclick: async () => {
        const v = vk.value.trim();
        if (v.length < 4) { note.textContent = 'Mã xem quá ngắn (cần ít nhất 4 ký tự).'; return; }
        try { await navigator.clipboard.writeText(PUBLIC_URL + '#k=' + encodeURIComponent(v)); note.textContent = 'Đã sao chép link xem vào clipboard.'; }
        catch (e) { note.textContent = 'Không sao chép được: ' + e.message; }
      } }, 'Sao chép link xem')),
      note);
  }

  /* màn hình cho người mới mở: nhập mã 6 số của Google Authenticator (hoặc mã xem). Đăng nhập một lần, trình duyệt nhớ. */
  SD.views.gate = (S) => {
    const inp = h('input', { class: 'inp', type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', placeholder: 'Mã 6 số', style: { width: '100%', marginTop: '12px', fontSize: '20px', letterSpacing: '4px', textAlign: 'center' }, onkeydown: (e) => { if (e.key === 'Enter') go(); } });
    const msg = h('div', { class: 'mute', style: { marginTop: '10px', minHeight: '20px', color: S.gateMsg ? 'var(--bad, #c0392b)' : '' } }, S.gateMsg || '');
    const btn = h('button', { class: 'btn pri', onclick: () => go() }, 'Đăng nhập');
    const save = (key) => { const n = Object.assign(D.getSettings(), { cloudKey: key, cloudRole: null }); D.setSettings(n); S.settings = n; S.gateMsg = null; };
    async function go() {
      const v = inp.value.replace(/\s/g, '');
      if (!v) return;
      btn.disabled = true; msg.style.color = ''; msg.textContent = 'Đang kiểm tra…';
      try {
        if (/^\d{6}$/.test(v)) {
          try {
            const r = await D.cloudCall(D.getSettings().cloudUrl, '', 'login', { code: v });
            save(r.token);
          } catch (e) {
            // máy chủ chưa bật Authenticator (bản cũ / chưa cài khóa): thử coi chuỗi này là mã xem
            if (/Mã xác thực không đúng|quá nhiều/.test(e.message)) { msg.style.color = 'var(--bad, #c0392b)'; msg.textContent = e.message + '.'; return; }
            save(v);
          }
        } else save(v);
        await S.refresh(true);
        S.render(); // đăng nhập xong thì vẽ lại trang đang mở (kể cả khi dữ liệu không đổi)
      } finally { btn.disabled = false; }
    }
    return h('div', { class: 'card', style: { maxWidth: '460px', margin: '12vh auto 0' } },
      h('h3', null, 'SUNDAY · Báo cáo điều hành'),
      h('div', { class: 'hint' }, 'Mở Google Authenticator, nhập mã 6 số của mục SUNDAY. Chỉ cần đăng nhập một lần trên mỗi trình duyệt, lần sau tự vào. Hoặc mở link có sẵn mã do người quản lý gửi.'),
      inp, msg,
      h('div', { style: { marginTop: '10px' } }, btn));
  };
})();
