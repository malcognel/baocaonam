/* Kỳ sale của đơn online: dữ liệu và số báo cáo (không đụng giao diện; test ở tests/sales-period.test.mjs).
   Lưu chung trong store.edits như tag, nên đồng bộ mọi máy và nhập lại file không mất:
     'sale:<mã kỳ>'            = { name, from, to, p: [mã chương trình], m: 'YYYY-MM' khi chọn tháng bằng tay }
     'promo:<mã chương trình>' = { name, value, note, … }      (danh mục chung; khóa theo hình thức ở promo-model.js)
     'saleof:<khóa đơn>'       = { id: mã kỳ, p: [mã chương trình] } */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const NS = (SD.orders = SD.orders || {});
  const DEF = 'sale:';
  const OF = 'saleof:';
  const PROMO = 'promo:';
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  /* tháng của kỳ khi không chọn tay: tháng chiếm nhiều ngày nhất, bằng nhau thì tháng bắt đầu */
  function monthOf(from, to) {
    const count = new Map();
    for (let t = Date.parse(from); t <= Date.parse(to); t += 86400000) { const m = new Date(t).toISOString().slice(0, 7); count.set(m, (count.get(m) || 0) + 1); }
    return [...count].reduce((best, x) => (x[1] > best[1] ? x : best), [String(from).slice(0, 7), 0])[0];
  }
  const short = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  /* label: tên để hiện ở bảng, bộ lọc, biểu đồ; hai kỳ trùng tên thì kèm ngày để phân biệt */
  const list = (edits) => {
    const all = Object.entries(edits || {})
      .filter(([k]) => k.startsWith(DEF))
      .map(([k, v]) => ({ id: k.slice(DEF.length), name: v.name, from: v.from, to: v.to, p: v.p || [], m: v.m || '', month: v.m || monthOf(v.from, v.to) }))
      .sort((a, b) => a.from.localeCompare(b.from) || a.name.localeCompare(b.name, 'vi'));
    const count = new Map();
    const low = (s) => String(s.name).toLowerCase();
    all.forEach((s) => count.set(low(s), (count.get(low(s)) || 0) + 1));
    all.forEach((s) => { s.label = count.get(low(s)) > 1 ? `${s.name} (${s.from === s.to ? '' : short(s.from) + '–'}${short(s.to)}/${String(s.to).slice(2, 4)})` : s.name; });
    return all;
  };
  const idOf = (edits, key) => ((edits && edits[OF + key]) || {}).id || '';
  /* kỳ của một đơn; kỳ đã xóa thì coi như chưa chọn (hoàn tác xóa là hiện lại) */
  const of = (edits, key, all) => { const id = idOf(edits, key); return (id && (all || list(edits)).find((s) => s.id === id)) || null; };

  const inMonth = (s, month) => s.from.slice(0, 7) <= month && month <= s.to.slice(0, 7);
  /* ngày đơn nằm ngoài những ngày của kỳ */
  const outside = (s, date) => !!s && (date < s.from || date > s.to);
  /* danh sách xổ xuống của một đơn: các kỳ của tháng đơn đó, thêm kỳ đang chọn */
  const choices = (all, date, current) => all.filter((s) => inMonth(s, date.slice(0, 7)) || s.month === date.slice(0, 7) || s.id === current);

  /* lỗi của kỳ đang nhập, chuỗi rỗng là được. id = kỳ đang sửa */
  function error(form, all, id) {
    const name = String(form.name || '').trim();
    if (!name) return 'Chưa nhập tên kỳ sale.';
    if (!form.from || !form.to) return 'Chưa chọn từ ngày và đến ngày.';
    if (form.from > form.to) return 'Từ ngày đang sau đến ngày.';
    const same = (s) => s.id !== id && s.name.toLowerCase() === name.toLowerCase() && s.from <= form.to && form.from <= s.to;
    return all.some(same) ? 'Đã có kỳ sale tên này trong những ngày đó.' : '';
  }

  const saveChanges = (id, form) => ({ edits: { [DEF + id]: Object.assign({ name: String(form.name).trim(), from: form.from, to: form.to }, form.p && form.p.length ? { p: form.p } : {}, form.m ? { m: form.m } : {}) } });
  const removeChanges = (id) => ({ edits: { [DEF + id]: null } });

  /* nhiều kỳ một lượt: dòng không có tên thì bỏ. all: kỳ đang có. Trả { error } hoặc { changes, added: [kỳ] } */
  function batch(forms, all, makeId) {
    const filled = forms.filter((f) => String(f.name || '').trim());
    if (!filled.length) return { error: 'Chưa nhập tên kỳ sale.' };
    const seen = all.slice();
    const added = [];
    const edits = {};
    for (const f of filled) {
      const name = String(f.name).trim();
      const wrong = error(f, seen);
      if (wrong) return { error: `${name}: ${wrong}` };
      const item = { id: makeId(), name, from: f.from, to: f.to, p: f.p || [], m: f.m || '' };
      seen.push(item);
      added.push(item);
      Object.assign(edits, saveChanges(item.id, item).edits);
    }
    return { changes: { edits }, added };
  }
  const assignChanges = (key, id, p) => ({ edits: { [OF + key]: id ? Object.assign({ id }, p && p.length ? { p } : {}) : null } });

  /* chương trình đã tích cho một kỳ; bỏ sale thì lấy cả danh mục */
  const promos = (edits, sale) => {
    const inSale = sale ? new Set(((edits || {})[DEF + sale] || {}).p || []) : null;
    return Object.entries(edits || {})
      .filter(([k]) => k.startsWith(PROMO) && (!inSale || inSale.has(k.slice(PROMO.length))))
      .map(([k, v]) => Object.assign({}, v, { id: k.slice(PROMO.length), value: v.value || '', note: v.note || '' }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  };
  const pickOf = (edits, key) => { const r = (edits && edits[OF + key]) || {}; return { id: r.id || '', p: r.p || [] }; };
  /* chương trình đã chọn của một đơn; kỳ, chương trình đã xóa hoặc đã bỏ khỏi kỳ thì không tính */
  const promosOf = (edits, key, all) => {
    const pick = pickOf(edits, key);
    const sale = pick.id && (edits || {})[DEF + pick.id];
    if (!sale) return [];
    const inSale = new Set(sale.p || []);
    return (all || promos(edits)).filter((x) => inSale.has(x.id) && pick.p.includes(x.id));
  };
  function promoError(form, all, id) {
    const name = String(form.name || '').trim();
    if (!name) return 'Chưa nhập tên chương trình.';
    return all.some((x) => x.id !== id && x.name.trim().toLowerCase() === name.toLowerCase()) ? 'Trong danh sách đã có chương trình tên đó.' : '';
  }
  /* form đã gọn (S.programRecord) thì giữ mọi khóa của hình thức; khai kiểu cũ chỉ có name, kind, value, note */
  const savePromo = (id, form) => {
    const out = Object.assign({}, form, { name: String(form.name).trim(), value: String(form.value || '').trim(), note: String(form.note || '').trim() });
    delete out.id;
    return { edits: { [PROMO + id]: out } };
  };
  const removePromo = (id) => ({ edits: { [PROMO + id]: null } });

  /* ngày gõ tay: 12/12, 12/12/26, 12-12-2026. Không ghi năm thì là năm nay; cách today quá 9 tháng thì lấy năm kề gần hơn. Sai thì '' */
  function parseDate(text, today) {
    const m = /^\s*(\d{1,2})[/.\-](\d{1,2})(?:[/.\-](\d{2}|\d{4}))?\s*$/.exec(String(text || ''));
    if (!m) return '';
    const iso = (y) => {
      const d = new Date(Date.UTC(y, m[2] - 1, m[1]));
      return d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === Number(m[1]) ? d.toISOString().slice(0, 10) : '';
    };
    if (m[3]) return iso(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]));
    const now = Date.parse(today);
    const year = Number(today.slice(0, 4));
    const far = (d) => Math.abs(Date.parse(d) - now);
    const same = iso(year);
    if (same && far(same) <= 270 * 86400000) return same;
    return [year - 1, year, year + 1].map(iso).filter(Boolean).sort((a, b) => far(a) - far(b))[0] || '';
  }
  /* Đến ngày không ghi năm thì theo năm của Từ ngày; qua năm mới (20/12 đến 5/1) thì sang năm sau, tối đa nửa năm */
  function endDate(text, from, today) {
    if (!from || !/^\s*\d{1,2}[/.\-]\d{1,2}\s*$/.test(String(text || ''))) return parseDate(text, today);
    const year = Number(from.slice(0, 4));
    const same = parseDate(`${String(text).trim()}/${year}`, today);
    if (same && same >= from) return same;
    const next = parseDate(`${String(text).trim()}/${year + 1}`, today);
    return next && Date.parse(next) - Date.parse(from) <= 183 * 86400000 ? next : same || parseDate(text, today);
  }

  /* dán khối ô từ Excel vào bảng, bắt đầu ở (row, col). rows: [[tên, từ, đến]]. Trả bảng mới, thiếu dòng thì thêm */
  function paste(rows, text, row, col) {
    const next = rows.map((r) => r.slice());
    String(text).replace(/[\r\n]+$/, '').split(/\r?\n/).forEach((line, i) => {
      while (next.length <= row + i) next.push(['', '', '']);
      line.split('\t').forEach((v, j) => { if (col + j < 3) next[row + i][col + j] = v.trim(); });
    });
    return next;
  }

  /* bảng gõ tay thành danh sách kỳ: dòng trống bỏ, bỏ trống Đến ngày là kỳ một ngày. Trả { forms } hoặc { error } */
  function gridForms(rows, today) {
    const forms = [];
    for (let i = 0; i < rows.length; i += 1) {
      const [name, a, b] = rows[i].map((v) => String(v || '').trim());
      const p = rows[i][3] || []; // chương trình đã tích ở dòng đó
      const m = rows[i][4] || ''; // tháng chọn tay, bỏ trống là tự tính
      if (!name && !a && !b && !p.length) continue;
      const bad = (text) => ({ error: `Dòng ${i + 1}: ${text}` });
      if (!name) return bad('chưa nhập tên kỳ sale.');
      if (!a) return bad('chưa nhập Từ ngày.');
      const from = parseDate(a, today);
      const to = b ? endDate(b, from, today) : from;
      if (!from) return bad(`không đọc được ngày "${a}". Gõ kiểu ngày/tháng, ví dụ 12/12.`);
      if (!to) return bad(`không đọc được ngày "${b}". Gõ kiểu ngày/tháng, ví dụ 13/12.`);
      forms.push(Object.assign({ name, from, to }, p.length ? { p } : {}, m ? { m } : {}));
    }
    return forms.length ? { forms } : { error: 'Chưa nhập kỳ sale nào.' };
  }

  NS.sales = { monthOf, parseDate, endDate, outside, paste, gridForms, batch, newId, list, idOf, of, inMonth, choices, error, saveChanges, removeChanges, assignChanges, promos, pickOf, promosOf, promoError, savePromo, removePromo };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.sales;
})(typeof window !== 'undefined' ? window : globalThis);
