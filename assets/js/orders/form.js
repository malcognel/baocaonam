/* Popup thêm / sửa / nhân bản đơn hàng. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = (SD.orders = SD.orders || {});

  /* open({ title, key (null = đơn mới), order, catalog, sold, channels, statuses, warn (câu thêm vào hộp xác nhận),
     tags: { ids, list(), pick(ids, chọn xong, vẽ lại) }, sale: { id, p, options(ngày, mã kỳ), chips(mã kỳ, Set đã chọn, báo đổi), warn(mã kỳ, ngày) }, onSave(đơn, 'save'|'copy'|'new', mã tag, { id, p }) }) */
  NS.form = ({ title, key, order, catalog, sold, channels, statuses, warn, tags, sale, onSave }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const o = JSON.parse(JSON.stringify(order));
    const O = NS.options;
    const map = O.skuMap(catalog, sold, (p, v) => SD.products.variantName(p, v));
    const people = O.customers(sold);
    const goods = [...map].map(([sku, x]) => ({ value: sku, sub: `${x.name} · ${U.vnd(x.price)}` }));
    const names = [...map].map(([sku, x]) => ({ value: x.name, sub: `${sku} · ${U.vnd(x.price)}`, sku }));
    const units = [...new Set([...map.values()].map((x) => x.unitName).filter(Boolean))];
    const modal = U.editModal(title);
    const { touch } = modal;
    const num = U.numOr;
    const newLine = () => ({ sku: '', name: '', unitName: '', q: 1, price: 0, disc: 0 });
    if (!o.lines.length) o.lines.push(newLine());

    /* ô chọn có tìm kiếm cho một ô của đơn; vẫn gõ được giá trị mới. onPick: điền thêm ô liên quan */
    const inputs = {};
    const choose = (k, options, onPick) => (inputs[k] = U.combo({ value: o[k], options, onType: (v) => { o[k] = v; touch(); if (k === 'tel') buyer.sync(); }, onPick }));
    const fill = (values) => { Object.entries(values).forEach(([k, v]) => { if (v) { o[k] = v; inputs[k].input.value = v; } }); buyer.sync(); };
    const money = (k) => h('input', { class: 'inp', type: 'number', min: '0', inputmode: 'numeric', value: o[k] || 0, oninput: (e) => { o[k] = e.target.value === '' ? 0 : Number(e.target.value); touch(); showTotal(); } });
    const pick = (k, values) => V.select([...new Set([o[k], ...values].filter(Boolean))].map((v) => [v, v]), o[k], (v) => { o[k] = v; touch(); });

    const total = h('b', null, '');
    const goodsSum = () => o.lines.reduce((a, l) => a + (l.price * l.q - l.disc || 0), 0);
    const showTotal = () => { voucher.sync(); total.textContent = U.vnd(goodsSum() - (o.voucher || 0) + (o.other || 0)) + ' đ'; };
    const voucher = NS.voucherDiscount(o, { sum: goodsSum, touch, onChange: () => showTotal() });

    /* tag: cùng ô và cùng popup với cột Tag, chỉ ghi khi lưu đơn */
    let tagIds = [...tags.ids];
    const tagBox = h('div');
    const tagged = () => tags.list().filter((t) => tagIds.includes(t.id));
    const drawTags = () => tagBox.replaceChildren(NS.tags.cell(tagged(), () => tags.pick(tagIds, (ids) => { tagIds = ids; touch(); drawTags(); }, drawTags)));
    drawTags();

    const buyer = NS.customerField(o, { key, touch });

    /* kỳ sale: danh sách theo tháng của ngày tạo đơn, đổi ngày thì vẽ lại */
    let saleId = sale.id;
    const picked = new Set(sale.p);
    const saleBox = h('div');
    const promoBox = h('div');
    const drawPromo = () => promoBox.replaceChildren(sale.chips(saleId, picked, touch));
    const drawSale = () => {
      saleBox.replaceChildren(V.select(sale.options(o.t.slice(0, 10), saleId), saleId, (v) => { saleId = v; picked.clear(); touch(); drawPromo(); }));
      drawPromo();
    };
    drawSale();

    const rows = h('tbody');
    const undo = U.undoStack();
    function dropLine(l, i) {
      const what = l.sku || l.name || `số ${i + 1}`;
      if (!confirm(`Bỏ dòng ${what} khỏi đơn? Ngay sau đó có thể Hoàn tác.`)) return;
      const redraw = () => { touch(); drawLines(); showTotal(); };
      o.lines.splice(i, 1); redraw();
      undo.push(`Đã bỏ dòng ${what}`, () => { o.lines.splice(i, 0, l); redraw(); });
    }
    function drawLines(focus) {
      rows.replaceChildren(...o.lines.map((l, i) => {
        const sum = h('td', { class: 'num' });
        let off = null;
        const show = () => { off.sync(); sum.textContent = Number.isFinite(l.price * l.q - l.disc) ? U.vnd(l.price * l.q - l.disc) : ''; showTotal(); };
        const n = (k) => h('input', { class: 'inp', type: 'number', min: '0', inputmode: 'numeric', value: l[k] === undefined ? '' : l[k], oninput: (e) => { l[k] = num(e.target.value); touch(); show(); } });
        /* chọn hoặc gõ đúng mã đã có thì tự điền tên, đơn vị, giá */
        const take = (code) => {
          l.sku = String(code).trim(); touch();
          const found = map.get(l.sku);
          if (found) { Object.assign(l, { name: found.name, price: found.price, unitName: found.unitName || '' }); drawLines(i); }
        };
        const goodsBox = (k, label, options, onPick, onChange) => U.combo({ value: l[k], options, label, onType: (v) => { l[k] = v; touch(); }, onPick, onChange });
        const sku = goodsBox('sku', 'Mã SKU', goods, (x) => take(x.value), take);
        const name = goodsBox('name', 'Tên hàng hóa', names, (x) => take(x.sku));
        const unit = goodsBox('unitName', 'ĐVT', units);
        if (focus === i) setTimeout(() => sku.input.focus(), 0);
        off = NS.lineDiscount(l, { touch, onChange: show });
        show();
        return h('tr', null,
          h('td', null, i + 1), h('td', null, sku), h('td', null, name), h('td', null, unit),
          h('td', null, n('q')), h('td', null, n('price')), h('td', null, off.select), h('td', null, off.box), sum,
          h('td', null, h('button', { class: 'btn danger', title: 'Bỏ dòng này', 'aria-label': 'Bỏ dòng này', onclick: () => dropLine(l, i) }, U.ico('trash'))));
      }));
    }

    const save = (mode) => {
      o.lines.forEach((l) => { l.sku = String(l.sku).trim(); l.name = String(l.name).trim(); });
      if (!o.t) return U.toast('Chưa chọn ngày tạo đơn.');
      if (!o.lines.length) return U.toast('Đơn phải có ít nhất một dòng hàng.');
      if (o.lines.some((l) => !l.sku || !l.name)) return U.toast('Mỗi dòng cần mã SKU và tên hàng hóa.');
      if (o.lines.some((l) => ![l.q, l.price, l.disc].every((v) => Number.isFinite(v) && v >= 0))) return U.toast('Số lượng, đơn giá, khuyến mại phải là số từ 0 trở lên.');
      if (o.lines.some((l) => l.disc > l.price * l.q)) return U.toast('Khuyến mại đang lớn hơn tiền hàng.');
      if (!(o.voucher >= 0) || !((o.shipOff || 0) >= 0)) return U.toast('Giảm giá phải là số từ 0 trở lên.');
      if (!((o.other || 0) >= 0)) return U.toast('Thu khác phải là số từ 0 trở lên.');
      if (!confirm(['Lưu đơn hàng này?', warn, sale.warn(saleId, o.t.slice(0, 10))].filter(Boolean).join(' '))) return undefined;
      modal.close();
      return onSave(o, mode, tagged().map((t) => t.id), { id: saleId, p: [...picked] });
    };

    drawLines();
    const body = h('div', null,
      h('div', { class: 'fsec' }, 'Thông tin đơn'),
      h('div', { class: 'binfo' },
        h('div', null,
          U.formRow('Khách hàng', choose('cust', people, (c) => fill({ tel: c.tel, addr: c.addr }))),
          U.formRow('Điện thoại', choose('tel', O.phones(people), (c) => fill({ cust: c.cust, addr: c.addr }))),
          h('div', { class: 'frow' }, h('span', null, 'Phân loại khách'), buyer.el),
          U.formRow('Địa chỉ', choose('addr', O.distinct(sold, 'addr'))),
          U.formRow('Ghi chú', h('textarea', { class: 'inp', oninput: (e) => { o.note = e.target.value; touch(); } }, o.note || '')),
          U.formRow('Thu ngân', choose('by', O.distinct(sold, 'by'))),
          U.formRow('NV bán hàng', choose('seller', O.distinct(sold, 'seller')))),
        h('div', null,
          U.formRow('Ngày tạo đơn', h('div', { class: 'dtime' },
            V.dateInput(o.t.slice(0, 10), (v) => { o.t = v + o.t.slice(10); touch(); buyer.sync(); drawSale(); }),
            h('input', { class: 'inp', type: 'text', inputmode: 'numeric', placeholder: 'giờ:phút', 'aria-label': 'Giờ tạo đơn', value: o.t.slice(11, 16), onchange: (e) => { const t = SD.time.readTime(e.target.value); if (t) { o.t = o.t.slice(0, 10) + 'T' + t; touch(); buyer.sync(); } e.target.value = o.t.slice(11, 16); } })), true),
          U.formRow('Ngày giao hàng', V.dateInput(o.ship || '', (v) => { o.ship = v; touch(); }, { clearable: true })),
          U.formRow('Trạng thái', pick('st', statuses)),
          h('div', { class: 'frow' }, h('span', null, 'Kỳ sale'), saleBox),
          h('div', { class: 'frow' }, h('span', null, 'Chương trình KM'), promoBox),
          h('div', { class: 'frow' }, h('span', null, 'Tag'), tagBox),
          U.formRow('Kênh bán hàng', choose('ch', channels)),
          U.formRow('Đối tác giao hàng', choose('partner', O.distinct(sold, 'partner'))),
          U.formRow('Phí giao hàng', money('fee')),
          U.formRow('Khách đã trả', money('paid')),
          U.formRow('Thu hộ', h('input', { type: 'checkbox', checked: !!o.cod, onchange: (e) => { o.cod = e.target.checked; touch(); } })))),
      h('div', { class: 'fsec' }, 'Hàng hóa'),
      undo.el,
      U.sheet.table(['STT', 'Mã SKU', 'Tên hàng hóa', 'ĐVT', 'Số lượng', 'Đơn giá', 'Loại KM', 'Tiền KM', 'Thành tiền', ''].map((x) => [x]), rows, null, 'vt ol'),
      h('div', { style: { marginTop: '8px' } }, U.btn('plus', 'Thêm dòng', () => { o.lines.push(newLine()); touch(); drawLines(o.lines.length - 1); })),
      h('div', { class: 'binfo', style: { marginTop: '14px' } }, h('div', { class: 'frow' }, h('span', null, 'Giảm giá trên phiếu'), h('div', { class: 'dpair' }, voucher.select, voucher.box)), U.formRow('Thu khác', money('other')), U.formRow('Tổng thanh toán', total), U.formRow('Giảm phí giao hàng', money('shipOff'))),
      U.saveFoot({ save, leave: modal.leave }));
    showTotal();
    modal.open(body);
  };
})();
