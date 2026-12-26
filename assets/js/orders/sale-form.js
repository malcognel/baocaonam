/* Popup khai kỳ sale (thêm nhiều kỳ một lượt, sửa một kỳ) và khai chương trình khuyến mãi. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const S = NS.sales;

  /* ba ô của một kỳ: tên và hai ngày, ghi thẳng vào form */
  const fields = (form) => {
    const h = SD.u.h;
    const name = h('input', { class: 'inp', type: 'text', maxlength: '40', value: form.name, placeholder: 'Ví dụ: Sale 12.12', 'aria-label': 'Tên kỳ sale', oninput: (e) => { form.name = e.target.value; } });
    const day = (k, label) => SD.vc.dateInput(form[k], (v) => { form[k] = v; }, { 'aria-label': label });
    return { name, from: day('from', 'Từ ngày'), to: day('to', 'Đến ngày') };
  };

  /* popup thêm kỳ sale: bảng gõ như Excel, dán khối ô từ Excel được, Enter xuống dòng.
     date: ngày của đơn đang mở, điền sẵn dòng đầu. onSaved(mã, kỳ): kỳ vừa thêm chứa ngày đó, không có thì kỳ đầu */
  S.addSales = ({ date, edits, write, onSaved }) => {
    const U = SD.u;
    const h = U.h;
    const COLS = [['Tên kỳ sale', 'Sale 12.12'], ['Từ ngày', '12/12'], ['Đến ngày', '12/12']];
    let rows = Array.from({ length: 5 }, () => ['', '', '']);
    if (date) rows[0] = ['', U.dateVN(date), U.dateVN(date)];
    const box1 = h('div', { class: 'salegrid' });
    const at = (r, c) => box1.querySelector(`input[data-at="${r}-${c}"]`);
    const go = (r, c) => { const el = at(r, c); if (el) { el.focus(); el.select(); } };
    const more = (n) => { for (let i = 0; i < n; i += 1) rows.push(['', '', '']); draw(); };
    /* ô ngày đọc được thì hiện đủ ngày/tháng/năm để thấy đúng năm */
    const full = (v, c) => { const d = c && S.parseDate(v, SD.periods.today()); return d ? U.dateVN(d) : v; };
    function cell(r, c) {
      const input = h('input', {
        type: 'text', value: rows[r][c], placeholder: r ? '' : COLS[c][1], maxlength: c ? '10' : '40', inputmode: c ? 'numeric' : null,
        'data-at': `${r}-${c}`, 'aria-label': `${COLS[c][0]} dòng ${r + 1}`,
        oninput: (e) => { rows[r][c] = e.target.value; },
        onchange: (e) => { rows[r][c] = full(e.target.value, c); e.target.value = rows[r][c]; },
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
          rows = S.paste(rows, text, r, c).map((row) => row.map(full));
          draw();
          go(r, c);
        },
      });
      if (!c) return h('td', null, input);
      /* ô ngày: gõ tay hoặc bấm nút lịch */
      const pick = h('button', {
        type: 'button', class: 'dopen', tabindex: '-1', title: 'Chọn ngày trên lịch', 'aria-label': `Lịch ${COLS[c][0]} dòng ${r + 1}`,
        onclick: () => U.datePicker(pick, { value: S.parseDate(rows[r][c], SD.periods.today()), onPick: (v) => { rows[r][c] = U.dateVN(v); input.value = rows[r][c]; } }),
      }, U.ico('calendar'));
      return h('td', null, h('span', { class: 'dcell' }, input, pick));
    }
    const undo = U.undoStack();
    const blank = (row) => row.every((v) => !String(v).trim());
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
      rows.splice(r + 1, 0, rows[r].slice());
      draw();
      go(r + 1, 0);
    }
    const act = (icon, label, fn) => h('button', { type: 'button', class: 'dopen', tabindex: '-1', title: label, 'aria-label': label, onclick: fn }, U.ico(icon));
    function draw() {
      box1.replaceChildren(U.sheet.table([['#'], ...COLS.map((x) => [x[0]]), ['']], rows.map((row, r) => h('tr', null,
        h('td', { class: 'mute' }, String(r + 1)),
        COLS.map((x, c) => cell(r, c)),
        h('td', { class: 'ract' }, act('copy', `Nhân bản dòng ${r + 1}`, () => copy(r)), act('trash', `Xóa dòng ${r + 1}`, () => drop(r)))))));
    }
    const save = async () => {
      const typed = S.gridForms(rows, SD.periods.today());
      const made = typed.error ? typed : S.batch(typed.forms, S.list(edits()), S.newId);
      if (made.error) return U.toast(made.error, 6000);
      const names = made.added.map((x) => x.name).join(', ');
      const what = made.added.length === 1 ? `kỳ sale ${names}` : `${made.added.length} kỳ sale: ${names}`;
      if (!confirm(`Thêm ${made.added.length} kỳ sale?\n` + made.added.map((x) => `${x.name}: ${U.dateVN(x.from)} – ${U.dateVN(x.to)}`).join('\n'))) return undefined;
      if (!(await write(made.changes, `Đã thêm ${what}`))) return undefined;
      box.close();
      const hit = made.added.find((x) => date && x.from <= date && date <= x.to) || made.added[0];
      if (onSaved) await onSaved(hit.id, hit);
      return undefined;
    };
    draw();
    const box = U.modal('Thêm kỳ sale', h('div', null,
      h('div', { class: 'hint' }, 'Gõ thẳng vào ô, hoặc chép 3 cột từ Excel rồi dán. Ngày gõ kiểu 12/12 hoặc bấm hình lịch; bỏ trống Đến ngày là kỳ một ngày.'),
      box1,
      undo.el,
      h('div', { class: 'mfoot' }, U.btn('check', 'Lưu', save, 'pri'), U.btn('plus', 'Thêm 5 dòng', () => more(5)), U.btn('close', 'Đóng', () => box.close()))), { width: '640px' });
    go(0, 0);
  };

  /* popup sửa một kỳ sale; không truyền sale thì mở popup thêm */
  S.editSale = (opt) => {
    const { sale, edits, write } = opt;
    if (!sale) return S.addSales(opt);
    const U = SD.u;
    const h = U.h;
    const form = { name: sale.name, from: sale.from, to: sale.to };
    const { name, from, to } = fields(form);
    const save = async () => {
      const wrong = S.error(form, S.list(edits()), sale.id);
      if (wrong) return U.toast(wrong);
      if (!confirm(`Sửa kỳ sale "${sale.name}"? Đơn đang chọn kỳ này đổi theo.`)) return undefined;
      if (await write(S.saveChanges(sale.id, form), `Đã sửa kỳ sale ${form.name.trim()}`)) box.close();
      return undefined;
    };
    const remove = async () => {
      if (!confirm(`Xóa kỳ sale "${sale.name}" và các chương trình của nó? Đơn đang chọn kỳ này thành chưa chọn, trên mọi máy. Ngay sau đó có thể Hoàn tác.`)) return;
      if (await write(S.removeChanges(sale.id), `Đã xóa kỳ sale ${sale.name}`)) box.close();
    };
    const box = U.modal('Sửa kỳ sale', h('div', null,
      U.formRow('Tên kỳ sale', name, true),
      U.formRow('Từ ngày', from, true),
      U.formRow('Đến ngày', to, true),
      h('div', { class: 'mfoot' }, U.btn('check', 'Lưu', save, 'pri'), U.btn('trash', 'Xóa', remove, 'danger'), U.btn('close', 'Đóng', () => box.close()))), { width: '520px' });
    name.focus();
    return undefined;
  };

  /* popup thêm, sửa một chương trình trong kỳ sale */
  S.editPromo = ({ sale, promo, edits, write }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const HINT = { pct: 'Ví dụ: 10%', amt: 'Ví dụ: 50.000đ', multi: 'Ví dụ: mua 2 giảm 15%', gift: 'Ví dụ: tặng 1 vỏ gối', ship: 'Ví dụ: tối đa 30.000đ' };
    const form = Object.assign({ name: '', kind: 'pct', value: '', note: '' }, promo);
    const input = (k, max, placeholder) => h('input', { class: 'inp', type: 'text', maxlength: max, value: form[k], placeholder, oninput: (e) => { form[k] = e.target.value; } });
    const name = input('name', '60', 'Ví dụ: Giảm 10% toàn bộ gối');
    const value = input('value', '40', HINT[form.kind]);
    const save = async () => {
      const wrong = S.promoError(form, S.promos(edits(), sale.id), promo && promo.id);
      if (wrong) return U.toast(wrong);
      const label = form.name.trim();
      if (!confirm(`${promo ? 'Sửa' : 'Thêm'} chương trình "${label}" của kỳ ${sale.name}?`)) return undefined;
      if (await write(S.savePromo(promo ? promo.id : S.newId(), sale.id, form), `${promo ? 'Đã sửa' : 'Đã thêm'} chương trình ${label}`)) box.close();
      return undefined;
    };
    const remove = async () => {
      if (!confirm(`Xóa chương trình "${promo.name}"? Đơn đang chọn chương trình này bỏ chọn, trên mọi máy. Ngay sau đó có thể Hoàn tác.`)) return;
      if (await write(S.removePromo(promo.id), `Đã xóa chương trình ${promo.name}`)) box.close();
    };
    const box = U.modal(`${promo ? 'Sửa' : 'Thêm'} chương trình · ${sale.name}`, h('div', null,
      U.formRow('Tên chương trình', name, true),
      U.formRow('Loại', V.select(Object.entries(NS.discount.KINDS), form.kind, (v) => { form.kind = v; value.placeholder = HINT[v]; }), true),
      U.formRow('Mức', value),
      U.formRow('Điều kiện', input('note', '200', 'Ví dụ: đơn từ 500.000đ')),
      h('div', { class: 'mfoot' }, U.btn('check', 'Lưu', save, 'pri'),
        promo ? U.btn('trash', 'Xóa', remove, 'danger') : null, U.btn('close', 'Đóng', () => box.close()))), { width: '520px' });
    name.focus();
  };
})();
