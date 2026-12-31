/* Báo cáo mục tiêu theo cửa hàng của trang Mục tiêu: tổng hợp năm, tháng đang chạy, 12 tháng từng cửa hàng và nhật ký.
   TG.report({ year, every: [{ src, plan, rows }], merge, log }) → { top: [phần tử], bottom: [phần tử] } */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.vat.lens(SD.u); // số ở đây là chưa VAT, lens đổi lúc hiện
  const { h } = U;
  const TG = SD.target;
  const CHANNELS = ['off', 'kg', 'onl'];
  const CLS = { ok: 'ok', near: 'near', bad: 'over' };

  const money = (v) => (v === null || v === undefined || v === 0 ? '–' : U.vnd(v));
  const pct = (v) => (v === null || v === undefined || !isFinite(v) ? '–' : U.pct0(v));
  const col = (k, label, fmt = money) => ({ k, label, num: true, get: (r) => r[k], fmt });
  const badge = (g) => (g ? h('span', { class: 'dl ' + CLS[g[2]] }, g[1]) : '–');
  const card = (title, sub, rows, cols, csv) => SD.vc.card(title, sub, U.dataTable({ rows, cols, quick: false, footer: false, csv }).el); // đã có dòng cộng riêng, không cộng tự động
  const name = (src) => TG.SOURCES[src].name;

  /* các dòng: 3 cửa hàng, cộng SUNDAY, moments, tổng cộng */
  function groups({ every, merge }) {
    const of = (keys) => every.filter((p) => keys.includes(p.src));
    const line = (label, list, strong) => (list.length ? { label, strong, list, rows: merge(list.map((p) => p.rows)) } : null);
    const all = of([...CHANNELS, 'mo']);
    return [
      ...of(CHANNELS).map((p) => line(name(p.src), [p])),
      line('SUNDAY (3 cửa hàng)', of(CHANNELS), true),
      line('moments', of(['mo'])),
      line('Tổng cộng', all, true),
    ].filter(Boolean);
  }

  function yearRows(lines, year) {
    const all = TG.summary(lines[lines.length - 1].rows).target;
    return lines.map((g) => {
      const s = TG.summary(g.rows);
      const base = g.list.reduce((a, p) => a + (p.plan ? p.plan.base : 0), 0);
      const now = g.rows.find((r) => r.state === 'now');
      const pace = now && now.target ? (now.actual || 0) / (now.target * (now.share || 1)) : null;
      return {
        label: g.label, strong: g.strong, target: s.target, part: all ? s.target / all : null, base,
        up: base && s.set === 12 ? s.target / base - 1 : null, actual: s.actual, done: s.actual ? s.done : null, ratio: s.ratio, grade: TG.grade(s.ratio),
        forecast: s.forecast, per: s.perMonth,
        nowTarget: now ? now.target : null, nowActual: now ? now.actual : null, pace,
        need: now && now.target ? Math.max(0, now.target - (now.actual || 0)) : null, year,
      };
    });
  }

  const label = { k: 'label', label: 'Cửa hàng', get: (r) => r.label, fmt: (v, r) => (r && r.strong ? h('b', null, v) : v) };

  function summaryCard(rows, year) {
    return card(`Mục tiêu ${year} theo cửa hàng`, SD.vat.Word() + '. Nền = 12 tháng đủ ngày gần nhất. Nhịp = đã đạt so với mức nên có đến nay', rows, [
      label, col('target', 'Mục tiêu năm'), col('part', 'Tỷ trọng', pct), col('base', 'Nền 12 tháng'), col('up', 'Mục tiêu so nền', (v) => (v === null ? '–' : U.delta(v))),
      col('actual', 'Đã đạt'), col('done', '% mục tiêu', pct), col('ratio', 'Nhịp', pct), { k: 'grade', label: 'Đánh giá', get: (r) => (r.grade ? r.grade[1] : ''), fmt: (v, r) => (r ? badge(r.grade) : '') },
      col('forecast', 'Dự phóng'), col('per', 'Cần mỗi tháng còn lại'),
    ], `muc-tieu-${year}-theo-cua-hang`);
  }

  /* mục tiêu năm đặt cạnh doanh thu thật các năm trước; năm chưa đủ 12 tháng ghi rõ số tháng */
  function historyCard(lines, year) {
    const years = [year - 3, year - 2, year - 1].filter((y) => lines.some((g) => yearSum(g.list, y) !== null));
    const count = (y) => Math.max(0, ...lines[lines.length - 1].list.map((p) => Object.keys(p.ser).filter((m) => m.startsWith(y + '-')).length));
    const rows = lines.map((g) => {
      const target = TG.summary(g.rows).target;
      const base = g.list.reduce((a, p) => a + (p.plan ? p.plan.base : 0), 0);
      const r = { label: g.label, strong: g.strong, target, base, up: base && target ? target / base - 1 : null };
      years.forEach((y) => (r['y' + y] = yearSum(g.list, y)));
      const before = count(year - 2) === 12 ? r['y' + (year - 2)] : null;
      return Object.assign(r, { up2: before && target ? target / before - 1 : null });
    });
    const delta = (v) => (v === null ? '–' : U.delta(v));
    return card(`Mục tiêu ${year} so với các năm trước`, SD.vat.Word() + '. Doanh thu thật các năm; năm có ghi số tháng là mới đủ ngày từng ấy tháng', rows, [
      label, ...years.map((y) => col('y' + y, count(y) < 12 ? `Năm ${y} (${count(y)} tháng)` : 'Năm ' + y)),
      col('base', '12 tháng gần nhất'), col('target', 'Mục tiêu ' + year), col('up', 'So 12 tháng gần nhất', delta),
      ...(count(year - 2) === 12 ? [col('up2', 'So năm ' + (year - 2), delta)] : []),
    ], `muc-tieu-${year}-so-cac-nam`);
  }
  const yearSum = (list, y) => {
    const v = list.flatMap((p) => Object.entries(p.ser).filter(([m]) => m.startsWith(y + '-')).map(([, x]) => x));
    return v.length ? v.reduce((a, x) => a + x, 0) : null;
  };

  /* một tháng, theo cửa hàng; ô chọn tháng ở đầu thẻ. Tháng đang chạy có thêm nhịp */
  let picked = null;
  function monthCard(lines, year) {
    const months = lines[0].rows;
    const running = months.findIndex((r) => r.state === 'now');
    const fallback = running >= 0 ? running : months.every((r) => r.state === 'future') ? 0 : 11;
    const box = h('div');
    const draw = () => {
      const at = picked === null ? fallback : picked;
      const now = months[at].state === 'now';
      const rows = lines.map((g) => {
        const r = g.rows[at];
        const done = r.actual !== null && r.target ? r.actual / r.target : null;
        const pace = now && r.target && r.actual !== null ? r.actual / (r.target * (r.share || 1)) : null; // chưa có số thì chưa chấm
        return { label: g.label, strong: g.strong, target: r.target, actual: r.actual, done, gap: done === null ? null : r.actual - r.target,
          pace, ly: r.ly, up: r.ly && r.actual !== null ? r.actual / r.ly - 1 : null, grade: TG.grade(now ? pace : done) };
      });
      const delta = (v) => (v === null ? '–' : U.delta(v));
      box.replaceChildren(
        SD.vc.chipRow('Tháng', months.map((r, i) => SD.vc.chip('T' + (i + 1), { on: i === at, onClick: () => { picked = i; draw(); } }))),
        U.dataTable({ rows, quick: false, footer: false, csv: `muc-tieu-${months[at].m}-theo-cua-hang`, cols: [
          label, col('target', 'Mục tiêu'), col('actual', 'Thực đạt'), col('done', '% đạt', pct), col('gap', 'Chênh', (v) => (v === null ? '–' : (v > 0 ? '+' : '') + U.vnd(v))),
          ...(now ? [col('pace', 'Nhịp', pct)] : []),
          { k: 'g', label: 'Đánh giá', get: (r) => (r.grade || [])[1] || '', fmt: (v, r) => (r ? badge(r.grade) : '') },
          col('ly', 'Cùng kỳ'), col('up', 'So cùng kỳ', delta),
        ] }).el);
    };
    draw();
    return SD.vc.card(`Xem từng tháng ${year}, theo cửa hàng`, SD.vat.Word() + '. Chọn tháng; % đạt so với mục tiêu cả tháng', box);
  }

  /* bảng 12 tháng × cửa hàng. value(dòng tháng) → số; total(dòng năm) cho dòng cuối */
  function matrix({ title, sub, lines, year, value, fmt, total, csv }) {
    const rows = Array.from({ length: 12 }, (_, i) => Object.assign({ m: `T${String(i + 1).padStart(2, '0')}/${year}` },
      Object.fromEntries(lines.map((g, k) => ['c' + k, value(g.rows[i])]))));
    if (total) rows.push(Object.assign({ m: 'Cả năm', strong: true }, Object.fromEntries(lines.map((g, k) => ['c' + k, total(g.rows)]))));
    return card(title, sub, rows, [{ k: 'm', label: 'Tháng', get: (r) => r.m, fmt: (v, r) => (r && r.strong ? h('b', null, v) : v) }, ...lines.map((g, k) => col('c' + k, g.label, fmt))], csv);
  }
  const add = (rows, k) => rows.reduce((a, r) => a + (r[k] || 0), 0) || null;

  function logCard(log) {
    const rows = log.flatMap((e) => e.c.map(([m, k, before, after]) => ({ at: e.at, by: e.by, note: e.note || '', m, src: TG.SOURCES[k] ? name(k) : k, before, after })));
    const body = rows.length ? U.dataTable({
      rows, pageSize: 20, footer: false, csv: 'nhat-ky-muc-tieu',
      cols: [
        { k: 'at', label: 'Lúc', get: (r) => r.at, fmt: (v) => U.dtVN(v) },
        { k: 'by', label: 'Người lưu', get: (r) => r.by },
        { k: 'm', label: 'Tháng', get: (r) => r.m, fmt: (v) => U.monthVN(v) },
        { k: 'src', label: 'Cửa hàng', get: (r) => r.src },
        col('before', 'Trước'), col('after', 'Sau'),
        { k: 'd', label: 'Thay đổi', num: true, get: (r) => (r.before && r.after ? r.after / r.before - 1 : null), fmt: (v) => (v === null ? '–' : U.delta(v)) },
        { k: 'note', label: 'Ghi chú', get: (r) => r.note, cls: 'wrap' },
      ],
    }).el : h('div', { class: 'mute' }, 'Chưa có lần đặt hoặc sửa mục tiêu nào được ghi.');
    return SD.vc.card('Nhật ký mục tiêu', 'Mỗi lần lưu, sửa, bỏ, hoàn tác đều ghi lại; không xóa được từ web', body);
  }

  TG.report = ({ year, every, merge, log }) => {
    if (!every.length) return { top: [], bottom: [logCard(log)] };
    const lines = groups({ every, merge });
    const rows = yearRows(lines, year);
    return {
      top: [historyCard(lines, year), summaryCard(rows, year), monthCard(lines, year)],
      bottom: [
        matrix({ title: `Mục tiêu 12 tháng ${year} theo cửa hàng`, sub: SD.vat.Word() + '. Tháng chưa lưu là số đề xuất', lines, year, value: (r) => r.target, total: (rs) => add(rs, 'target'), fmt: money, csv: `muc-tieu-thang-${year}` }),
        matrix({ title: `Thực đạt 12 tháng ${year} theo cửa hàng`, sub: SD.vat.Word(), lines, year, value: (r) => r.actual, total: (rs) => add(rs, 'actual'), fmt: money, csv: `thuc-dat-thang-${year}` }),
        matrix({ title: `% đạt từng tháng ${year} theo cửa hàng`, sub: 'Thực đạt / mục tiêu cả tháng', lines, year, value: (r) => (r.actual !== null && r.target ? r.actual / r.target : null), fmt: pct, csv: `ty-le-dat-thang-${year}` }),
        matrix({ title: `Cùng kỳ năm trước theo cửa hàng`, sub: `Doanh thu thật từng tháng của ${year - 1}, ${SD.vat.word()}`, lines, year: year - 1, value: (r) => r.ly, total: (rs) => add(rs, 'ly'), fmt: money, csv: `doanh-thu-${year - 1}-theo-cua-hang` }),
        logCard(log),
      ],
    };
  };
})();
