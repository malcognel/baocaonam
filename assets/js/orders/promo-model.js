/* Chương trình khuyến mại 5 hình thức và thẻ voucher: kiểm lỗi, chữ hiển thị (không đụng giao diện; test ở tests/promo-model.test.mjs).
   Chương trình vẫn là 'promo:<mã>' trong store.edits, có thêm:
     type, who (tên nhóm khách; bỏ trống là tất cả), from, to, days [1 = Thứ 2 … 7 = Chủ nhật], t1, t2,
     stores [] (bỏ trống là toàn bộ chuỗi), auto, stopped (ngừng theo dõi), rule (phần riêng của hình thức), cond (điều kiện áp dụng)
   Voucher: 'voucher:<mã>' = { issuer, name, face, from, to, stores, note } */
(function (root) {
  'use strict';
  const NS = root.SD.orders;
  const S = NS.sales;
  const VOUCHER = 'voucher:';
  const TYPES = { bill: 'Giảm giá hóa đơn', item: 'Giảm giá hàng hóa', tier: 'Giảm giá theo mức', gift: 'Tặng hàng hóa', bxgy: 'Mua m tặng n' };
  /* chương trình khai kiểu cũ mở bằng hình thức gần nhất */
  const OLD = { pct: 'item', amt: 'item', multi: 'tier', gift: 'gift', ship: 'bill' };
  const typeOf = (p) => p.type || OLD[p.kind] || 'bill';
  const typeName = (p) => TYPES[p.type] || (NS.discount && NS.discount.KINDS[p.kind]) || '';
  const txt = (v) => String(v === undefined || v === null ? '' : v).trim();
  const off = (n, unit) => (unit === 'amt' ? `${Math.round(n).toLocaleString('vi-VN')}đ` : `${n}%`);

  const RULES = {
    bill: () => ({ unit: 'pct', amount: '', scope: 'unpromoted' }),
    item: () => ({ unit: 'pct', amount: '', by: 'goods', rows: [] }),
    tier: () => ({ measure: 'qty', unit: 'pct', each: 'each', by: 'goods', groups: [{ rows: [], tiers: [{ from: '', to: '', off: '' }] }] }),
    gift: () => ({ pick: 'one', rows: [] }),
    bxgy: () => ({ mode: 'same', by: 'goods', buy: [], pick: 'one', give: [], n: 1 }),
  };
  const newCond = () => ({ mode: 'none', min: '', over: 'all', rows: [] });
  const hasCond = (type) => type === 'bill' || type === 'item' || type === 'gift';
  const named = (rows) => (rows || []).filter((r) => txt(r.sku) || txt(r.name));
  const sum = (rows) => named(rows).reduce((a, r) => a + (Number(r.q) || 0), 0);

  /* cột "Mức" và nhãn của chương trình */
  function valueText(f) {
    const r = f.rule || {};
    if (f.type === 'bill' || f.type === 'item') return Number(r.amount) > 0 ? off(Number(r.amount), r.unit) : '';
    if (f.type === 'tier') {
      const all = (r.groups || []).flatMap((g) => g.tiers).map((t) => Number(t.off)).filter((n) => n > 0);
      return all.length ? `đến ${off(Math.max(...all), r.unit)}` : '';
    }
    if (f.type === 'gift') return named(r.rows).length ? `tặng ${r.pick === 'all' ? sum(r.rows) : named(r.rows)[0].q || 1} món` : '';
    if (f.type === 'bxgy') {
      const m = sum(r.buy);
      const n = r.mode === 'cheapest' ? Number(r.n) || 0 : sum(r.give);
      return m && n ? `mua ${m} tặng ${n}` : '';
    }
    return txt(f.value);
  }

  const badRows = (rows, what) => {
    if (!named(rows).length) return `Chưa chọn hàng hóa ${what}.`;
    return named(rows).some((r) => r.q !== undefined && !(Number(r.q) > 0)) ? `Số lượng hàng ${what} phải lớn hơn 0.` : '';
  };
  const badOff = (n, unit) => (!(Number(n) > 0) ? 'Chưa nhập mức giảm lớn hơn 0.' : unit !== 'amt' && Number(n) > 100 ? 'Giảm theo % không quá 100.' : '');

  function badTiers(groups, unit) {
    for (let i = 0; i < groups.length; i += 1) {
      const g = groups[i];
      const at = groups.length > 1 ? `Nhóm ${i + 1}: ` : '';
      const rows = badRows(g.rows, 'áp dụng');
      if (rows) return at + rows;
      if (!g.tiers.length) return at + 'Chưa có mức giảm nào.';
      let last = 0;
      for (const t of g.tiers.slice().sort((a, b) => Number(a.from) - Number(b.from))) {
        if (!(Number(t.from) > 0)) return at + 'Mỗi mức cần "Từ" lớn hơn 0.';
        if (txt(t.to) && Number(t.to) < Number(t.from)) return at + '"Đến" đang nhỏ hơn "Từ".';
        if (Number(t.from) <= last) return at + 'Các mức đang chồng lên nhau.';
        const wrong = badOff(t.off, unit);
        if (wrong) return at + wrong;
        last = txt(t.to) ? Number(t.to) : Infinity;
      }
    }
    return '';
  }

  function badRule(type, r) {
    if (type === 'bill') return badOff(r.amount, r.unit);
    if (type === 'item') return badOff(r.amount, r.unit) || badRows(r.rows, 'được giảm');
    if (type === 'tier') return badTiers(r.groups, r.unit);
    if (type === 'gift') return badRows(r.rows, 'được tặng');
    const buy = badRows(r.buy, 'cần mua');
    if (buy) return buy;
    if (r.mode !== 'cheapest') return badRows(r.give, 'được tặng');
    return Number(r.n) > 0 ? '' : 'Chưa nhập số lượng được tặng.';
  }

  const badDates = (f) => (f.from && f.to && f.from > f.to ? 'Ngày bắt đầu đang sau ngày kết thúc.' : '');
  const badStores = (f) => (f.stores && !f.stores.length ? 'Chọn ít nhất một cửa hàng.' : '');
  const TIME = /^([01]?\d|2[0-3]):[0-5]\d$/;
  const hhmm = (v) => (TIME.test(txt(v)) ? txt(v).padStart(5, '0') : '');

  /* khai kiểu cũ (name, kind, value) chưa khai mức theo hình thức mới: giữ nguyên kiểu cũ */
  const untouched = (f) => !!f.kind && f.type === OLD[f.kind] && JSON.stringify(f.rule) === JSON.stringify(RULES[f.type]());

  /* lỗi phần khai của chương trình (tên đã kiểm ở promoError); chuỗi rỗng là được */
  function programError(f) {
    if (f.who === '') return 'Chưa nhập nhóm khách hàng.';
    const early = badDates(f) || badStores(f);
    if (early) return early;
    for (const k of ['t1', 't2']) if (txt(f[k]) && !hhmm(f[k])) return `Giờ "${f[k]}" chưa đúng. Gõ kiểu 08:00.`;
    if (hhmm(f.t1) && hhmm(f.t2) && hhmm(f.t1) >= hhmm(f.t2)) return 'Giờ kết thúc phải sau giờ bắt đầu.';
    const rule = untouched(f) ? '' : badRule(f.type, f.rule);
    if (rule) return rule;
    const c = hasCond(f.type) && f.cond;
    if (c && c.mode === 'total' && !(Number(c.min) > 0)) return 'Điều kiện: chưa nhập tổng tiền hàng.';
    if (c && c.mode === 'qty') { const w = badRows(c.rows, 'trong điều kiện'); if (w) return w; }
    return '';
  }

  /* form trên popup thành bản ghi gọn: bỏ dòng trống, bỏ phần không dùng */
  function record(f) {
    const rule = JSON.parse(JSON.stringify(f.rule));
    for (const k of ['rows', 'buy', 'give']) if (rule[k]) rule[k] = named(rule[k]);
    if (rule.groups) rule.groups.forEach((g) => { g.rows = named(g.rows); });
    const cond = hasCond(f.type) && f.cond && f.cond.mode !== 'none' ? Object.assign({}, f.cond, { rows: f.cond.mode === 'qty' ? named(f.cond.rows) : [] }) : null;
    const out = untouched(f) ? { name: f.name, kind: f.kind, value: txt(f.value), note: f.note } : { name: f.name, type: f.type, value: valueText(f), note: f.note, rule };
    const extra = { who: txt(f.who), from: f.from, to: f.to, days: f.days && f.days.length && f.days.length < 7 ? f.days.slice().sort() : null,
      t1: hhmm(f.t1), t2: hhmm(f.t2), stores: f.stores, auto: f.auto, stopped: f.stopped, cond };
    for (const [k, v] of Object.entries(extra)) if (v) out[k] = v;
    return out;
  }

  /* bản ghi thành form của popup; thiếu gì lấy mặc định */
  function form(p, type) {
    const t = type || typeOf(p || {});
    const base = { name: '', note: '', from: '', to: '', days: [], t1: '', t2: '', stores: null, auto: false, stopped: false };
    const f = Object.assign(base, JSON.parse(JSON.stringify(p || {})), { type: t });
    f.who = p && p.who ? p.who : null; // null = tất cả khách hàng
    f.stores = p && p.stores ? p.stores.slice() : null;
    f.rule = Object.assign(RULES[t](), p && p.type === t ? f.rule : {});
    f.cond = Object.assign(newCond(), f.cond);
    return f;
  }

  /* ---------- voucher ---------- */
  const vouchers = (edits) => Object.entries(edits || {}).filter(([k]) => k.startsWith(VOUCHER))
    .map(([k, v]) => Object.assign({ id: k.slice(VOUCHER.length), issuer: '', name: '', face: 0, from: '', to: '', stores: null, note: '' }, v))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  function voucherError(f) {
    if (!txt(f.issuer)) return 'Chưa nhập nhà phát hành.';
    if (!txt(f.name)) return 'Chưa nhập tên voucher.';
    if (!(Number(f.face) > 0)) return 'Mệnh giá phải lớn hơn 0.';
    return badDates(f) || badStores(f);
  }
  function saveVoucher(id, f) {
    const out = { issuer: txt(f.issuer), name: txt(f.name), face: Math.round(Number(f.face)) };
    for (const k of ['from', 'to', 'stores']) if (f[k]) out[k] = f[k];
    if (txt(f.note)) out.note = txt(f.note);
    return { edits: { [VOUCHER + id]: out } };
  }
  const removeVoucher = (id) => ({ edits: { [VOUCHER + id]: null } });
  const voucherStatus = (v, today) => (v.from && today < v.from ? 'Chưa áp dụng' : v.to && today > v.to ? 'Hết hạn' : 'Đang áp dụng');
  const programStatus = (p) => (p.stopped ? 'Ngừng theo dõi' : 'Đang theo dõi');

  Object.assign(S, { TYPES, typeOf, typeName, hasCond, valueText, programError, programRecord: record, programForm: form, programStatus,
    vouchers, voucherError, saveVoucher, removeVoucher, voucherStatus });
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
