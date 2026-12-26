/* Kỳ sale của đơn online: dữ liệu và số báo cáo (không đụng giao diện; test ở tests/sales-period.test.mjs).
   Lưu chung trong store.edits như tag, nên đồng bộ mọi máy và nhập lại file không mất:
     'sale:<mã kỳ>'     = { name, from, to }
     'saleof:<khóa đơn>' = { id: mã kỳ } */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const NS = (SD.orders = SD.orders || {});
  const DEF = 'sale:';
  const OF = 'saleof:';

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
  const assignChanges = (key, id) => ({ edits: { [OF + key]: id ? { id } : null } });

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

  NS.sales = { list, idOf, of, inMonth, choices, error, saveChanges, removeChanges, assignChanges, report };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.sales;
})(typeof window !== 'undefined' ? window : globalThis);
