/* Đơn hàng Doanh số Online: đọc file KiotViet (đơn sàn) và mshopkeeper (đơn chat, website), gộp theo đơn.
   Giữ cả thông tin giao hàng (người nhận, điện thoại, địa chỉ, ghi chú) để xem được phiếu hóa đơn. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  /* ================= đọc file ================= */
  const clean = (v) => (v === null || v === undefined ? '' : String(v).trim());
  const num = (v) => {
    if (typeof v === 'number') return v;
    const n = Number(clean(v).replace(/[.\s]/g, '').replace(',', '.'));
    return isFinite(n) ? n : 0;
  };
  const pad = (n) => String(n).padStart(2, '0');
  /* ngày giờ trong Excel là số serial; bản chữ thì dạng dd/mm/yyyy hh:mm. Trả 'YYYY-MM-DDTHH:mm' */
  function stamp(v) {
    if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400) * 1000).toISOString().slice(0, 16);
    const s = clean(v);
    let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(s);
    if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}T${pad(m[4] || 0)}:${m[5] || '00'}`;
    m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?/.exec(s);
    return m ? m[1] + 'T' + (m[2] || '00:00') : '';
  }
  const CHANNEL_NAMES = { shopee: 'Shopee', tiktok: 'TikTok', 'tiktok shop': 'TikTok', lazada: 'Lazada', facebook: 'Facebook', zalo: 'Zalo', instagram: 'Instagram', website: 'Website' };
  const channel = (v) => CHANNEL_NAMES[clean(v).toLowerCase()] || clean(v) || 'Không ghi kênh';

  /* bỏ ô trống để dữ liệu lưu gọn */
  const compact = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== 0 && v !== false && v !== null && v !== undefined));
  const day = (v) => stamp(v).slice(0, 10);
  /* bản xuất mshopkeeper đặt tên cột địa chỉ mỗi nơi một kiểu: nhận theo chữ trong tiêu đề, ưu tiên cột của người nhận,
     nối thêm phường/quận/tỉnh nếu tách cột. File không có cột nào thì bỏ trống */
  const isAddr = (c) => /địa chỉ|^đ\/c|dia chi|address/i.test(c) && !/lấy hàng|cửa hàng|chi nhánh|e-?mail/i.test(c);
  const isArea = (c) => /^(phường|xã|quận|huyện|tỉnh|thành phố|khu vực)/i.test(c);
  function address(r, head) {
    const named = head.map((c) => [c, c.normalize('NFC')]);
    const cols = named.filter(([, n]) => isAddr(n)).sort((a, b) => /người nhận|giao/i.test(b[1]) - /người nhận|giao/i.test(a[1]));
    const main = cols.map(([c]) => clean(r(c))).find(Boolean);
    if (!main) return '';
    return [main, ...named.filter(([, n]) => isArea(n)).map(([c]) => clean(r(c))).filter((v) => v && !main.includes(v))].join(', ');
  }

  const FORMATS = [
    { src: 'KiotViet', need: ['Mã đặt hàng', 'Thời gian', 'Đối tác giao hàng', 'Mã hàng', 'Tên hàng', 'Số lượng', 'Đơn giá', 'Giảm giá', 'Giá bán', 'Thành tiền'],
      id: 'Mã đặt hàng',
      order: (r) => Object.assign({ t: stamp(r('Thời gian')), ch: channel(r('Đối tác giao hàng')), st: clean(r('Trạng thái')), voucher: num(r('Giảm giá phiếu đặt')) }, compact({
        other: num(r('Thu khác')),
        cust: clean(r('Người nhận')) || clean(r('Tên khách hàng')), tel: clean(r('Điện thoại (Người nhận)')) || clean(r('Điện thoại')),
        addr: [clean(r('Địa chỉ (Người nhận)')), clean(r('Khu vực (Người nhận)'))].filter(Boolean).join(', ') || clean(r('Địa chỉ (Khách hàng)')),
        note: clean(r('Ghi chú')), by: clean(r('Người tạo')), seller: clean(r('Người nhận đặt')), ship: day(r('Thời gian giao hàng')),
        partner: clean(r('Đối tác giao hàng')), fee: num(r('Phí trả ĐTGH (trả ĐT)')), paid: num(r('Khách đã trả')), inv: clean(r('Mã hóa đơn')),
      })),
      /* KiotViet ghi giảm giá trên 1 sản phẩm */
      line: (r) => { const q = num(r('Số lượng')), price = num(r('Đơn giá')); return Object.assign({ sku: clean(r('Mã hàng')), name: clean(r('Tên hàng')), q, price, gross: price * q, disc: num(r('Giảm giá')) * q, unit: num(r('Giá bán')), total: num(r('Thành tiền')) }, compact({ unitName: clean(r('ĐVT')) })); } },
    { src: 'mshopkeeper', need: ['Ngày', 'Số HĐ', 'Mã SKU', 'Tên hàng hóa', 'Số lượng', 'Đơn giá', 'Tiền hàng', 'Khuyến mại', 'Tổng', 'Kênh bán hàng'],
      id: 'Số HĐ',
      order: (r, head) => Object.assign({ t: stamp(r('Ngày')), ch: channel(r('Kênh bán hàng')), st: clean(r('Trạng thái')), voucher: 0 }, compact({
        cust: clean(r('Người nhận')), tel: clean(r('SĐT')), addr: address(r, head), note: clean(r('Ghi chú')), by: clean(r('Thu ngân')), seller: clean(r('NV bán hàng')),
        ship: day(r('Ngày giao hàng')), partner: clean(r('Đối tác giao hàng')), fee: num(r('Phí GH trả đối tác')), cod: clean(r('Thu hộ')) === 'Có',
      })),
      /* mshopkeeper ghi khuyến mại cho cả dòng */
      line: (r) => { const q = num(r('Số lượng')), total = num(r('Tổng')); return Object.assign({ sku: clean(r('Mã SKU')), name: clean(r('Tên hàng hóa')), q, price: num(r('Đơn giá')), gross: num(r('Tiền hàng')), disc: num(r('Khuyến mại')), unit: q ? total / q : 0, total }, compact({ unitName: clean(r('ĐVT')) })); } },
  ];

  /* rows: mảng các dòng của sheet đầu tiên. Trả { src, orders, nLines } */
  function parse(rows) {
    for (const f of FORMATS) {
      const hi = rows.slice(0, 15).findIndex((r) => { const h = (r || []).map(clean); return f.need.every((c) => h.includes(c)); });
      if (hi < 0) continue;
      const head = rows[hi].map(clean);
      const at = {};
      head.forEach((c, i) => { if (!(c in at)) at[c] = i; });
      const orders = {};
      let nLines = 0;
      for (const row of rows.slice(hi + 1)) {
        const r = (c) => (at[c] === undefined ? null : row[at[c]]);
        const id = clean(r(f.id));
        const sku = clean(r(f.src === 'KiotViet' ? 'Mã hàng' : 'Mã SKU'));
        if (!id || !sku) continue; // dòng tổng cuối file
        const key = f.src + ':' + id;
        const o = orders[key] || (orders[key] = Object.assign({ src: f.src, id, lines: [] }, f.order(r, head)));
        if (!o.t) continue;
        o.lines.push(f.line(r));
        nLines++;
      }
      return { src: f.src, orders, nLines };
    }
    throw new Error('Không nhận ra mẫu file. Cần file chi tiết đặt hàng của KiotViet hoặc thống kê hàng hóa theo đơn hàng của mshopkeeper.');
  }

  /* mỗi dòng hàng kèm thông tin đơn; giảm giá trên phiếu được chia cho các dòng theo thành tiền */
  function flatten(orders, edits) {
    const out = [];
    for (const [key, o] of Object.entries(SD.dailyEdits.apply(orders, edits))) {
      const sum = o.lines.reduce((a, l) => a + l.total, 0);
      o.lines.forEach((l) => {
        const share = sum ? (o.voucher * l.total) / sum : 0;
        const extra = sum ? ((o.other || 0) * l.total) / sum : 0;
        out.push(Object.assign({ key, id: o.id, src: o.src, d: o.t.slice(0, 10), time: o.t.slice(11), ch: o.ch, st: o.st, voucher: share, net: l.total - share + extra }, l));
      });
    }
    return out;
  }
  /* công tắc Chưa VAT / Gồm VAT của các trang báo cáo Online: giá đơn mshopkeeper (và đơn gõ tay) đã gồm VAT, KiotViet chưa VAT.
     Chỉ đổi bản dùng để tính báo cáo; đơn lưu, trang Đơn hàng và phiếu hóa đơn giữ số tiền thật */
  const NET_SRC = 'KiotViet';
  const MONEY = ['price', 'gross', 'disc', 'unit', 'total', 'voucher', 'net'];
  function vatLines(lines, gross, rate) {
    return lines.map((l) => {
      const has = l.src === NET_SRC ? 1 : rate, want = gross ? rate : 1;
      if (has === want) return l;
      const out = Object.assign({}, l, { listPrice: l.price }); // giá thật trên đơn, dùng khi khai sản phẩm mới từ đơn
      for (const k of MONEY) if (out[k]) out[k] = (out[k] * want) / has;
      return out;
    });
  }
  /* dòng hàng theo cơ sở VAT đang chọn; chỉ gọi ở trang có công tắc (route.vat) */
  const reportLines = (orders, edits) => vatLines(flatten(orders, edits), SD.vat.on(), SD.vat.RATE);
  const vatNote = () => `Số ${SD.vat.word()}: giá đơn mshopkeeper và đơn gõ tay đã gồm VAT 8%, đơn KiotViet là giá chưa VAT.`;
  const isCancel = (st) => /hủy|huỷ|hoàn trả|trả hàng|thất bại/i.test(st);
  /* mshopkeeper: hàng chuyển hoàn là một phiếu riêng số âm, cộng vào thì trừ đúng doanh thu. Đơn số dương mang trạng thái này coi như đã hủy.
     x: dòng hàng hoặc đơn (cần st, q) */
  const isReturn = (st) => /chuyển hoàn/i.test(st);
  const dropped = (x) => isCancel(x.st) || (isReturn(x.st) && !(x.q < 0));
  const isDraft = (st) => /tạm/i.test(st);

  /* File xuất mỗi lần là của cả tháng: bỏ hết đơn cùng nguồn trong (các) tháng có trong file rồi nhận đơn của file,
     để đơn đã hủy hoặc đã xóa không còn sót lại. done: nguồn + tháng đã thay trong cùng lượt nhập (file bị tách đôi). */
  function replaceMonths(orders, incoming, done) {
    const scope = (o) => o.src + ':' + o.t.slice(0, 7);
    const covered = new Set(Object.values(incoming).filter((o) => o.t).map(scope).filter((s) => !done.has(s)));
    const next = {}, old = [];
    for (const [k, o] of Object.entries(orders)) {
      if (o.t && covered.has(scope(o))) old.push(Object.assign({ key: k }, o));
      else next[k] = o;
    }
    Object.assign(next, incoming);
    const last = (list) => list.reduce((a, o) => (o.t.slice(0, 10) > a ? o.t.slice(0, 10) : a), '');
    return {
      orders: next, scopes: [...covered], old: old.length,
      removed: old.filter((o) => !incoming[o.key]).map((o) => o.id),
      lastOld: last(old), lastNew: last(Object.values(incoming).filter((o) => o.t && covered.has(scope(o)))),
    };
  }

  /* tính trước kết quả khi ghi lần lượt các file, không đụng vào orders gốc.
     items: [{ res, include }]; file bỏ qua vẫn được tính số để xem nhưng không cộng vào next. */
  function plan(orders, items, edits) {
    let next = Object.assign({}, orders);
    const done = new Set();
    const out = items.map((item) => {
      const incoming = item.res.orders;
      const scope = (o) => o.src + ':' + o.t.slice(0, 7);
      const scopes = [...new Set(Object.values(incoming).filter((o) => o.t).map(scope))];
      const stat = (all) => {
        const pick = Object.fromEntries(Object.entries(all).filter(([, o]) => o.t && scopes.includes(scope(o))));
        const list = flatten(pick, edits);
        return {
          n: Object.keys(pick).length, lines: list.length,
          rev: list.reduce((a, l) => a + (dropped(l) ? 0 : l.net), 0),
          last: Object.values(pick).reduce((a, o) => (o.t.slice(0, 10) > a ? o.t.slice(0, 10) : a), ''),
        };
      };
      const r = replaceMonths(next, incoming, done);
      const why = [];
      if (r.removed.length > r.old * 0.2) why.push(`sẽ bỏ ${r.removed.length}/${r.old} đơn đang có`);
      if (r.lastNew < r.lastOld) why.push(`đơn mới nhất là ${SD.u ? SD.u.dateVN(r.lastNew) : `${r.lastNew.slice(8, 10)}/${r.lastNew.slice(5, 7)}/${r.lastNew.slice(2, 4)}`}, cũ hơn dữ liệu đang có`);
      const info = { item, scopes, before: stat(next), after: stat(r.orders), added: Object.keys(incoming).filter((k) => !next[k]).length, removed: r.removed, why };
      if (item.include) { next = r.orders; r.scopes.forEach((x) => done.add(x)); }
      return info;
    });
    return { next, items: out };
  }

  /* mỗi đơn một dòng (danh sách Đơn hàng và phiếu hóa đơn). orders: đơn đã áp chỉnh sửa */
  const orderType = (o) => (o.cust || o.partner ? 'Giao hàng' + (o.cod ? ', thu hộ' : '') : 'Tại cửa hàng');
  function orderRows(orders) {
    return Object.entries(orders).map(([key, o]) => {
      const sum = (k) => o.lines.reduce((a, l) => a + l[k], 0);
      return Object.assign({}, o, {
        key, d: o.t.slice(0, 10), time: o.t.slice(11), type: orderType(o),
        q: sum('q'), gross: sum('gross'), disc: sum('disc'), net: sum('total') - (o.voucher || 0) + (o.other || 0),
        edited: o.lines.some((l) => l.edited),
      });
    });
  }

  const MANUAL = 'Nhập tay'; // nguồn của đơn gõ tay, file import không đụng tới
  const STATUSES = ['Hoàn thành', 'Lưu tạm', 'Chờ giao hàng', 'Đang giao hàng', 'Chờ thu COD', 'Đã hủy'];
  const CHANNELS = ['Facebook', 'Instagram', 'Zalo', 'Website', 'Shopee', 'TikTok', 'Lazada'];

  SD.daily = { MANUAL, STATUSES, CHANNELS, parse, flatten, vatLines, reportLines, vatNote, orderRows, replaceMonths, plan, stamp, isCancel, isReturn, dropped, isDraft };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD.daily;
})(typeof window !== 'undefined' ? window : globalThis);

