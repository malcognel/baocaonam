/* Ô "loại giảm giá + số tiền" trong popup đơn hàng, cho một dòng hàng và cho giảm trên phiếu. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;

  /* kind/setKind: loại đang chọn ('' = tự nhận); base(): số gốc để tính; amount/setAmount: tiền giảm */
  function control({ label, kinds, kind, setKind, guess, base, amount, setAmount, touch, onChange }) {
    const U = SD.u;
    const h = U.h;
    const D = NS.discount;
    let pct = D.pctOf(amount(), base());
    const auto = h('option', { value: '' }, 'Tự nhận');
    const select = h('select', { class: 'sel', 'aria-label': 'Loại ' + label, onchange: (e) => { setKind(e.target.value || undefined); pct = D.pctOf(amount(), base()) || 0; draw(); touch(); onChange(); } },
      auto, kinds.map((k) => h('option', { value: k }, D.KINDS[k])));
    select.value = kind() || '';
    const box = h('span', { class: 'dval' });
    const note = h('small', { class: 'mute' });

    function draw() {
      const mode = kind();
      const attrs = { class: 'inp', type: 'number', min: '0', inputmode: 'numeric' };
      if (mode === 'pct') {
        box.replaceChildren(h('input', Object.assign(attrs, { max: '100', value: pct, 'aria-label': label + ' (%)', oninput: (e) => { pct = U.numOr(e.target.value); touch(); onChange(); } })), h('b', null, '%'), note);
      } else {
        const value = amount();
        box.replaceChildren(h('input', Object.assign(attrs, { value: Number.isFinite(value) ? value : '', 'aria-label': label, disabled: mode === 'gift', oninput: (e) => { setAmount(e.target.value === '' ? 0 : Number(e.target.value)); touch(); onChange(); } })));
      }
    }
    /* gọi trước khi cộng tiền: loại % và tặng kèm tính lại theo số gốc mới */
    function sync() {
      const mode = kind();
      if (mode === 'gift') { setAmount(base()); const input = box.querySelector('input'); if (input) input.value = base(); }
      if (mode === 'pct') { setAmount(D.fromPct(base(), pct)); note.textContent = Number.isFinite(amount()) ? `= ${U.vnd(amount())} đ` : ''; }
      const found = guess();
      auto.textContent = found ? `Tự nhận: ${D.KINDS[found]}` : 'Tự nhận';
    }
    draw();
    return { select, box, sync };
  }

  NS.lineDiscount = (l, { touch, onChange }) => control({
    label: 'Tiền KM', kinds: NS.discount.LINE, kind: () => l.dk, setKind: (v) => { l.dk = v; },
    guess: () => NS.discount.guessLine(l), base: () => l.price * l.q, amount: () => l.disc, setAmount: (v) => { l.disc = v; }, touch, onChange,
  });

  /* sum(): tổng thành tiền các dòng */
  NS.voucherDiscount = (o, { sum, touch, onChange }) => control({
    label: 'Giảm giá trên phiếu', kinds: NS.discount.VOUCHER, kind: () => o.vk, setKind: (v) => { o.vk = v; },
    guess: () => NS.discount.guessVoucher(o.voucher, sum()), base: sum, amount: () => o.voucher || 0, setAmount: (v) => { o.voucher = v; }, touch, onChange,
  });
})();
