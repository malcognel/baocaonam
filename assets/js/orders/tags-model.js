/* Tag theo dõi đơn hàng: dữ liệu (không đụng giao diện).
   Lưu chung trong store.edits, khóa riêng nên không đụng vào đơn, nhập lại file không mất:
     'tag:<mã tag>'  = { name, color }
     'tags:<khóa đơn>' = { ids: [mã tag] } */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const NS = (SD.orders = SD.orders || {});
  const DEF = 'tag:';
  const OF = 'tags:';
  const COLORS = ['#e11d48', '#ea580c', '#ca8a04', '#16a34a', '#0891b2', '#2563eb', '#7c3aed', '#db2777', '#64748b'];

  const colorOk = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : COLORS[COLORS.length - 1]);
  /* chữ trắng hay đen trên nền màu, theo độ sáng của nền */
  const inkOf = (color) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(colorOk(color).slice(i, i + 2), 16));
    return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? '#1f2430' : '#ffffff';
  };

  /* mọi tag đang có, xếp theo tên */
  const list = (edits) => Object.entries(edits || {})
    .filter(([k]) => k.startsWith(DEF))
    .map(([k, v]) => ({ id: k.slice(DEF.length), name: v.name, color: colorOk(v.color) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  const idsOf = (edits, key) => ((edits && edits[OF + key]) || {}).ids || [];
  /* tag của một đơn; tag đã xóa thì không hiện (hoàn tác xóa là hiện lại) */
  const of = (edits, key, all) => {
    const ids = idsOf(edits, key);
    return (all || list(edits)).filter((t) => ids.includes(t.id));
  };

  /* lỗi của tên tag, chuỗi rỗng là được. id = tag đang sửa */
  const nameError = (name, all, id) => {
    const n = String(name || '').trim();
    if (!n) return 'Chưa nhập tên tag.';
    return all.some((t) => t.id !== id && t.name.toLowerCase() === n.toLowerCase()) ? 'Đã có tag tên này.' : '';
  };

  const saveChanges = (id, name, color) => ({ edits: { [DEF + id]: { name: String(name).trim(), color: colorOk(color) } } });
  const removeChanges = (id) => ({ edits: { [DEF + id]: null } });
  const assignChanges = (key, ids) => ({ edits: { [OF + key]: ids.length ? { ids: [...ids] } : null } });

  NS.tags = { COLORS, inkOf, list, idsOf, of, nameError, saveChanges, removeChanges, assignChanges };
  if (typeof module !== 'undefined' && module.exports) module.exports = NS.tags;
})(typeof window !== 'undefined' ? window : globalThis);
