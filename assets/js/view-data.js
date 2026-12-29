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
    /* chỉ đẩy phần máy này mới hơn Drive: máy đang giữ bản cũ không đè được lên bản mới. Trả về các phần đã đẩy */
    async push(S) {
      const s = this.cfg();
      const m = await this.meta();
      const mine = (w) => S[w].updatedAt || '';
      const theirs = (w) => (m[w] && m[w].updatedAt) || '';
      const newer = ['sales', 'inv'].filter((w) => mine(w) > theirs(w));
      for (const w of newer) await D.cloudCall(s.cloudUrl, s.cloudKey, 'put', { what: w, data: S[w] });
      S.onDrive = !['sales', 'inv'].some((w) => mine(w) < theirs(w));
      return newer;
    },
    /* trước khi ghi file mới: lấy bản mới hơn trên Drive về, để ghi chồng lên số mới nhất */
    async freshen(S) {
      const m = await this.meta();
      const need = ['sales', 'inv'].filter((w) => m[w] && (m[w].updatedAt || '') > (S[w].updatedAt || ''));
      if (need.length) await this.pull(S, need);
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
      if (SD.session.apply(S, m)) S.render();
      if (!S.perms.data) return; // nhân viên không tải số liệu SUNDAY, tồn kho
      const need = [];
      if (m.sales && (m.sales.updatedAt || '') > (S.sales.updatedAt || '')) need.push('sales');
      if (m.inv && (m.inv.updatedAt || '') > (S.inv.updatedAt || '')) need.push('inv');
      if (need.length) await this.pull(S, need);
      const on = !['sales', 'inv'].some((w) => (S[w].updatedAt || '') > ((m[w] && m[w].updatedAt) || ''));
      const changed = on !== S.onDrive;
      S.onDrive = on;
      if (need.length) U.toast('Đã tải dữ liệu mới hơn từ Drive.');
      if (need.length || changed) S.render();
    },
  };

  /* ---------- đọc file ---------- */
  async function readFiles(files, S) {
    const out = [];
    for (const f of files) {
      try {
        if (f.size > 2e6) { U.toast(`Đang đọc ${f.name}, file lớn có thể mất một phút…`, 8000); await new Promise((r) => setTimeout(r, 60)); }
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
      h('div', { class: 'mute' }, `${U.int(i.newSkus)} mã hàng mới chưa từng xuất hiện` + (i.missingCount ? ` · ${U.int(i.missingCount)} dòng có trong bản cũ nhưng không còn trong file mới (${U.vnd(i.missingRev)} đ)` : '') + (p.days ? ` · có số theo ngày (${U.int(Object.keys(p.days).length)} ngày)` : '')),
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

  /* một file nhiều tháng: CSV gộp hoặc file chi tiết hóa đơn */
  function multiCard(it, redraw, sales) {
    const items = it.parsed.items;
    const hasDays = !!items[0].days;
    const kept = items.map((x) => D.daysOnly(sales, x));
    const changed = items.map((x, k) => ({ x, i: it.infos[k], kept: kept[k] })).filter(({ i }) => !i.isNew && (Math.abs(i.dRev) >= 1 || i.dQty));
    const list = (l) => l.map(({ x, i }) => `${U.monthVN(x.month)} (${i.dRev > 0 ? '+' : ''}${U.vnd(i.dRev)} đ)`).join(', ');
    const notes = [...(it.parsed.warnings || []).map((text) => ({ level: 'warn', text })),
      ...it.infos.flatMap((i, k) => (kept[k] ? [] : i.issues.filter((s) => s.level !== 'info').map((s) => ({ level: s.level, text: U.monthVN(i.month) + ': ' + s.text }))))];
    const nKept = kept.filter(Boolean).length;
    const line = (text) => h('div', { class: 'mute', style: { marginTop: '6px' } }, text);
    return V.fileCard({ title: `File ${items.length} tháng`, pill: hasDays ? 'có số theo ngày' : '', file: it.parsed.fileName, include: it.include, onToggle: () => { it.include = !it.include; redraw(); } },
      h('div', { class: 'mute' }, hasDays ? `${nKept} tháng đã đủ: giữ nguyên số tháng và mã hàng đang có, chỉ thêm số theo ngày. ${items.length - nKept} tháng còn lại được thay bằng số trong file.` : 'Mỗi tháng trong CSV được coi là đủ tháng và thay thế tháng tương ứng đang có. Với tháng hiện tại chưa đủ ngày, hãy dùng file xlsx của tháng đó.'),
      changed.some((c) => !c.kept) ? line('Sẽ đổi số: ' + list(changed.filter((c) => !c.kept))) : null,
      changed.some((c) => c.kept) ? line('File lệch nhưng vẫn giữ số đang có: ' + list(changed.filter((c) => c.kept))) : null,
      changed.length ? null : line('Các tháng đã có đều khớp số đang có.'),
      h('div', { class: 'mgrid', style: { marginTop: '10px' } }, items.map((x, k) => h('div', { class: 'mcell' }, h('b', null, U.monthVN(x.month)), U.short(x.totals.r), it.infos[k].isNew ? ' · mới' : ''))),
      V.issues(notes));
  }

  /* ---------- áp dụng ---------- */
  async function apply(S) {
    const now = new Date().toISOString();
    const done = [];
    if (SD.cloud.cfg()) { try { await SD.cloud.freshen(S); } catch (e) { return U.toast('Chưa kiểm được Drive nên chưa ghi gì, để tránh đè số mới hơn. Bấm ghi lại sau: ' + e.message, 7000); } }
    const bad = (preview) => preview.issues.find((i) => i.level === 'error');
    for (const it of pending) {
      if (!it.include) continue;
      if (it.kind === 'sales') {
        /* số đang có có thể đã đổi sau lúc đọc file (file khác vừa ghi, hay vừa tải bản mới từ Drive) */
        const late = !bad(it.info) && bad(D.previewSales(S.sales, it.parsed));
        if (late) { done.push(`Bỏ qua ${U.monthVN(it.parsed.month)} trong ${it.parsed.fileName}: ${late.text}`); continue; }
        const before = S.sales.months[it.parsed.month];
        it.parsed.cover = { from: it.parsed.cover.from, to: it.to };
        D.applySales(S.sales, it.parsed, now);
        done.push(`Doanh thu ${U.monthVN(it.parsed.month)}: ${before ? U.dateVN(before.cover.to) + ' → ' : ''}${U.dateVN(it.to)} (${it.info.isNew ? 'mới ' : ''}${U.vnd(it.info.newRev)} đ)`);
      } else if (it.kind === 'multi') {
        const items = [];
        const skipped = [];
        let dayOnly = 0;
        for (const x of it.parsed.items) {
          if (D.daysOnly(S.sales, x)) { D.addDays(S.sales, x, now); dayOnly += 1; }
          else if (bad(D.previewSales(S.sales, x))) skipped.push(U.monthVN(x.month)); // giữ số đang có
          else { D.applySales(S.sales, x, now); items.push(x); }
        }
        if (dayOnly) done.push(`Thêm số theo ngày cho ${dayOnly} tháng đã đủ, giữ nguyên số tháng và mã hàng đang có`);
        if (items.length) done.push(`Nhiều tháng: ${items.length} tháng (${U.monthVN(items[0].month)} → ${U.monthVN(items[items.length - 1].month)})` + (skipped.length ? `, bỏ qua ${skipped.join(', ')} vì số đang có mới hơn hoặc có số theo ngày` : ''));
        else if (skipped.length && !dayOnly) done.push(`Không ghi tháng nào: số đang có mới hơn hoặc có số theo ngày (${skipped.join(', ')})`);
      } else if (it.kind === 'inv') {
        D.applyInventory(S.inv, it.parsed, now, it.asOf);
        done.push(`Tồn kho đến ${U.dateVN(it.asOf)} (${U.int(it.info.tot.q)} cái)`);
      }
    }
    if (!done.length) return U.toast('Chưa chọn file nào để ghi.');
    await D.saveSales(S.sales);
    await D.saveInv(S.inv);
    S.from.sales = 'local'; S.from.inv = 'local';
    S.onDrive = false; // vừa ghi vào máy, đẩy lên xong mới tính là đã đồng bộ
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
      if (empty) root.append(h('div', { class: 'banner info' }, 'Chưa có dữ liệu. Kéo các file doanh thu (theo mặt hàng hoặc chi tiết hóa đơn) và "Tổng hợp nhập xuất tồn kho" vào ô bên dưới để bắt đầu.'));
      if (lastResult) root.append(V.doneBanner(lastResult));
      if (sessionStorage.getItem('justReset')) {
        root.append(V.undoBanner(['Đã xóa dữ liệu import trên máy này'], async () => {
          sessionStorage.removeItem('justReset');
          await D.undoReset();
          const d = await D.load();
          S.sales = d.sales; S.inv = d.inv; S.from = d.from; S.sales.log = S.sales.log || [];
          S.rebuild(); S.render(); U.toast('Đã hoàn tác.');
        }));
      }

      /* hướng dẫn nhanh */
      root.append(h('div', { class: 'grid g2', style: { marginBottom: '16px' } },
        V.stepsCard('Cập nhật hằng ngày — cách web xử lý', [
          'Xuất file Chi tiết doanh thu theo hóa đơn và mặt hàng của tháng hiện tại, từ ngày 01 (có thêm số theo từng ngày). Sang tháng mới thì xuất Tháng trước một lần để chốt.',
          'Kéo file vào ô bên dưới. Web đọc tháng và ngày dữ liệu, rồi so với bản đang có (ví dụ 01/12 → 14/12).',
          'Bấm "Ghi vào hệ thống": web thay cả tháng đó bằng file mới (vì file luôn tính từ ngày 01 nên bản mới là bản đầy đủ nhất). Các tháng khác giữ nguyên.',
          'Tồn kho cũng vậy: mỗi file mới thay ảnh chụp tồn cũ, lịch sử tổng tồn được giữ để vẽ biểu đồ.',
        ]),
        V.statusCard('Nguồn đang dùng: ' + SD.cloud.source(S), [
          ['Doanh thu', S.M && S.M.months.length ? `${S.M.months.length} tháng (${U.monthVN(S.M.firstMonth)} → ${U.monthVN(S.M.lastMonth)}), đến ${U.dateVN(S.M.asOfSales)}` : 'trống'],
          ['Tồn kho', S.inv.asOf ? `đến ${U.dateVN(S.inv.asOf)} · ${U.int(S.inv.rows.length)} dòng` : 'trống'],
          ['Cập nhật lần cuối', S.sales.updatedAt ? U.dtVN(S.sales.updatedAt) : '—'],
        ])));

      /* dropzone */
      root.append(V.dropzone('Kéo thả file vào đây hoặc bấm để chọn', 'Nhận: Chi tiết doanh thu theo hóa đơn và mặt hàng (.xlsx, một hay nhiều tháng) · Doanh thu theo mặt hàng (.xlsx, mỗi file 1 tháng) · Tổng hợp nhập xuất tồn kho (.xlsx) · CSV gộp nhiều tháng · chọn được nhiều file cùng lúc',
        async (files) => { pending = pending.concat(await readFiles(files, S)); draw(); }));

      /* xem trước */
      if (pending.length) {
        const list = h('div', { style: { marginTop: '16px' } });
        for (const it of pending) {
          if (it.kind === 'err') list.append(h('div', { class: 'banner err' }, h('div', null, h('b', null, it.name + ': '), it.error)));
          else if (it.kind === 'sales') list.append(salesCard(it, draw));
          else if (it.kind === 'inv') list.append(invCard(it, draw));
          else list.append(multiCard(it, draw, S.sales));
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
          if (!confirm('Thay toàn bộ doanh thu và tồn kho bằng bản sao lưu này' + (SD.cloud.cfg() ? ', trên máy này và trên Google Drive' : '') + '?')) return;
          const now = new Date().toISOString();
          S.sales = j.sales; S.inv = j.inv; S.sales.updatedAt = now; S.inv.updatedAt = now; S.sales.log = S.sales.log || [];
          await D.saveSales(S.sales); await D.saveInv(S.inv); S.from = { sales: 'local', inv: 'local' }; S.onDrive = false; S.rebuild(); S.render();
          if (SD.cloud.cfg()) await SD.cloud.push(S);
          U.toast('Đã khôi phục từ bản sao lưu.');
        } catch (err) { U.toast('Lỗi: ' + err.message, 5000); }
      } });
      const stamp = new Date().toISOString().slice(0, 10);
      root.append(h('div', { class: 'grid g2', style: { marginTop: '16px' } },
        h('div', { class: 'card' }, h('h3', null, 'Sao lưu & xuất bản'),
          h('div', { class: 'hint' }, SD.cloud.cfg() ? 'Máy này giữ một bản để mở nhanh; file đã ghi được đẩy lên Google Drive, máy khác tự tải về. Xuất file chỉ để sao lưu thêm.' : 'Dữ liệu import nằm trong trình duyệt của máy này. Hãy xuất ra file và lưu trên Drive riêng; không đưa số kinh doanh lên GitHub công khai.'),
          h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
            h('button', { class: 'btn', onclick: () => U.download(`baocao-sao-luu-${stamp}.json`, JSON.stringify({ v: 1, sales: S.sales, inv: S.inv }), 'application/json') }, U.ico('down'), ' Sao lưu (.json)'),
            h('button', { class: 'btn', onclick: () => jsonIn.click() }, U.ico('up'), ' Khôi phục từ sao lưu'), jsonIn,
            h('button', { class: 'btn', title: 'Thay file data/sales.js và data/inventory.js để mở web trên máy này. Đây là số kinh doanh: không đưa lên GitHub công khai', onclick: () => { U.download('sales.js', 'window.__SALES__=' + JSON.stringify(Object.assign({}, S.sales, { log: [] })) + ';\n', 'text/javascript'); setTimeout(() => U.download('inventory.js', 'window.__INVENTORY__=' + JSON.stringify(S.inv) + ';\n', 'text/javascript'), 400); } }, U.ico('down'), ' Xuất data cho web (sales.js + inventory.js)')),
          h('div', { style: { marginTop: '12px' } }, h('button', { class: 'btn danger', onclick: async () => { if (confirm('Xóa dữ liệu đã import trên máy này và quay về bản đóng gói cùng web? Ngay sau đó có thể Hoàn tác.')) { await D.resetLocal(true); sessionStorage.setItem('justReset', '1'); location.reload(); } } }, 'Xóa dữ liệu import trên máy này'))),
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
        h('button', { class: 'btn', onclick: run(async () => { const sent = await SD.cloud.push(S); return sent.length ? 'Đã tải lên Drive.' : S.onDrive ? 'Drive đã có bản này.' : 'Không đẩy: Drive đang có bản mới hơn máy này.'; }) }, U.ico('up'), ' Đẩy lên Drive'),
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
})();
