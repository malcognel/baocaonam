/* Popup khai kỳ sale: thêm nhiều kỳ một lượt, sửa một kỳ. Chương trình tích từ danh mục (orders/promo-form.js). */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const S = NS.sales;

  /* ô chọn tháng của kỳ. '' = để web tự tính theo ngày (auto) */
  const monthSelect = (value, auto, onPick) => {
    const today = SD.periods.today();
    const months = new Set(Array.from({ length: 25 }, (_, i) => new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 13 + i, 1)).toISOString().slice(0, 7)));
    if (value) months.add(value);
    return SD.vc.select([['', auto ? `Tự: ${SD.u.monthVN(auto)}` : 'Tự theo ngày'], ...[...months].sort().map((m) => [m, SD.u.monthVN(m)])], value, onPick, { 'aria-label': 'Tháng của kỳ' });
  };

  /* ba ô của một kỳ: tên và hai ngày, ghi thẳng vào form. onDay(): đổi ngày */
  const fields = (form, onDay) => {
    const h = SD.u.h;
    const name = h('input', { class: 'inp', type: 'text', maxlength: '40', value: form.name, placeholder: 'Ví dụ: Sale 12.12', 'aria-label': 'Tên kỳ sale', oninput: (e) => { form.name = e.target.value; } });
    const day = (k, label) => SD.vc.dateInput(form[k], (v) => { form[k] = v; if (onDay) onDay(); }, { 'aria-label': label });
    return { name, from: day('from', 'Từ ngày'), to: day('to', 'Đến ngày') };
  };

  /* popup thêm kỳ sale: bảng gõ như Excel, dán khối ô từ Excel được, Enter xuống dòng.
     date: ngày của đơn đang mở, điền sẵn dòng đầu. onSaved(mã, kỳ): kỳ vừa thêm chứa ngày đó, không có thì kỳ đầu */
  S.addSales = ({ date, edits, write, onSaved }) => {
    const U = SD.u;
    const h = U.h;
    const COLS = [['Tên kỳ sale', 'Sale 12.12'], ['Từ ngày', '12/12'], ['Đến ngày', '12/12']];
    let rows = Array.from({ length: 5 }, () => ['', '', '']);
    if (date) rows[0] = ['', U.datePlain(date), U.datePlain(date)];
    const box1 = h('div', { class: 'salegrid' });
    const at = (r, c) => box1.querySelector(`input[data-at="${r}-${c}"]`);
    const go = (r, c) => { const el = at(r, c); if (el) { el.focus(); el.select(); } };
    const more = (n) => { for (let i = 0; i < n; i += 1) rows.push(['', '', '']); draw(); };
    /* ô ngày đọc được thì hiện đủ ngày/tháng/năm để thấy đúng năm */
    const readDay = (v, c, row) => (c === 2 ? S.endDate(v, S.parseDate(row[1], SD.periods.today()), SD.periods.today()) : S.parseDate(v, SD.periods.today()));
    const full = (v, c, row) => { const d = (c === 1 || c === 2) && readDay(v, c, row); return d ? U.datePlain(d) : v; };
    const monthCells = [];
    const monthBox = (r) => {
      const from = S.parseDate(rows[r][1], SD.periods.today());
      const to = S.endDate(rows[r][2], from, SD.periods.today()) || from;
      return monthSelect(rows[r][4] || '', from ? S.monthOf(from, to) : '', (v) => { rows[r][4] = v; });
    };
    const drawMonth = (r) => { if (monthCells[r]) monthCells[r].replaceChildren(monthBox(r)); };
    function cell(r, c) {
      const input = h('input', {
        type: 'text', value: rows[r][c], placeholder: r ? '' : COLS[c][1], maxlength: c ? '10' : '40', inputmode: c ? 'numeric' : null,
        'data-at': `${r}-${c}`, 'aria-label': `${COLS[c][0]} dòng ${r + 1}`,
        oninput: (e) => { rows[r][c] = e.target.value; },
        onchange: (e) => { rows[r][c] = full(e.target.value, c, rows[r]); e.target.value = rows[r][c]; if (c) drawMonth(r); },
        onkeydown: (e) => {
          const step = e.key === 'Enter' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
          if (!step) return;
          e.preventDefault();
          if (r + step >= rows.length) more(1);
          go(r + step, c);
        },
        onpaste: (e) => {
          const text = e.clipboardData.getData('text');
          if (!/[\t\n]/.test(text.trim())) return; // một ô: dán như thường
          e.preventDefault();
          rows = S.paste(rows, text, r, c).map((row) => row.map((v, i) => full(v, i, row)));
          draw();
          go(r, c);
        },
      });
      if (!c) return h('td', null, input);
      /* ô ngày: gõ tay hoặc bấm nút lịch */
      const pick = h('button', {
        type: 'button', class: 'dopen', tabindex: '-1', title: 'Chọn ngày trên lịch', 'aria-label': `Lịch ${COLS[c][0]} dòng ${r + 1}`,
        onclick: () => U.datePicker(pick, { value: S.parseDate(rows[r][c], SD.periods.today()), onPick: (v) => { rows[r][c] = U.datePlain(v); input.value = rows[r][c]; drawMonth(r); } }),
      }, U.ico('calendar'));
      return h('td', null, h('span', { class: 'dcell' }, input, pick));
    }
    const undo = U.undoStack();
    const blank = (row) => row.every((v) => !String(v).trim()); // mảng chương trình rỗng cũng là trống
    /* xóa một dòng đang nhập; dòng có chữ thì hỏi trước và hoàn tác được. Luôn còn ít nhất một dòng */
    function drop(r) {
      const row = rows[r];
      const what = `dòng ${r + 1}${row[0].trim() ? ` (${row[0].trim()})` : ''}`;
      if (!blank(row) && !confirm(`Xóa ${what}? Ngay sau đó có thể Hoàn tác.`)) return;
      rows.splice(r, 1);
      const filled = rows.length === 0;
      if (filled) rows.push(['', '', '']);
      draw();
      if (!blank(row)) undo.push(`Đã xóa ${what}`, () => { if (filled && rows.length === 1 && blank(rows[0])) rows.pop(); rows.splice(r, 0, row); draw(); });
    }
    /* chép dòng xuống ngay dưới, con trỏ nằm ở tên để sửa (hai kỳ cùng tên trùng ngày thì không lưu được) */
    function copy(r) {
      rows.splice(r + 1, 0, rows[r].map((v) => (Array.isArray(v) ? v.slice() : v)));
      draw();
      go(r + 1, 0);
    }
    const act = (icon, label, fn) => h('button', { type: 'button', class: 'dopen', tabindex: '-1', title: label, 'aria-label': label, onclick: fn }, U.ico(icon));
    function draw() {
      box1.replaceChildren(U.sheet.table([['#'], ...COLS.map((x) => [x[0]]), ['Tháng'], ['Chương trình'], ['']], rows.map((row, r) => h('tr', null,
        h('td', { class: 'mute' }, String(r + 1)),
        COLS.map((x, c) => cell(r, c)),
        (monthCells[r] = h('td', { class: 'rmonth' }, monthBox(r))),
        h('td', { class: 'rpromo' }, S.promoField({ edits, picked: row[3] || [], write, onPick: (p) => { rows[r][3] = p; draw(); } })),
        h('td', { class: 'ract' }, act('copy', `Nhân bản dòng ${r + 1}`, () => copy(r)), act('trash', `Xóa dòng ${r + 1}`, () => drop(r)))))));
    }
    const save = async () => {
      const typed = S.gridForms(rows, SD.periods.today());
      const made = typed.error ? typed : S.batch(typed.forms, S.list(edits()), S.newId);
      if (made.error) return U.toast(made.error, 6000);
      const names = made.added.map((x) => x.name).join(', ');
      const what = made.added.length === 1 ? `kỳ sale ${names}` : `${made.added.length} kỳ sale: ${names}`;
      if (!confirm(`Thêm ${made.added.length} kỳ sale?\n` + made.added.map((x) => `${x.name}: ${U.dateVN(x.from)} – ${U.dateVN(x.to)} (${U.monthVN(x.m || S.monthOf(x.from, x.to))})`).join('\n'))) return undefined;
      if (!(await write(made.changes, `Đã thêm ${what}`))) return undefined;
      box.close();
      // mở từ một đơn: chỉ gắn kỳ chứa ngày của đơn
      const hit = date ? made.added.find((x) => !S.outside(x, date)) : made.added[0];
      if (!hit) U.toast(`Đã thêm. Không kỳ nào vừa thêm chứa ngày ${U.dateVN(date)} nên đơn chưa gắn kỳ.`, 6000);
      else if (onSaved) await onSaved(hit.id, hit);
      return undefined;
    };
    draw();
    const box = U.modal('Thêm kỳ sale', h('div', null,
      h('div', { class: 'hint' }, 'Gõ thẳng vào ô, hoặc chép 3 cột từ Excel rồi dán. Ngày gõ kiểu 12/12 hoặc bấm hình lịch; bỏ trống Đến ngày là kỳ một ngày.'),
      box1,
      undo.el,
      h('div', { class: 'mfoot' }, U.btn('check', 'Lưu', save, 'pri'), U.btn('plus', 'Thêm 5 dòng', () => more(5)), U.btn('close', 'Đóng', () => box.close()))), { width: '900px' });
    go(0, 0);
  };

  /* popup sửa một kỳ sale; không truyền sale thì mở popup thêm */
  S.editSale = (opt) => {
    const { sale, edits, write } = opt;
    if (!sale) return S.addSales(opt);
    const U = SD.u;
    const h = U.h;
    const form = { name: sale.name, from: sale.from, to: sale.to, p: (sale.p || []).slice(), m: sale.m || '' };
    const monthSlot = h('div');
    const drawMonth = () => monthSlot.replaceChildren(monthSelect(form.m, form.from && form.to ? S.monthOf(form.from, form.to) : '', (v) => { form.m = v; }));
    drawMonth();
    const { name, from, to } = fields(form, drawMonth);
    const slot = h('div');
    const drawSlot = () => slot.replaceChildren(S.promoField({ edits, picked: form.p, write, onPick: (p) => { form.p = p; drawSlot(); } }));
    drawSlot();
    const save = async () => {
      const wrong = S.error(form, S.list(edits()), sale.id);
      if (wrong) return U.toast(wrong);
      if (!confirm(`Sửa kỳ sale "${sale.name}"? Đơn đang chọn kỳ này đổi theo.`)) return undefined;
      if (await write(S.saveChanges(sale.id, form), `Đã sửa kỳ sale ${form.name.trim()}`)) box.close();
      return undefined;
    };
    const remove = async () => {
      if (!confirm(`Xóa kỳ sale "${sale.name}"? Đơn đang chọn kỳ này thành chưa chọn, trên mọi máy. Chương trình vẫn còn trong danh mục. Ngay sau đó có thể Hoàn tác.`)) return;
      if (await write(S.removeChanges(sale.id), `Đã xóa kỳ sale ${sale.name}`)) box.close();
    };
    const box = U.modal('Sửa kỳ sale', h('div', null,
      U.formRow('Tên kỳ sale', name, true),
      U.formRow('Từ ngày', from, true),
      U.formRow('Đến ngày', to, true),
      U.formRow('Tháng', monthSlot),
      h('div', { class: 'frow' }, h('span', null, 'Chương trình'), slot),
      h('div', { class: 'mfoot' }, U.btn('check', 'Lưu', save, 'pri'), U.btn('trash', 'Xóa', remove, 'danger'), U.btn('close', 'Đóng', () => box.close()))), { width: '520px' });
    name.focus();
    return undefined;
  };
})();
