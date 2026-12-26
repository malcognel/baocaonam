/* Kỳ sale của đơn online: dữ liệu và số báo cáo (không đụng giao diện; test ở tests/sales-period.test.mjs).
   Lưu chung trong store.edits như tag, nên đồng bộ mọi máy và nhập lại file không mất:
     'sale:<mã kỳ>'            = { name, from, to }
     'promo:<mã chương trình>' = { sale: mã kỳ, name, kind, value, note }
     'saleof:<khóa đơn>'       = { id: mã kỳ, p: [mã chương trình] } */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const NS = (SD.orders = SD.orders || {});
  const DEF = 'sale:';
  const OF = 'saleof:';
  const PROMO = 'promo:';
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  const list = (edits) => Object.entries(edits || {})
    .filter(([k]) => k.startsWith(DEF))
    .map(([k, v]) => ({ id: k.slice(DEF.length), name: v.name, from: v.from, to: v.to }))
    .sort((a, b) => a.from.localeCompare(b.from) || a.name.localeCompare(b.name, 'vi'));
  const idOf = (edits, key) => ((edits && edits[OF + key]) || {}).id || '';
  /* kỳ của một đơn; kỳ đã xóa thì coi như chưa chọn (hoàn tác xóa là hiện lại) */
  const of = (edits, key, all) => { const id = idOf(edits, key); return (id && (all || list(edits)).find((s) => s.id === id)) || null; };

  const inMonth = (s, month) => s.from.slice(0, 7) <= month && month <= s.to.slice(0, 7);
  /* danh sách xổ xuống của một đơn: các kỳ của tháng đơn đó, thêm kỳ đang chọn */
  const choices = (all, date, current) => all.filter((s) => inMonth(s, date.slice(0, 7)) || s.id === current);

  /* lỗi của kỳ đang nhập, chuỗi rỗng là được. id = kỳ đang sửa */
  function error(form, all, id) {
    const name = String(form.name || '').trim();
    if (!name) return 'Chưa nhập tên kỳ sale.';
    if (!form.from || !form.to) return 'Chưa chọn từ ngày và đến ngày.';
    if (form.from > form.to) return 'Từ ngày đang sau đến ngày.';
    const same = (s) => s.id !== id && s.name.toLowerCase() === name.toLowerCase() && s.from <= form.to && form.from <= s.to;
    return all.some(same) ? 'Đã có kỳ sale tên này trong những ngày đó.' : '';
  }

  const saveChanges = (id, form) => ({ edits: { [DEF + id]: { name: String(form.name).trim(), from: form.from, to: form.to } } });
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
      const item = { id: makeId(), name, from: f.from, to: f.to };
      seen.push(item);
      added.push(item);
      Object.assign(edits, saveChanges(item.id, item).edits);
    }
    return { changes: { edits }, added };
  }
  const assignChanges = (key, id, p) => ({ edits: { [OF + key]: id ? Object.assign({ id }, p && p.length ? { p } : {}) : null } });

  /* chương trình khuyến mãi của một kỳ (bỏ sale thì lấy tất cả) */
  const promos = (edits, sale) => Object.entries(edits || {})
    .filter(([k, v]) => k.startsWith(PROMO) && (!sale || v.sale === sale))
    .map(([k, v]) => ({ id: k.slice(PROMO.length), sale: v.sale, name: v.name, kind: v.kind, value: v.value || '', note: v.note || '' }))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  const pickOf = (edits, key) => { const r = (edits && edits[OF + key]) || {}; return { id: r.id || '', p: r.p || [] }; };
  /* chương trình đã chọn của một đơn; kỳ hoặc chương trình đã xóa thì bỏ */
  const promosOf = (edits, key, all) => {
    const pick = pickOf(edits, key);
    if (!pick.id || !(edits || {})[DEF + pick.id]) return [];
    return (all || promos(edits)).filter((x) => x.sale === pick.id && pick.p.includes(x.id));
  };
  function promoError(form, inSale, id) {
    const name = String(form.name || '').trim();
    if (!name) return 'Chưa nhập tên chương trình.';
    return inSale.some((x) => x.id !== id && x.name.toLowerCase() === name.toLowerCase()) ? 'Kỳ này đã có chương trình tên đó.' : '';
  }
  const savePromo = (id, sale, form) => ({ edits: { [PROMO + id]: { sale, name: String(form.name).trim(), kind: form.kind, value: String(form.value || '').trim(), note: String(form.note || '').trim() } } });
  const removePromo = (id) => ({ edits: { [PROMO + id]: null } });

  /* ngày gõ tay: 12/12, 12/12/26, 12-12-2026. Không ghi năm thì lấy năm làm ngày gần today nhất. Sai thì '' */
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
    return [year - 1, year, year + 1].map(iso).filter(Boolean).sort((a, b) => Math.abs(Date.parse(a) - now) - Math.abs(Date.parse(b) - now))[0] || '';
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
      if (!name && !a && !b) continue;
      const bad = (text) => ({ error: `Dòng ${i + 1}: ${text}` });
      if (!name) return bad('chưa nhập tên kỳ sale.');
      if (!a) return bad('chưa nhập Từ ngày.');
      const from = parseDate(a, today);
      const to = b ? parseDate(b, today) : from;
      if (!from) return bad(`không đọc được ngày "${a}". Gõ kiểu ngày/tháng, ví dụ 12/12.`);
      if (!to) return bad(`không đọc được ngày "${b}". Gõ kiểu ngày/tháng, ví dụ 13/12.`);
      forms.push({ name, from, to });
    }
    return forms.length ? { forms } : { error: 'Chưa nhập kỳ sale nào.' };
  }

  const days = (from, to) => (from > to ? 0 : Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1);

  /* lines: dòng hàng đã lọc kênh, trạng thái (mọi ngày); last: ngày có đơn mới nhất. Trả một dòng mỗi kỳ, cũ trước.
     loose: đơn trong khoảng ngày của kỳ mà chưa chọn kỳ nào. delta: doanh thu mỗi ngày so kỳ liền trước có đơn */
  function report(lines, edits, last) {
    const all = list(edits);
    const known = new Set(all.map((s) => s.id));
    const by = new Map(all.map((s) => [s.id, []]));
    const free = [];
    for (const l of lines) { const id = idOf(edits, l.key); if (known.has(id)) by.get(id).push(l); else free.push(l); }
    let before = null;
    return all.map((s) => {
      const ls = by.get(s.id);
      const m = NS.analysis.measure(ls);
      const span = days(s.from, last && s.to > last ? last : s.to);
      const perDay = m.orders && span ? m.net / span : null;
      const loose = NS.analysis.orderKeys(free.filter((l) => l.d >= s.from && l.d <= s.to)).length;
      const row = Object.assign({}, s, m, { days: span, perDay, loose, keys: NS.analysis.orderKeys(ls), delta: perDay && before ? perDay / before - 1 : null });
      if (perDay) before = perDay;
      return row;
    });
  }

  /* số của từng chương trình trong một kỳ; một đơn nhiều chương trình thì tính ở mỗi chương trình.
     none: đơn của kỳ chưa chọn chương trình nào */
  function promoReport(lines, edits, sale) {
    const mine = lines.filter((l) => idOf(edits, l.key) === sale);
    const all = promos(edits, sale);
    const chosen = new Map(mine.map((l) => [l.key, promosOf(edits, l.key, all).map((x) => x.id)]));
    const rows = all.map((x) => {
      const ls = mine.filter((l) => chosen.get(l.key).includes(x.id));
      return Object.assign({}, x, NS.analysis.measure(ls), { keys: NS.analysis.orderKeys(ls) });
    });
    return { rows, none: NS.analysis.orderKeys(mine.filter((l) => !chosen.get(l.key).length)).length };
  }

  NS.sales = { parseDate, paste, gridForms, batch, newId, list, idOf, of, inMonth, choices, error, saveChanges, removeChanges, assignChanges, report, promos, pickOf, promosOf, promoError, savePromo, removePromo, promoReport };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.sales;
})(typeof window !== 'undefined' ? window : globalThis);
