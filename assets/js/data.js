/* data.js — bộ dữ liệu (doanh thu + tồn kho), ghép file mới vào dữ liệu cũ, lưu IndexedDB.
 * Không phụ thuộc DOM (trừ phần lưu trữ) nên dùng được cả trong Node.
 */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const P = () => SD.parse;

  const emptySales = () => ({ v: 1, updatedAt: null, products: {}, months: {}, log: [] });
  const emptyInv = () => ({ v: 1, updatedAt: null, asOf: null, period: null, src: null, rows: [], history: [] });

  const monthEnd = (m) => {
    const [y, mo] = m.split('-').map(Number);
    return P().iso(y, mo, P().daysInMonth(y, mo));
  };
  const dayOf = (iso) => +iso.slice(8, 10);
  const coverDays = (cover) => dayOf(cover.to) - dayOf(cover.from) + 1;
  const isPartial = (m, cover) => cover.to < monthEnd(m);
  const sumRev = (rows) => rows.reduce((a, r) => a + r[2], 0);
  const sumQty = (rows) => rows.reduce((a, r) => a + r[1], 0);

  /* ----- Xem trước tác động của file doanh thu (chưa ghi) ----- */
  function previewSales(sales, parsed) {
    const old = sales.months[parsed.month];
    const issues = [];
    const info = {
      month: parsed.month,
      fileName: parsed.fileName,
      newCover: parsed.cover,
      newRows: parsed.rows.length,
      newRev: parsed.totals.r,
      newQty: parsed.totals.q,
      isNew: !old,
      newSkus: parsed.rows.filter((r) => !sales.products[r[0]]).length,
      issues,
    };
    if (old) {
      info.oldCover = old.cover;
      info.oldRows = old.rows.length;
      info.oldRev = sumRev(old.rows);
      info.oldQty = sumQty(old.rows);
      info.dRev = info.newRev - info.oldRev;
      info.dQty = info.newQty - info.oldQty;
      const newSet = new Set(parsed.rows.map((r) => r[0]));
      const missing = old.rows.filter((r) => !newSet.has(r[0]));
      info.missingRev = sumRev(missing);
      info.missingCount = missing.length;
      if (parsed.cover.to < old.cover.to)
        issues.push({
          level: 'error',
          text: `File mới chỉ đến ${fmtD(parsed.cover.to)}, cũ hơn dữ liệu đang có (đến ${fmtD(old.cover.to)}). Nhiều khả năng chọn nhầm file.`,
        });
      else if (parsed.rows[0]?.length > 9 && !hasKm(old))
        issues.push({ level: 'info', text: 'File này bổ sung số khuyến mãi từng món.' });
      else if (parsed.cover.to === old.cover.to && Math.abs(info.dRev) < 1 && info.newRows === info.oldRows)
        issues.push({ level: 'info', text: 'Giống hệt dữ liệu đang có — không có gì thay đổi.' });
      if (info.newRev < info.oldRev * 0.97 && parsed.cover.to >= old.cover.to)
        issues.push({
          level: 'warn',
          text: `Doanh thu mới thấp hơn cũ ${fmtN(info.oldRev - info.newRev)} dù ngày dữ liệu không lùi. Kiểm tra lại bộ lọc cửa hàng khi xuất file.`,
        });
    }
    if (old && old.days && !parsed.days)
      issues.push({ level: 'error', text: 'File này không có số theo ngày. Ghi vào sẽ mất số theo ngày đang có của tháng này.' });
    else if (!parsed.days)
      issues.push({ level: 'warn', text: 'File này không có số theo ngày: tab "Theo ngày" sẽ không có SUNDAY. Nên dùng file "Chi tiết doanh thu theo hóa đơn và mặt hàng".' });
    if (parsed.cover.from !== P().iso(+parsed.month.slice(0, 4), +parsed.month.slice(5), 1))
      issues.push({ level: 'warn', text: 'File không bắt đầu từ ngày 1 của tháng — số liệu tháng sẽ thiếu.' });
    for (const w of parsed.warnings || []) issues.push({ level: 'warn', text: w });
    return info;
  }

  const fmtN = (n) => Math.round(n).toLocaleString('vi-VN');
  const fmtD = (iso) => (SD.u ? SD.u.dateVN(iso) : iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(2, 4)); // node không có giao diện

  /* file nhiều tháng là file bù lịch sử: tháng đã đủ ngày thì chỉ thêm số theo ngày. File chi tiết dùng mã hàng lúc bán,
     file theo mặt hàng dùng mã hiện tại, thay cả tháng sẽ tách lịch sử một mã thành hai */
  /* tháng đã có khuyến mãi từng món chưa: dòng theo ngày (nếu có) hoặc dòng tháng dài hơn 9 số */
  const hasKm = (mo) => [mo.rows[0], ...Object.values(mo.days || {}).slice(0, 1).map((d) => d.rows[0])].some((r) => r && r.length > 9);

  const daysOnly = (sales, parsed) => {
    const old = sales.months[parsed.month];
    return !!(parsed.days && old && old.cover.to >= monthEnd(parsed.month));
  };
  function addDays(sales, parsed, now) {
    now = now || new Date().toISOString();
    Object.assign(sales.months[parsed.month], { days: parsed.days, at: now });
    for (const [sku, p] of Object.entries(parsed.products)) if (!sales.products[sku]) sales.products[sku] = p;
    sales.updatedAt = now;
    return sales;
  }

  /* ----- Ghi file doanh thu vào bộ dữ liệu: thay nguyên cả tháng ----- */
  function applySales(sales, parsed, now) {
    now = now || new Date().toISOString();
    sales.months[parsed.month] = {
      cover: parsed.cover,
      rows: parsed.rows,
      src: parsed.fileName,
      at: now,
    };
    if (parsed.days) sales.months[parsed.month].days = parsed.days;
    for (const [sku, p] of Object.entries(parsed.products)) sales.products[sku] = p;
    sales.updatedAt = now;
    sales.log = sales.log || [];
    sales.log.unshift({
      at: now,
      type: 'sales',
      month: parsed.month,
      to: parsed.cover.to,
      file: parsed.fileName,
      rows: parsed.rows.length,
      rev: parsed.totals.r,
    });
    sales.log.length = Math.min(sales.log.length, 200);
    return sales;
  }

  /* ----- Tồn kho: thay cả ảnh chụp, giữ lịch sử tổng ----- */
  function previewInventory(inv, parsed) {
    const issues = [];
    const tot = inventoryTotals(parsed.rows);
    const info = { fileName: parsed.fileName, asOf: parsed.asOf, rows: parsed.rows.length, tot, issues, old: null };
    if (inv.asOf) {
      info.old = { asOf: inv.asOf, tot: inventoryTotals(inv.rows) };
      if (parsed.asOf && parsed.asOf < inv.asOf)
        issues.push({ level: 'error', text: `File tồn này đến ${fmtD(parsed.asOf)}, cũ hơn tồn đang có (${fmtD(inv.asOf)}).` });
      else if (parsed.asOf === inv.asOf) issues.push({ level: 'info', text: 'Cùng ngày với tồn đang có — sẽ ghi đè.' });
    }
    if (!parsed.asOf) issues.push({ level: 'error', text: 'Không xác định được ngày tồn. Hãy nhập ngày.' });
    for (const w of parsed.warnings || []) issues.push({ level: 'warn', text: w });
    return info;
  }
  // Dòng "mã cha" (không có '-') đã gồm cả các biến thể -> chỉ cộng dòng không có '-' (khớp dòng tổng của file)
  function inventoryTotals(rows) {
    let q = 0, v = 0, n = 0;
    for (const r of rows) if (!r[0].includes('-')) { q += r[10]; v += r[11]; if (r[10] > 0) n++; }
    return { q, v, nParents: n };
  }
  function applyInventory(inv, parsed, now, asOfOverride) {
    now = now || new Date().toISOString();
    const asOf = asOfOverride || parsed.asOf;
    inv.rows = parsed.rows;
    inv.asOf = asOf;
    inv.period = parsed.period;
    inv.src = parsed.fileName;
    inv.updatedAt = now;
    const t = inventoryTotals(parsed.rows);
    inv.history = (inv.history || []).filter((h) => h.d !== asOf);
    inv.history.push({ d: asOf, q: t.q, v: t.v });
    inv.history.sort((a, b) => (a.d < b.d ? -1 : 1));
    return inv;
  }

  /* ----- Lưu cục bộ (IndexedDB) + chọn bản mới hơn ----- */
  const DB_NAME = 'baocaonam', STORE = 'kv';
  function idb() {
    return new Promise((res, rej) => {
      const rq = indexedDB.open(DB_NAME, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
    });
  }
  async function idbGet(k) {
    const db = await idb();
    return new Promise((res, rej) => {
      const r = db.transaction(STORE).objectStore(STORE).get(k);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function idbSet(k, v) {
    const db = await idb();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(v, k);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }
  async function idbDel(k) {
    const db = await idb();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(k);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }

  // chọn bản có updatedAt mới hơn: bản đóng gói trong web (data/*.js) vs bản đã import trên máy này
  async function load() {
    const base = {
      sales: root.__SALES__ || emptySales(),
      inv: root.__INVENTORY__ || emptyInv(),
    };
    const out = { sales: base.sales, inv: base.inv, from: { sales: 'web', inv: 'web' } };
    try {
      const [ls, li] = await Promise.all([idbGet('sales'), idbGet('inv')]);
      if (ls && (ls.updatedAt || '') > (base.sales.updatedAt || '')) { out.sales = ls; out.from.sales = 'local'; }
      if (li && (li.updatedAt || '') > (base.inv.updatedAt || '')) { out.inv = li; out.from.inv = 'local'; }
    } catch (e) { console.warn('IndexedDB không dùng được', e); }
    return out;
  }
  const saveSales = (s) => idbSet('sales', s);
  const saveInv = (i) => idbSet('inv', i);
  /* xóa bản import trên máy; bản lưu từ Drive thì tải lại được. keepUndo: giữ một bản để Hoàn tác.
     Đăng xuất, đổi người gọi không tham số: không để lại số liệu nào trên máy */
  async function resetLocal(keepUndo, keep = []) {
    if (keepUndo) await idbSet('reset_backup', { sales: await idbGet('sales'), inv: await idbGet('inv'), unpushed: await idbGet('unpushed') });
    else await idbDel('reset_backup');
    /* hóa đơn từng tháng: còn Hoàn tác hoặc còn chưa gửi thì giữ, mốc lần nhập lệch thì web tự bỏ qua */
    if (!keepUndo && !keep.includes('unpushed') && root.IDBKeyRange) { await idbDel(root.IDBKeyRange.bound('bills:', 'bills:\uffff')); await idbDel('unpushed_bills'); }
    for (const k of ['sales', 'inv', 'cloud_products', 'cloud_orders', 'cloud_customers', 'orders_base', 'orders_rev', 'cloud_marketing', 'cloud_targets', 'cloud_adtags', 'mkt_todo', 'unpushed']) if (!keep.includes(k)) await idbDel(k);
  }
  async function undoReset() {
    const back = (await idbGet('reset_backup')) || {};
    for (const k of ['sales', 'inv', 'unpushed']) if (back[k]) await idbSet(k, back[k]); // unpushed: để còn tự đẩy lại và hỏi trước khi xóa
    await idbDel('reset_backup');
  }
  /* đơn hàng hằng ngày (trang Bán hàng hằng ngày) */
  const loadOrders = () => idbGet('orders').then((o) => o || { orders: {}, files: [], updatedAt: null }).catch(() => ({ orders: {}, files: [], updatedAt: null }));
  const saveOrders = (o) => idbSet('orders', o);

  /* ----- Cài đặt ----- */
  const DEFAULT_SETTINGS = {
    leadDays: 30, // thời gian chờ hàng về
    coverDays: 45, // muốn đủ hàng bán thêm bao nhiêu ngày sau khi hàng về
    velMonths: 3, // tính tốc độ bán trên N tháng gần nhất
    minSold: 3, // chỉ cảnh báo mã cha bán ≥ N cái trong cửa sổ tính
    minSoldKid: 2, // và từng biến thể bán ≥ N cái
    overDays: 180, // tồn lớn hơn N ngày bán => dư
    // địa chỉ Web App Apps Script (không bí mật: không có mã thì chỉ nhận về "Sai mã bí mật")
    cloudUrl: 'https://script.google.com/macros/s/AKfycbyDizb6djBVDybclHuzCHEPEaF9XJoVH0DBzG-NPVv6uvWqHeJPz6hnXOoyUWZm_HI/exec',
    cloudKey: '',
    cloudRole: null, // 'write' | 'view' | 'sales' | 'marketing' — do máy chủ báo lại (kèm cloudPerms, cloudUser)
  };
  function getSettings() {
    let s;
    try { s = Object.assign({}, DEFAULT_SETTINGS, JSON.parse(localStorage.getItem('bcn_settings') || '{}')); }
    catch (e) { s = Object.assign({}, DEFAULT_SETTINGS); }
    if (!s.cloudUrl) s.cloudUrl = DEFAULT_SETTINGS.cloudUrl;
    return s;
  }
  function setSettings(s) { localStorage.setItem('bcn_settings', JSON.stringify(s)); }

  /* ----- Đồng bộ đám mây (Google Apps Script -> Drive), tùy chọn ----- */
  async function cloudCall(url, key, action, payload) {
    const body = JSON.stringify({ key, action, payload });
    const r = await fetch(url, { method: 'POST', body, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow' });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'Apps Script trả lỗi');
    return j;
  }

  SD.data = {
    emptySales, emptyInv, previewSales, applySales, previewInventory, applyInventory, inventoryTotals,
    load, saveSales, saveInv, loadOrders, saveOrders, resetLocal, undoReset, kvGet: idbGet, kvSet: idbSet, getSettings, setSettings, DEFAULT_SETTINGS, cloudCall,
    monthEnd, coverDays, isPartial, sumRev, sumQty, fmtN, fmtD, daysOnly, addDays,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.data;
})(typeof window !== 'undefined' ? window : globalThis);
