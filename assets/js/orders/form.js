/* Popup thêm / sửa / nhân bản đơn hàng. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = (SD.orders = SD.orders || {});

  /* mã SKU → { name, price, unitName }: từ danh sách hàng hóa, thiếu thì lấy từ đơn đã bán */
  function skuMap(catalog, sold) {
    const map = new Map();
    for (const o of sold) for (const l of o.lines) map.set(l.sku, { name: l.name, price: l.price, unitName: l.unitName });
    for (const p of Object.values((catalog && catalog.items) || {})) {
      if (!p.variants.length) map.set(p.sku, { name: p.name, price: p.price, unitName: p.unit });
      for (const v of p.variants) map.set(v.sku, { name: SD.products.variantName(p, v), price: v.price, unitName: p.unit });
    }
    return map;
  }

  /* open({ title, order, catalog, sold, channels, statuses, onSave(đơn, 'save'|'copy'|'new') }) */
  NS.form = ({ title, order, catalog, sold, channels, statuses, onSave }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const o = JSON.parse(JSON.stringify(order));
    const map = skuMap(catalog, sold);
    const modal = U.editModal(title);
    const { touch } = modal;
    const num = U.numOr;
    const newLine = () => ({ sku: '', name: '', unitName: '', q: 1, price: 0, disc: 0 });
    if (!o.lines.length) o.lines.push(newLine());

    const text = (k, list) => h('input', { class: 'inp', type: 'text', value: o[k] || '', list: list || null, oninput: (e) => { o[k] = e.target.value; touch(); } });
    const money = (k) => h('input', { class: 'inp', type: 'number', min: '0', inputmode: 'numeric', value: o[k] || 0, oninput: (e) => { o[k] = e.target.value === '' ? 0 : Number(e.target.value); touch(); showTotal(); } });
    const pick = (k, values) => V.select([...new Set([o[k], ...values].filter(Boolean))].map((v) => [v, v]), o[k], (v) => { o[k] = v; touch(); });

    const total = h('b', null, '');
    const showTotal = () => { total.textContent = U.vnd(o.lines.reduce((a, l) => a + (l.price * l.q - l.disc || 0), 0) - (o.voucher || 0)) + ' đ'; };

    const rows = h('tbody');
    function drawLines(focus) {
      rows.replaceChildren(...o.lines.map((l, i) => {
        const sum = h('td', { class: 'num' });
        const show = () => { sum.textContent = Number.isFinite(l.price * l.q - l.disc) ? U.vnd(l.price * l.q - l.disc) : ''; showTotal(); };
        const cell = (k, attrs) => h('input', Object.assign({ class: 'inp', type: 'text', value: l[k] === undefined ? '' : l[k], oninput: (e) => { l[k] = e.target.value; touch(); } }, attrs));
        const n = (k) => cell(k, { type: 'number', min: '0', inputmode: 'numeric', oninput: (e) => { l[k] = num(e.target.value); touch(); show(); } });
        const sku = cell('sku', {
          list: 'of-sku',
          onchange: (e) => {
            l.sku = e.target.value.trim(); touch();
            const found = map.get(l.sku);
            if (found) { Object.assign(l, { name: found.name, price: found.price, unitName: found.unitName || '' }); drawLines(i); }
          },
        });
        if (focus === i) setTimeout(() => sku.focus(), 0);
        show();
        return h('tr', null,
          h('td', null, i + 1), h('td', null, sku), h('td', null, cell('name')), h('td', null, cell('unitName')),
          h('td', null, n('q')), h('td', null, n('price')), h('td', null, n('disc')), sum,
          h('td', null, h('button', { class: 'btn danger', title: 'Bỏ dòng này', 'aria-label': 'Bỏ dòng này', onclick: () => { if ((l.sku || l.name) && !confirm(`Bỏ dòng ${l.sku || l.name} khỏi đơn? Bấm "Hủy bỏ" ở popup để lấy lại bản đã lưu.`)) return; o.lines.splice(i, 1); touch(); drawLines(); showTotal(); } }, U.ico('trash'))));
      }));
    }

    const save = (mode) => {
      o.lines.forEach((l) => { l.sku = String(l.sku).trim(); l.name = String(l.name).trim(); });
      if (!o.t) return U.toast('Chưa chọn ngày tạo đơn.');
      if (!o.lines.length) return U.toast('Đơn phải có ít nhất một dòng hàng.');
      if (o.lines.some((l) => !l.sku || !l.name)) return U.toast('Mỗi dòng cần mã SKU và tên hàng hóa.');
      if (o.lines.some((l) => ![l.q, l.price, l.disc].every((v) => Number.isFinite(v) && v >= 0))) return U.toast('Số lượng, đơn giá, khuyến mại phải là số từ 0 trở lên.');
      if (o.lines.some((l) => l.disc > l.price * l.q)) return U.toast('Khuyến mại đang lớn hơn tiền hàng.');
      if (!confirm('Lưu đơn hàng này?')) return undefined;
      modal.close();
      return onSave(o, mode);
    };

    drawLines();
    const body = h('div', null,
      h('datalist', { id: 'of-sku' }, [...map].map(([sku, x]) => h('option', { value: sku }, x.name))),
      h('datalist', { id: 'of-ch' }, channels.map((c) => h('option', { value: c }))),
      h('div', { class: 'fsec' }, 'Thông tin đơn'),
      h('div', { class: 'binfo' },
        h('div', null,
          U.formRow('Khách hàng', text('cust')),
          U.formRow('Điện thoại', text('tel')),
          U.formRow('Địa chỉ', text('addr')),
          U.formRow('Ghi chú', h('textarea', { class: 'inp', oninput: (e) => { o.note = e.target.value; touch(); } }, o.note || '')),
          U.formRow('Thu ngân', text('by')),
          U.formRow('NV bán hàng', text('seller'))),
        h('div', null,
          U.formRow('Ngày tạo đơn', h('div', { class: 'dtime' },
            V.dateInput(o.t.slice(0, 10), (v) => { o.t = v + o.t.slice(10); touch(); }),
            h('input', { class: 'inp', type: 'time', 'aria-label': 'Giờ tạo đơn', value: o.t.slice(11, 16), onchange: (e) => { if (e.target.value) { o.t = o.t.slice(0, 10) + 'T' + e.target.value; touch(); } } })), true),
          U.formRow('Ngày giao hàng', V.dateInput(o.ship || '', (v) => { o.ship = v; touch(); }, { clearable: true })),
          U.formRow('Trạng thái', pick('st', statuses)),
          U.formRow('Kênh bán hàng', text('ch', 'of-ch')),
          U.formRow('Đối tác giao hàng', text('partner')),
          U.formRow('Phí giao hàng', money('fee')),
          U.formRow('Khách đã trả', money('paid')),
          U.formRow('Thu hộ', h('input', { type: 'checkbox', checked: !!o.cod, onchange: (e) => { o.cod = e.target.checked; touch(); } })))),
      h('div', { class: 'fsec' }, 'Hàng hóa'),
      U.sheet.table(['STT', 'Mã SKU', 'Tên hàng hóa', 'ĐVT', 'Số lượng', 'Đơn giá', 'Tiền KM', 'Thành tiền', ''].map((x) => [x]), rows, null, 'vt'),
      h('div', { style: { marginTop: '8px' } }, U.btn('plus', 'Thêm dòng', () => { o.lines.push(newLine()); touch(); drawLines(o.lines.length - 1); })),
      h('div', { class: 'binfo', style: { marginTop: '14px' } }, U.formRow('Giảm giá trên phiếu', money('voucher')), U.formRow('Tổng thanh toán', total)),
      U.saveFoot({ save, leave: modal.leave }));
    showTotal();
    modal.open(body);
  };
})();
