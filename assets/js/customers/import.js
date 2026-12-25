/* Đọc file "Danh mục khách hàng" và gộp vào hồ sơ khách (không đụng giao diện; test ở tests/customer-import.test.mjs).
   Chỉ lập hồ sơ cho khách đã có đơn trên web; kênh vẫn lấy theo đơn. Không đè thứ người dùng tự sửa:
   profile.file giữ giá trị lần nhập trước, ô nào khác giá trị đó là đã sửa tay. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const C = SD.customers;
  const HEAD = { tel: 'Tel', name: 'CustomerName', code: 'CustomerCode', group: 'CustomerCategoryCode', birthday: 'Birthday', gender: 'Gender', email: 'Email', address: 'Address', village: 'ExportVillage', district: 'ExportDistrict', province: 'ExportProvince' };
  const SCALARS = ['name', 'birthday', 'gender', 'email'];
  const TITLES = { name: 'Tên khách', birthday: 'Ngày sinh', gender: 'Giới tính', email: 'Email' };
  const CUSTOM = [['code', 'Mã khách'], ['group', 'Nhóm khách']]; // ghi vào "trường tự thêm" của hồ sơ

  const text = (v) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();
  const fold = (s) => text(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[,.;\-/]+/g, ' ').replace(/\s+/g, ' ').trim();
  const PREFIX = /^(tinh|thanh pho|tp|quan|huyen|thi xa|tx|phuong|xa|thi tran) /;

  /* địa chỉ + phường, quận, tỉnh; phần nào địa chỉ đã ghi thì không lặp lại */
  function fullAddress(address, ...parts) {
    let out = text(address).replace(/^[\s,.;\-]+|[\s,.;\-]+$/g, '');
    if (!/[\p{L}\p{N}]/u.test(out)) out = '';
    for (const part of parts.map(text).filter(Boolean)) {
      const whole = fold(part);
      const bare = whole.replace(PREFIX, '');
      const needle = /^\d*$/.test(bare) ? whole : bare; // "Quận 1" mà bỏ chữ "quận" thì trùng mọi số nhà
      if (!` ${fold(out)} `.includes(` ${needle} `)) out = out ? `${out}, ${part}` : part;
    }
    return out;
  }

  /* ô ngày của Excel là số thứ tự ngày, hoặc chữ dd/mm/yyyy → 'YYYY-MM-DD'; năm vô lý thì bỏ */
  function birthday(v, thisYear) {
    let d = null;
    if (typeof v === 'number') d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000);
    else {
      const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text(v));
      if (m) d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
      if (m && d.getUTCDate() !== +m[1]) d = null;
    }
    if (!d || Number.isNaN(d.getTime()) || d.getUTCFullYear() < 1920 || d.getUTCFullYear() >= thisYear) return '';
    return d.toISOString().slice(0, 10);
  }

  /* rows: mảng dòng của sheet. Trả { people: Map(khóa số → khách), lines, noPhone }; không nhận ra file thì null */
  function read(rows, thisYear) {
    const at = rows.slice(0, 10).findIndex((r) => r.includes(HEAD.tel) && r.includes(HEAD.name));
    if (at < 0) return null;
    const col = Object.fromEntries(Object.entries(HEAD).map(([k, h]) => [k, rows[at].indexOf(h)]));
    const people = new Map();
    let lines = 0, noPhone = 0;
    for (const row of rows.slice(at + 1)) {
      const get = (k) => (col[k] < 0 ? '' : row[col[k]]);
      if (!/\d/.test(text(get('tel')))) continue; // dòng tiêu đề phụ, dòng trống
      lines++;
      const key = C.keyOf(get('tel'));
      if (!key) { noPhone++; continue; }
      const gender = text(get('gender'));
      const email = text(get('email'));
      const one = {
        name: text(get('name')), code: text(get('code')), group: text(get('group')),
        birthday: birthday(get('birthday'), thisYear),
        gender: gender === 'Nam' || gender === 'Nữ' ? gender : '',
        email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '',
      };
      const address = fullAddress(get('address'), get('village'), get('district'), get('province'));
      const had = people.get(key) || { addresses: [] }; // một số ở nhiều dòng: lấy ô có chữ đầu tiên, gộp địa chỉ
      for (const [k, v] of Object.entries(one)) if (v && !had[k]) had[k] = v;
      if (address && !had.addresses.includes(address)) had.addresses.push(address);
      people.set(key, had);
    }
    return { people, lines, noPhone };
  }

  /* một khách trong file + hồ sơ đang có → hồ sơ mới, hoặc null nếu không có gì đổi */
  function merge(key, inc, old, now, choices, conflicts) {
    const was = (old && old.file) || {};
    const rec = old ? Object.assign({}, old) : { phone: C.phoneText(key), createdAt: now };
    const file = Object.assign({}, was);
    const added = {};
    let changed = false, asked = false;
    const take = (label, value, current, set, title) => {
      if (!value) return;
      file[label] = value;
      if (current === value) return;
      if (current !== was[label]) { // đã sửa tay: file không đổi thì thôi, file ghi khác thì hỏi
        if (value === was[label]) return;
        const id = `${key}|${label}`;
        conflicts.push({ id, who: rec.phone, field: title, web: current, file: value });
        asked = true;
        if (!choices.has(id)) return;
      }
      set(value); added[label] = true; changed = true;
    };
    for (const k of SCALARS) take(k, inc[k], rec[k], (v) => { rec[k] = v; }, TITLES[k]);
    const fields = [...(rec.fields || [])];
    for (const [k, label] of CUSTOM) {
      const i = fields.findIndex((f) => f.label === label);
      take(label, inc[k], i < 0 ? undefined : fields[i].value, (v) => { if (i < 0) fields.push({ label, value: v }); else fields[i] = { label, value: v }; rec.fields = fields; }, label);
    }
    const seen = [...(was.addresses || []), ...(rec.addresses || [])]; // đã nhập rồi mà bị bỏ thì không thêm lại
    const fresh = inc.addresses.filter((a) => !seen.includes(a));
    if (inc.addresses.length) file.addresses = [...new Set([...(was.addresses || []), ...inc.addresses])];
    if (fresh.length) { rec.addresses = [...(rec.addresses || []), ...fresh]; added.addresses = true; changed = true; }
    if (!changed && !asked) return null; // hỏi rồi mà giữ bản web thì vẫn ghi mốc, để lần sau không hỏi lại
    return { record: Object.assign(rec, { file, updatedAt: now }), added, changed };
  }

  /* parsed: kết quả read; items: bản ghi customers.json; list: khách của SD.customers.build;
     gone: dấu hồ sơ đã xóa trên web (doc.gone), không dựng lại */
  function plan(parsed, items, list, now, choices = new Set(), gone = {}) {
    const online = new Set(list.filter((c) => c.history.length).map((c) => c.key));
    const out = { changes: {}, rows: [], conflicts: [], matched: 0, added: 0, updated: 0, same: 0, outside: 0, gone: 0, fields: { addresses: 0, name: 0, birthday: 0, gender: 0, email: 0 } };
    for (const [key, inc] of parsed.people) {
      if (!online.has(key)) { out.outside++; continue; }
      out.matched++;
      const id = C.PROFILE + key;
      if (!items[id] && gone['gone:' + id]) { out.gone++; continue; }
      const next = merge(key, inc, items[id], now, choices, out.conflicts);
      if (next) out.changes[id] = next.record;
      if (!next || !next.changed) { out.same++; continue; }
      out.rows.push(next.record);
      if (items[id]) out.updated++; else out.added++;
      for (const k of Object.keys(out.fields)) if (next.added[k]) out.fields[k]++;
    }
    return out;
  }

  Object.assign(C, { fullAddress, readImport: read, importPlan: plan });
})(typeof window !== 'undefined' ? window : globalThis);
