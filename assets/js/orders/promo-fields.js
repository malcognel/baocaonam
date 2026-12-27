/* Phần riêng của từng hình thức khuyến mại và tab "Điều kiện áp dụng" trong popup chương trình. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const S = NS.sales;
  let group = 0; // tên riêng cho mỗi cụm ô tròn

  /* cụm ô tròn: options [[giá trị, nhãn]] */
  S.radios = (options, value, onPick) => {
    const h = SD.u.h;
    group += 1;
    const name = 'rd' + group;
    return h('div', { class: 'fradios' }, options.map(([v, label]) => h('label', null,
      h('input', { type: 'radio', name, checked: v === value, onchange: () => onPick(v) }), label)));
  };

  const BY = [['goods', 'Hàng hóa'], ['model', 'Mẫu mã'], ['group', 'Nhóm hàng hóa']];
  const UNIT = [['pct', 'Giảm theo phần trăm (%)'], ['amt', 'Giảm số tiền (đ)']];
  const goodsRow = () => ({ sku: '', name: '', unit: '' });
  const qtyRow = () => Object.assign(goodsRow(), { q: 1 });
  const tierRow = () => ({ from: '', to: '', off: '' });
  const filled = (rows) => (rows || []).some((r) => r.sku || r.name);

  /* ctx: { form, goods, touch, redraw } */
  function tools({ touch, redraw, goods }) {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const set = (obj, k) => (v) => { obj[k] = v; touch(); redraw(); };
    const num = (obj, k, label) => h('input', { class: 'inp', type: 'number', min: '0', inputmode: 'decimal', 'aria-label': label, value: obj[k], oninput: (e) => { obj[k] = e.target.value === '' ? '' : Number(e.target.value); touch(); } });
    const pick = (obj, k, options) => V.select(options, obj[k], set(obj, k));
    const lines = (rows, by, extra, blank, qLabel, addLabel) => S.lineTable({ rows, blank, touch, addLabel, cols: S.goodsCols(goods, by, extra, qLabel) });
    /* đổi cách chọn hàng thì dòng cũ không dùng được nữa */
    const byRadios = (obj, options, keys) => S.radios(options, obj.by, (v) => {
      if (keys.some(([o, k]) => filled(o[k])) && !confirm('Đổi cách chọn sẽ bỏ các dòng hàng đã nhập. Đổi?')) return redraw();
      keys.forEach(([o, k]) => { o[k] = []; });
      return set(obj, 'by')(v);
    });
    const amount = (r) => U.formRow('Mức giảm', h('div', { class: 'dpair' }, pick(r, 'unit', UNIT), num(r, 'amount', 'Mức giảm')), true);
    return { U, h, set, num, pick, lines, byRadios, amount };
  }

  function tier(ctx, t) {
    const { h, U, pick, lines, byRadios, set } = t;
    const { touch, redraw } = ctx;
    const r = ctx.form.rule;
    const dropGroup = (i) => {
      if (!confirm(`Bỏ nhóm ${i + 1} cùng hàng hóa và mức giảm của nhóm? Ngay sau đó có thể Hoàn tác.`)) return;
      const [gone] = r.groups.splice(i, 1);
      touch(); redraw();
      ctx.keep(`Đã bỏ nhóm ${i + 1}`, () => { r.groups.splice(i, 0, gone); touch(); redraw(); });
    };
    const off = r.unit === 'amt' ? 'Giảm (đ)' : '% giảm giá';
    return [
      U.formRow('Loại giảm theo', pick(r, 'measure', [['qty', 'Số lượng hàng mua'], ['money', 'Giá trị hàng mua (đ)']])),
      U.formRow('Hình thức giảm', pick(r, 'unit', UNIT)),
      U.formRow('Tính trên', S.radios([['each', 'Từng hàng hóa trong nhóm khuyến mại'], ['all', 'Tất cả hàng hóa trong nhóm khuyến mại']], r.each, set(r, 'each'))),
      U.formRow('Giảm giá theo', byRadios(r, BY, r.groups.map((g) => [g, 'rows']))),
      r.groups.map((g, i) => h('div', { class: 'pgroup' },
        h('div', { class: 'pgroup-head' }, h('b', null, `Nhóm ${i + 1}`), r.groups.length > 1 ? U.btn('trash', 'Bỏ nhóm', () => dropGroup(i), 'danger') : null),
        lines(g.rows, r.by, [], goodsRow),
        S.lineTable({ rows: g.tiers, blank: tierRow, copy: true, touch, addLabel: 'Thêm mức', cols: [{ k: 'from', label: 'Từ', num: true }, { k: 'to', label: 'Đến', num: true }, { k: 'off', label: off, num: true }] }))),
      h('div', null, U.btn('plus', 'Thêm nhóm', () => { r.groups.push({ rows: [], tiers: [tierRow()] }); touch(); redraw(); })),
    ];
  }

  function bxgy(ctx, t) {
    const { h, U, set, num, lines, byRadios } = t;
    const r = ctx.form.rule;
    return [
      U.formRow('Kiểu tặng', S.radios([['same', 'Tặng hàng hóa cụ thể'], ['cheapest', 'Tặng hàng hóa rẻ nhất']], r.mode, set(r, 'mode'))),
      U.formRow('Mua theo', byRadios(r, BY, [[r, 'buy']])),
      h('div', { class: 'fsec' }, 'Điều kiện mua: mua một trong những hàng hóa sau'),
      lines(r.buy, r.by, ['q'], qtyRow),
      h('div', { class: 'fsec' }, 'Hàng được tặng'),
      r.mode === 'cheapest' ? U.formRow('Số lượng tặng', num(r, 'n', 'Số lượng tặng'), true)
        : [S.radios([['one', 'Tặng một trong danh sách'], ['all', 'Tặng tất cả']], r.pick, set(r, 'pick')), lines(r.give, 'goods', ['q'], qtyRow, 'SL tặng')],
    ];
  }

  /* phần khai của hình thức đang chọn */
  S.promoRule = (ctx) => {
    const t = tools(ctx);
    const { h, U, set, lines, byRadios, amount } = t;
    const r = ctx.form.rule;
    const type = ctx.form.type;
    let body;
    if (type === 'bill') {
      body = [amount(r), U.formRow('Phạm vi áp dụng', S.radios([['unpromoted', 'Chỉ hàng hóa chưa áp dụng khuyến mại'], ['all', 'Tất cả hàng hóa trong hóa đơn']], r.scope, set(r, 'scope')))];
    } else if (type === 'item') {
      body = [amount(r), U.formRow('Giảm giá theo', byRadios(r, [BY[2], BY[0]], [[r, 'rows']])), lines(r.rows, r.by, [], goodsRow)];
    } else if (type === 'gift') {
      body = [S.radios([['one', 'Tặng một trong danh sách'], ['all', 'Tặng tất cả']], r.pick, set(r, 'pick')), lines(r.rows, 'goods', ['price', 'q'], qtyRow)];
    } else if (type === 'tier') body = tier(ctx, t);
    else body = bxgy(ctx, t);
    return h('div', null, h('div', { class: 'fsec' }, S.TYPES[type]), body);
  };

  /* tab "Điều kiện áp dụng" của giảm giá hóa đơn, giảm giá hàng hóa, tặng hàng hóa */
  S.promoCond = (ctx) => {
    const { h, U, set, num, lines } = tools(ctx);
    const c = ctx.form.cond;
    return h('div', null,
      h('div', { class: 'fsec' }, 'Điều kiện áp dụng'),
      S.radios([['none', 'Không yêu cầu điều kiện'], ['total', 'Tổng tiền hàng đạt mức'], ['qty', 'Yêu cầu số lượng hàng cụ thể']], c.mode, set(c, 'mode')),
      c.mode === 'total' ? U.formRow('Tổng tiền hàng từ (đ)', num(c, 'min', 'Tổng tiền hàng từ'), true) : null,
      c.mode === 'none' ? null : U.formRow('Tính trên', S.radios([['all', 'Tất cả hàng hóa'], ['unpromoted', 'Hàng hóa chưa khuyến mại']], c.over, set(c, 'over'))),
      c.mode === 'qty' ? lines(c.rows, 'goods', ['q'], qtyRow, '≥ Số lượng') : null);
  };
})();
