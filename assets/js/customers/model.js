/* Hồ sơ khách và chỉ số tính từ đơn hàng (không đụng giao diện; test ở tests/customers.test.mjs).
   Chỉ lưu thứ người dùng gõ; mọi con số tính lại từ đơn mỗi lần mở trang nên không lệch.
   Bản ghi trên Drive (customers.json): 'kh:<số điện thoại>' hồ sơ, 'tag:<mã>' tag khách. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const PROFILE = 'kh:';
  const IDLE_DAYS = 90;
  const DONE = /hoàn thành/i;
  const PENDING = /chờ giao|đang giao|chờ thu/i;
  const STATUS = { never: 'Chưa mua', active: 'Đang mua', idle: 'Lâu chưa mua' };
  const GENDERS = ['Nữ', 'Nam', 'Khác'];
  const TEXT = ['name', 'email', 'birthday', 'gender', 'source', 'note'];

  /* khóa khách: số đã chuẩn hóa; số bị che hoặc quá ngắn thì không có khóa */
  const keyOf = (tel) => { const k = SD.orders.customer.phoneKey(tel); return k === '*' ? '' : k; };
  const phoneText = (k) => (k.length === 9 ? '0' + k : k); // Excel hay làm mất số 0 đầu
  const uniq = (list) => [...new Set(list.map((x) => String(x || '').trim()).filter(Boolean))];
  const dayNo = (d) => Math.round(Date.parse(d + 'T00:00:00Z') / 86400000);
  const sum = (rows) => rows.reduce((a, r) => a + r.net, 0);
  const bought = (r) => DONE.test(r.st) && !(r.q < 0);
  const slip = (r) => SD.daily.isReturn(r.st) && r.q < 0; // phiếu chuyển hoàn, số âm

  /* rows: đơn của một số (SD.daily.orderRows); today 'YYYY-MM-DD' */
  function metrics(rows, today) {
    const done = rows.filter(bought);
    const back = rows.filter(slip);
    const ltv = sum(done) + sum(back);
    /* trả một phần thì tiền còn lại vẫn là một lần mua: còn tiền thì còn ít nhất 1 đơn */
    const left = (a, b) => (ltv > 0 && a.length ? Math.max(1, a.length - b.length) : Math.max(0, a.length - b.length));
    const orders = left(done, back);
    const lastAt = orders ? done.reduce((a, r) => (r.d > a ? r.d : a), '') : '';
    const recency = lastAt ? Math.max(0, dayNo(today) - dayNo(lastAt)) : null;
    const year = (r) => dayNo(today) - dayNo(r.d) < 365;
    return {
      ltv, orders, lastAt, recency,
      pending: rows.filter((r) => PENDING.test(r.st)).length,
      cancelled: back.length + rows.filter((r) => SD.daily.dropped(r)).length,
      aov: orders ? ltv / orders : null, // chưa có đơn thành công thì không có trung bình
      freq: left(done.filter(year), back.filter(year)),
      status: !orders ? 'never' : recency <= IDLE_DAYS ? 'active' : 'idle',
    };
  }

  /* hàng mua thành công, món mua nhiều lần đứng trước */
  function topGoods(rows) {
    const map = new Map();
    for (const r of rows.filter(bought)) {
      for (const l of r.lines) {
        const g = map.get(l.sku) || { sku: l.sku, name: l.name, q: 0, keys: new Set() };
        g.q += l.q;
        g.keys.add(r.key);
        map.set(l.sku, g);
      }
    }
    return [...map.values()].map((g) => ({ sku: g.sku, name: g.name, q: g.q, times: g.keys.size })).sort((a, b) => b.times - a.times || b.q - a.q);
  }

  /* orders: SD.daily.orderRows của mọi đơn; items: bản ghi customers.json. Trả { list, hidden, noPhone } */
  function build(orders, items, today) {
    const byPhone = new Map();
    let hidden = 0, noPhone = 0;
    for (const r of orders) {
      const k = SD.orders.customer.phoneKey(r.tel);
      if (k === '*') { hidden++; continue; }
      if (!k) { noPhone++; continue; }
      if (!byPhone.has(k)) byPhone.set(k, []);
      byPhone.get(k).push(r);
    }
    for (const id of Object.keys(items)) if (id.startsWith(PROFILE) && !byPhone.has(id.slice(PROFILE.length))) byPhone.set(id.slice(PROFILE.length), []);
    const tags = SD.orders.tags.list(items);
    const list = [...byPhone].map(([k, rows]) => {
      rows.sort((a, b) => (a.t < b.t ? 1 : a.t > b.t ? -1 : 0)); // mới nhất trước
      const profile = items[PROFILE + k] || null;
      const p = profile || {};
      return Object.assign({
        key: k, id: PROFILE + k, profile, history: rows, // history: các đơn; orders (từ metrics): số đơn thành công
        phone: phoneText(k),
        name: p.name || (rows.find((r) => r.cust) || {}).cust || '',
        names: uniq(rows.map((r) => r.cust)),
        email: p.email || '',
        addresses: uniq([...(p.addresses || []), ...rows.map((r) => r.addr)]),
        source: p.source || (rows.length ? rows[rows.length - 1].ch : ''), // mặc định: kênh của đơn đầu tiên
        tags: tags.filter((t) => (p.tags || []).includes(t.id)),
      }, metrics(rows, today));
    });
    return { list, hidden, noPhone };
  }

  /* danh sách khách tại một ngày đã qua: chỉ đơn đến ngày đó; hồ sơ của người mãi sau mới mua thì chưa tính */
  function buildAt(orders, items, date) {
    const phone = (r) => SD.orders.customer.phoneKey(r.tel);
    const earlier = orders.filter((r) => r.d <= date);
    const known = new Set(earlier.map(phone));
    const later = new Set(orders.filter((r) => r.d > date).map(phone).filter((k) => !known.has(k)));
    return build(earlier, Object.fromEntries(Object.entries(items).filter(([id]) => !(id.startsWith(PROFILE) && later.has(id.slice(PROFILE.length))))), date);
  }

  /* chi của một khách: months = 12 tháng gần nhất (cũ → mới), cur/base = 90 ngày gần nhất và 90 ngày trước đó */
  function trend(rows, today) {
    const monthNo = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
    const months = new Array(12).fill(0);
    let cur = 0, base = 0;
    for (const r of rows.filter((x) => bought(x) || slip(x))) {
      const m = 11 - (monthNo(today) - monthNo(r.d));
      if (m >= 0 && m < 12) months[m] += r.net;
      const age = dayNo(today) - dayNo(r.d);
      if (age >= 0 && age < IDLE_DAYS) cur += r.net;
      else if (age >= IDLE_DAYS && age < IDLE_DAYS * 2) base += r.net;
    }
    return { months, cur, base };
  }

  /* form → bản ghi để lưu, bỏ ô trống */
  function record(key, form, old, now) {
    const out = { phone: phoneText(key), createdAt: (old && old.createdAt) || now, updatedAt: now };
    for (const k of TEXT) { const v = String(form[k] || '').trim(); if (v) out[k] = v; }
    const addresses = uniq(form.addresses || []);
    if (addresses.length) out.addresses = addresses;
    const fields = (form.fields || []).map((f) => ({ label: String(f.label || '').trim(), value: String(f.value || '').trim() })).filter((f) => f.label && f.value);
    if (fields.length) out.fields = fields;
    if ((form.tags || []).length) out.tags = [...form.tags];
    if (old && old.file) out.file = old.file; // mốc của lần nhập file, để nhập lại không đè chỗ đã sửa tay
    return out;
  }

  /* lỗi của form, chuỗi rỗng là được. taken: các khóa đã có khách (chỉ truyền khi thêm mới) */
  function validate(form, taken) {
    const k = keyOf(form.phone);
    if (!k) return 'Số điện thoại phải đủ từ 9 số và không bị che.';
    if (taken && taken.has(k)) return 'Số này đã có khách. Tìm theo số trong danh sách để mở.';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Email chưa đúng.';
    return '';
  }

  /* thay đổi cần ghi và bản gốc để máy chủ gộp theo ô.
     seen: hồ sơ lúc mở popup hay lúc vẽ bảng; was: dòng trước khi sửa ô (khách chưa có hồ sơ thì dòng đó là gốc) */
  function change(key, form, seen, was, now) {
    const id = PROFILE + key;
    const before = seen.items[id] || (seen.gone || {})[id] || null;
    return {
      changes: { [id]: record(key, form, seen.items[id], now) },
      base: { [id]: before || (was ? record(key, was, undefined, now) : null) },
    };
  }

  SD.customers = { PROFILE, STATUS, GENDERS, keyOf, phoneText, metrics, topGoods, build, buildAt, trend, record, change, validate };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.customers;
})(typeof window !== 'undefined' ? window : globalThis);
