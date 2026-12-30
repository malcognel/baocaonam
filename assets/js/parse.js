/* parse.js — đọc file xuất từ phần mềm bán hàng (KiotViet-like).
 * Dùng chung cho trình duyệt và Node (tools/build-data.mjs) để hai nơi không lệch nhau.
 * Cần XLSX (SheetJS) truyền vào từ ngoài.
 */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});

  // Kênh bán: mã trong file -> chỉ số cột trong dòng dữ liệu
  const CHANNELS = [
    { id: 'off', key: '184TP', name: 'Offline Hội An', short: 'Offline' },
    { id: 'kg', key: 'KYGOI', name: 'Ký gửi', short: 'Ký gửi' },
    { id: 'onl', key: 'ONLINE', name: 'Online', short: 'Online' },
  ];

  /* Danh sách cửa hàng xếp theo doanh thu giảm dần (V.setChOrder); bằng nhau thì theo thứ tự này. Chỉ số cột dữ liệu vẫn theo CHANNELS */
  const ORDER = [2, 0, 1];

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const num = (v) => {
    if (v === null || v === undefined || v === '') return 0;
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    const s = String(v).replace(/[\s,]/g, '');
    const n = Number(s);
    return isFinite(n) ? n : 0;
  };
  const txt = (v) => (v === null || v === undefined ? '' : String(v).trim());
  const norm = (s) =>
    txt(s)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();

  function daysInMonth(y, m) {
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }

  // "Từ ngày: 01/12/2026 Đến ngày: 31/12/2026"
  function parsePeriod(line) {
    const m = /(\d{1,2})\/(\d{1,2})\/(\d{4}).*?(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(txt(line));
    if (!m) return null;
    return { from: iso(+m[3], +m[2], +m[1]), to: iso(+m[6], +m[5], +m[4]) };
  }

  // Gợi ý "đến ngày" từ tên file: "(den 14-12)", "Đến ngày 15.12.26"
  function hintDateFromName(name, refYear) {
    const s = txt(name);
    let m = /(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4}|\d{2})(?!\d)/.exec(s.replace(/\.xlsx?$|\.csv$/i, ''));
    if (m) {
      let y = +m[3];
      if (y < 100) y += 2000;
      return iso(y, +m[2], +m[1]);
    }
    m = /(?:den|đến|đen)\s*(?:ngay|ngày)?\s*(\d{1,2})[.\-/](\d{1,2})/i.exec(s);
    if (m && refYear) return iso(refYear, +m[2], +m[1]);
    return null;
  }

  function parentOf(sku) {
    if (!sku) return sku;
    if (sku.startsWith('FEE:')) return sku;
    return sku.split('-')[0];
  }

  function sheetRows(XLSX, data, isCsv) {
    const wb = isCsv
      ? XLSX.read(data, { type: 'string', raw: true })
      : XLSX.read(data, { type: data instanceof ArrayBuffer || ArrayBuffer.isView(data) ? 'array' : 'buffer' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: false });
  }

  /* ---------- Doanh thu theo mặt hàng (xlsx của phần mềm) ---------- */
  function parseSalesSheet(rows, fileName, opts) {
    opts = opts || {};
    const warnings = [];
    let hdr = rows.findIndex((r) => norm(r[0]) === 'ma sku');
    if (hdr < 0) throw new Error('Không thấy dòng tiêu đề "Mã SKU". Đây có phải file "Doanh thu theo mặt hàng"?');
    const title = rows.slice(0, hdr).map((r) => txt(r[0])).join(' | ');
    if (!/doanh thu theo mat hang/.test(norm(title))) warnings.push('Tiêu đề file không phải "DOANH THU THEO MẶT HÀNG".');

    let period = null;
    for (let i = 0; i < hdr; i++) {
      period = parsePeriod(rows[i][0]);
      if (period) break;
    }
    if (!period) throw new Error('Không đọc được khoảng ngày "Từ ngày … Đến ngày …" ở đầu file.');
    const [fy, fm] = period.from.split('-').map(Number);
    const [ty, tm] = period.to.split('-').map(Number);
    if (fy !== ty || fm !== tm)
      throw new Error(`File trải nhiều tháng (${period.from} → ${period.to}). Hãy xuất riêng từng tháng một.`);
    const month = `${fy}-${pad(fm)}`;

    const head = rows[hdr];
    const col = {};
    head.forEach((h, i) => {
      const k = norm(h);
      if (k === 'ma sku') col.sku = i;
      else if (k === 'ma vach') col.barcode = i;
      else if (k === 'ten hang hoa') col.name = i;
      else if (k === 'don vi tinh') col.unit = i;
      else if (k === 'nhom hang hoa') col.group = i;
      else if (k === 'thuong hieu') col.brand = i;
    });
    if (col.sku === undefined || col.name === undefined) throw new Error('Thiếu cột Mã SKU / Tên hàng hóa.');
    // các cột kênh: ô có chữ ở dòng hdr, từ cột 6 trở đi; mỗi kênh chiếm 2 cột (SL bán, Doanh thu)
    const chanCols = [];
    let totalCol = null;
    for (let i = 0; i < head.length; i++) {
      const k = norm(head[i]);
      if (!k || i <= (col.brand ?? col.group ?? 5)) continue;
      if (k === 'tong') totalCol = i;
      else {
        const ch = CHANNELS.find((c) => c.key.toLowerCase() === k);
        if (ch) chanCols.push({ idx: i, ch });
        else warnings.push(`Kênh lạ "${txt(head[i])}" — chưa tính vào kênh nào (vẫn nằm trong Tổng).`);
      }
    }
    if (totalCol === null) throw new Error('Không thấy cột "Tổng".');

    const map = new Map();
    const products = {};
    let fileTotalRev = null;
    let fileTotalQty = null;
    for (let i = hdr + 2; i < rows.length; i++) {
      const r = rows[i];
      const sku0 = txt(r[col.sku]);
      const name = txt(r[col.name]);
      if (!sku0 && !name) {
        // dòng tổng cuối file
        if (num(r[totalCol + 1]) || num(r[totalCol])) {
          fileTotalQty = num(r[totalCol]);
          fileTotalRev = num(r[totalCol + 1]);
        }
        continue;
      }
      const sku = sku0 || 'FEE:' + name;
      const group = txt(r[col.group]) || 'Nhóm khác';
      const q = num(r[totalCol]);
      const rev = num(r[totalCol + 1]);
      const ch = [0, 0, 0, 0, 0, 0]; // off q,r  kg q,r  onl q,r
      for (const { idx, ch: c } of chanCols) {
        const p = CHANNELS.indexOf(c) * 2;
        ch[p] += num(r[idx]);
        ch[p + 1] += num(r[idx + 1]);
      }
      let row = map.get(sku);
      if (!row) {
        row = [sku, 0, 0, 0, 0, 0, 0, 0, 0];
        map.set(sku, row);
      }
      row[1] += q;
      row[2] += Math.round(rev);
      for (let k = 0; k < 6; k++) row[3 + k] += k % 2 ? Math.round(ch[k]) : ch[k];
      if (!products[sku]) products[sku] = [name, group, txt(r[col.unit]), parentOf(sku)];
    }
    const out = [...map.values()].filter((r) => r.slice(1).some((v) => v !== 0)); // tổng 0 nhưng từng kênh khác 0 vẫn giữ
    const sumRev = out.reduce((a, r) => a + r[2], 0);
    const sumQty = out.reduce((a, r) => a + r[1], 0);
    if (fileTotalRev !== null && Math.abs(fileTotalRev - sumRev) > 5)
      warnings.push(`Tổng doanh thu cộng lại (${sumRev}) lệch dòng tổng của file (${fileTotalRev}).`);

    // ngày dữ liệu đến: ưu tiên gợi ý trong tên file, nếu không thì min(đến ngày trong file, hôm qua)
    const hint = hintDateFromName(fileName, fy);
    const dim = daysInMonth(fy, fm);
    let to = period.to;
    let toSource = 'file';
    if (hint && hint.slice(0, 7) === month && hint <= period.to) {
      to = hint;
      toSource = 'tên file';
    } else if (opts.today) {
      const y = new Date(opts.today + 'T00:00:00Z');
      y.setUTCDate(y.getUTCDate() - 1);
      const yest = iso(y.getUTCFullYear(), y.getUTCMonth() + 1, y.getUTCDate());
      if (yest < to && yest >= period.from) {
        to = yest;
        toSource = 'hôm qua (file ghi cả tháng nhưng chưa hết tháng)';
      } else if (yest < period.from && to > period.from) { // nhập đúng ngày đầu kỳ: chưa ngày nào đủ
        to = period.from;
        toSource = 'ngày đầu kỳ (file ghi cả tháng nhưng mới bắt đầu)';
      }
    }
    return {
      kind: 'sales',
      fileName,
      month,
      period,
      daysInMonth: dim,
      cover: { from: period.from, to },
      toSource,
      rows: out,
      products,
      totals: { q: sumQty, r: sumRev },
      warnings,
      channelsFound: chanCols.map((c) => c.ch.id),
    };
  }

  /* ---------- CSV gộp nhiều tháng (cột "Tháng") ---------- */
  function parseSalesCsv(rows, fileName) {
    const warnings = [];
    const hdr = rows.findIndex((r) => norm(r[0]) === 'thang');
    if (hdr < 0) throw new Error('CSV không có cột "Tháng".');
    const head = rows[hdr].map(norm);
    const ix = (pred) => head.findIndex(pred);
    const c = {
      m: 0,
      sku: ix((h) => h === 'ma sku'),
      name: ix((h) => h === 'ten hang hoa'),
      unit: ix((h) => h === 'don vi tinh'),
      group: ix((h) => h === 'nhom hang hoa'),
      q: ix((h) => h === 'tong sl ban'),
      r: ix((h) => h === 'tong doanh thu'),
    };
    const chIdx = CHANNELS.map((ch) => ({
      q: ix((h) => h.includes('(' + ch.key.toLowerCase() + ')') && h.endsWith('sl')),
      r: ix((h) => h.includes('(' + ch.key.toLowerCase() + ')') && h.endsWith('doanh thu')),
    }));
    const months = {};
    const products = {};
    for (let i = hdr + 1; i < rows.length; i++) {
      const r = rows[i];
      const m = txt(r[c.m]);
      if (!/^\d{4}-\d{2}$/.test(m)) continue;
      const name = txt(r[c.name]);
      const sku = txt(r[c.sku]) || 'FEE:' + name;
      const mm = (months[m] = months[m] || new Map());
      let row = mm.get(sku);
      if (!row) mm.set(sku, (row = [sku, 0, 0, 0, 0, 0, 0, 0, 0]));
      row[1] += num(r[c.q]);
      row[2] += Math.round(num(r[c.r]));
      chIdx.forEach((ci, k) => {
        if (ci.q >= 0) row[3 + k * 2] += num(r[ci.q]);
        if (ci.r >= 0) row[4 + k * 2] += Math.round(num(r[ci.r]));
      });
      if (!products[sku]) products[sku] = [name, txt(r[c.group]) || 'Nhóm khác', txt(r[c.unit]), parentOf(sku)];
    }
    const out = Object.keys(months)
      .sort()
      .map((m) => {
        const [y, mo] = m.split('-').map(Number);
        const rowsM = [...months[m].values()].filter((r) => r.slice(1).some((v) => v !== 0));
        return {
          kind: 'sales',
          fileName,
          month: m,
          period: { from: iso(y, mo, 1), to: iso(y, mo, daysInMonth(y, mo)) },
          daysInMonth: daysInMonth(y, mo),
          cover: { from: iso(y, mo, 1), to: iso(y, mo, daysInMonth(y, mo)) },
          toSource: 'csv',
          rows: rowsM,
          products,
          totals: { q: rowsM.reduce((a, r) => a + r[1], 0), r: rowsM.reduce((a, r) => a + r[2], 0) },
          warnings: [],
          channelsFound: ['off', 'kg', 'onl'],
        };
      });
    if (!out.length) throw new Error('CSV không có dòng dữ liệu hợp lệ.');
    return { kind: 'sales-multi', fileName, items: out, warnings };
  }

  /* ---------- Tổng hợp nhập xuất tồn kho ---------- */
  function parseInventorySheet(rows, fileName, opts) {
    opts = opts || {};
    const warnings = [];
    const hdr = rows.findIndex((r) => norm(r[0]) === 'ma sku');
    if (hdr < 0) throw new Error('Không thấy dòng tiêu đề "Mã SKU".');
    const title = rows.slice(0, hdr).map((r) => txt(r[0])).join(' | ');
    if (!/nhap xuat ton/.test(norm(title))) warnings.push('Tiêu đề file không phải "TỔNG HỢP NHẬP XUẤT TỒN KHO".');
    let period = null;
    for (let i = 0; i < hdr; i++) {
      period = parsePeriod(rows[i][0]);
      if (period) break;
    }
    const head = rows[hdr];
    const col = {};
    head.forEach((h, i) => {
      const k = norm(h);
      if (k === 'ma sku') col.sku = i;
      else if (k === 'ten hang hoa') col.name = i;
      else if (k === 'don vi tinh') col.unit = i;
      else if (k === 'nhom hang hoa') col.group = i;
      else if (k === 'ton dau ky') col.open = i;
      else if (k === 'nhap trong ky') col.in = i;
      else if (k === 'xuat trong ky') col.out = i;
      else if (k === 'ton cuoi ky') col.close = i;
      else if (k === 'dang chuyen di') col.transit = i;
      else if (k === 'sap nhan ve') col.incoming = i;
      else if (k === 'nha cung cap') col.supplier = i;
    });
    for (const k of ['sku', 'name', 'close']) if (col[k] === undefined) throw new Error('Thiếu cột bắt buộc: ' + k);
    const g = (r, k) => (col[k] === undefined ? [0, 0] : [num(r[col[k]]), Math.round(num(r[col[k] + 1]))]);
    const out = [];
    const seen = new Set();
    let totalRow = null;
    for (let i = hdr + 2; i < rows.length; i++) {
      const r = rows[i];
      const sku = txt(r[col.sku]);
      if (!sku) {
        if (!txt(r[col.name]) && num(r[col.close])) totalRow = r;
        continue;
      }
      if (seen.has(sku)) {
        warnings.push('Trùng mã SKU trong file tồn: ' + sku);
        continue;
      }
      seen.add(sku);
      const o = g(r, 'open'), n = g(r, 'in'), x = g(r, 'out'), c = g(r, 'close'), t = g(r, 'transit'), p = g(r, 'incoming');
      out.push([
        sku, txt(r[col.name]), txt(r[col.unit]), txt(r[col.group]),
        o[0], o[1], n[0], n[1], x[0], x[1], c[0], c[1], t[0], t[1], p[0], p[1],
        col.supplier === undefined ? '' : txt(r[col.supplier]),
      ]);
    }
    // dòng tổng của file = cộng các dòng "mã cha" (không có "-")
    const parentSet = new Set(out.filter((r) => !r[0].includes('-')).map((r) => r[0]));
    const totQ = out.filter((r) => parentSet.has(r[0].split('-')[0]) && !r[0].includes('-')).reduce((a, r) => a + r[10], 0);
    if (totalRow && Math.abs(num(totalRow[col.close]) - totQ) > 0.5)
      warnings.push(`Tổng tồn cuối kỳ cộng lại (${totQ}) lệch dòng tổng của file (${num(totalRow[col.close])}).`);

    // ngày tồn: tên file "Đến ngày 15.12.26" -> ưu tiên; không có thì "Đến ngày" trong file
    let asOf = hintDateFromName(fileName, period ? +period.to.slice(0, 4) : null);
    let asOfSource = 'tên file';
    if (!asOf && period) {
      asOf = period.to;
      asOfSource = 'file';
      if (opts.today && asOf > opts.today) {
        asOf = opts.today;
        asOfSource = 'hôm nay (file ghi tới cuối tháng)';
      }
    }
    if (period && asOf && asOf > period.to) asOf = period.to;
    return { kind: 'inventory', fileName, period, asOf, asOfSource, rows: out, warnings };
  }

  /* ---------- điểm vào ---------- */
  function detectAndParse(XLSX, data, fileName, opts) {
    const isCsv = /\.csv$/i.test(fileName);
    let rows;
    if (isCsv) {
      let s = typeof data === 'string' ? data : new TextDecoder('utf-8').decode(data);
      s = s.replace(/^﻿/, '');
      rows = sheetRows(XLSX, s, true);
    } else rows = sheetRows(XLSX, data, false);
    const head = rows.slice(0, 12).map((r) => norm(r[0])).join('|');
    if (isCsv || /^thang/.test(norm(rows[0] && rows[0][0]))) return parseSalesCsv(rows, fileName);
    if (head.includes('theo hoa don va mat hang')) return (SD.parse.parseDetailSheet || require('./parse-detail.js'))(rows, fileName, opts);
    if (head.includes('nhap xuat ton')) return parseInventorySheet(rows, fileName, opts);
    if (head.includes('doanh thu theo mat hang')) return parseSalesSheet(rows, fileName, opts);
    // thử theo cột
    const h = rows.find((r) => norm(r[0]) === 'ma sku');
    if (h && h.some((x) => norm(x) === 'ton cuoi ky')) return parseInventorySheet(rows, fileName, opts);
    if (h) return parseSalesSheet(rows, fileName, opts);
    throw new Error('Không nhận ra loại file. Cần "Doanh thu theo mặt hàng" hoặc "Tổng hợp nhập xuất tồn kho".');
  }

  SD.parse = { CHANNELS, ORDER, parentOf, parsePeriod, hintDateFromName, detectAndParse, parseSalesSheet, parseInventorySheet, daysInMonth, norm, iso };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.parse;
})(typeof window !== 'undefined' ? window : globalThis);
