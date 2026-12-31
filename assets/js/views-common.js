/* views-common.js — thành phần dùng chung giữa các trang. */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  SD.views = SD.views || {};
  const V = (SD.vc = {});
  /* nhãn cột "bán tháng này": MM/YY của tháng mới nhất có dữ liệu (vd 12/26) */
  V.m1 = () => { const m = SD.state && SD.state.M && SD.state.M.lastMonth; return m ? m.slice(5, 7) + '/' + m.slice(2, 4) : 'Tháng này'; };

  const CH_COL = ['#6f7cff', '#ffb26b', '#ec5fb4'];
  const CH_NAME = SD.parse.CHANNELS.map((c) => c.name);
  V.CH_COL = CH_COL;
  V.CH_NAME = CH_NAME;
  V.CH_ORDER = SD.parse.ORDER; // lặp kênh để hiện thì lặp theo mảng này
  /** xếp giảm dần theo value(phần tử); bằng nhau giữ thứ tự cũ */
  V.rank = (list, value) => [...list].sort((a, b) => (value(b) || 0) - (value(a) || 0));
  /** revenue(i): doanh thu của kênh CHANNELS[i] trong kỳ đang xem */
  V.setChOrder = (revenue) => { V.CH_ORDER = V.rank(SD.parse.ORDER, revenue); };

  V.card = (title, hint, body, extra) =>
    h('div', { class: 'card' }, (title || extra) ? h('div', { class: 'head' }, h('div', null, title ? h('h3', null, title) : null, hint ? h('div', { class: 'hint' }, hint) : null), h('span', { class: 'sp' }), extra) : null, body);

  /* o.onClick: thẻ bấm được, mở chi tiết con số */
  V.kpi = (o) =>
    h('div', Object.assign({ class: 'card kpi' + (o.hero ? ' hero' : '') + (o.onClick ? ' click' : '') }, o.onClick ? {
      role: 'button', tabindex: '0', title: 'Bấm để xem chi tiết', onclick: o.onClick,
      onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.onClick(); } },
    } : {}),
      h('div', { class: 't' }, o.title),
      h('div', { class: 'v' }, o.value, o.unit ? h('small', null, o.unit) : null),
      h('div', { class: 'd' }, o.delta !== undefined ? [U.delta(o.delta, { invert: o.invert }), o.cmpText ? h('span', { class: 'mute' }, o.cmpText) : null] : null, o.sub ? h('span', { class: 'mute' }, o.sub) : null),
      o.extra || null,
      o.spark ? h('div', { class: 'spark' }, o.spark) : null);

  /* hàng thẻ KPI: chia cột theo số thẻ để không rớt một thẻ lẻ */
  V.kpiGrid = (style, ...cards) => {
    const list = cards.flat().filter(Boolean), n = list.length;
    const el = h('div', { class: 'grid kpis', style }, list);
    el.style.setProperty('--cols', n <= 5 ? n : Math.ceil(n / 2));
    el.style.setProperty('--cols-s', n <= 3 ? n : [5, 6, 9].includes(n) ? 3 : 4);
    return el;
  };

  V.banner = (kind, ...kids) => h('div', { class: 'banner ' + kind }, h('div', null, ...kids));

  /* ---------- bộ lọc: nhãn, chip, ô chọn, thanh lọc (cách dùng: COMPONENTS.md) ---------- */
  V.lbl = (text, style) => h('span', { class: 'lbl', style }, text);

  /** chip bấm chọn. o: on, onClick, dot (màu chấm), tag ('label' cho ô bật/tắt), title */
  V.chip = (text, o = {}) => h(o.tag || 'span', Object.assign({ class: 'chip ' + (o.on ? 'on' : ''), onclick: o.onClick, title: o.title }, o.onClick ? Object.assign({ role: 'button', 'aria-pressed': String(!!o.on) }, SD.press) : null),
    o.dot ? h('i', { style: { background: o.dot } }) : null, text);

  /** ô bật/tắt dạng chip */
  V.toggle = (text, on, flip, title) => V.chip(text, { tag: 'label', on, title, onClick: (e) => { e.preventDefault(); flip(); } });

  /** ô chọn. options: [[giá trị, nhãn]] */
  V.select = (options, value, onPick, attrs) => h('select', Object.assign({ class: 'sel' }, attrs, { onchange: (e) => onPick(e.target.value) }),
    options.map(([v, l]) => h('option', { value: v, selected: String(v) === String(value) }, l)));

  /* các kiểu so sánh kỳ, dùng chung mọi thanh lọc */
  V.CMP = [['prev', 'Kỳ trước'], ['yoy', 'Cùng kỳ năm trước'], ['none', 'Không so sánh']];

  /* danh sách "Kỳ" chung: một thứ tự, một tên. Trang chỉ chọn những mục dữ liệu của mình tính được */
  V.PERIODS = [['last', 'Tháng mới nhất'], ...SD.periods.LIST, ['day', 'Ngày mới nhất'], ['d7', '7 ngày gần nhất'], ['d14', '14 ngày gần nhất'],
    ['lastfull', 'Tháng đủ gần nhất'], ['l12', '12 tháng gần nhất'], ['all', 'Toàn bộ'], ['range', 'Khoảng ngày'], ['custom', 'Khác']];
  /** ô chọn kỳ. labels: đổi tên mục theo đơn vị đang xem (quý, năm) */
  V.periodSelect = (keys, value, onPick, labels = {}) => V.select(V.PERIODS.filter(([k]) => keys.includes(k)).map(([k, t]) => [k, labels[k] || t]), value, onPick);

  /* ô ngày luôn hiện dd/mm/yy, bấm mở lịch theo theme (common/datepicker.js).
     attrs: min, max, clearable (cho phép xóa ngày, gọi onPick('')), 'aria-label' */
  V.dateInput = (value, onPick, attrs) => {
    const { clearable, min, max, 'aria-label': label } = attrs || {};
    const text = (v) => (v ? U.dateVN(v) : 'dd/mm/yy');
    let now = value || '';
    const say = (btn) => { btn.textContent = text(now); btn.setAttribute('aria-label', (label || 'Chọn ngày') + ': ' + text(now)); };
    const shown = h('button', { type: 'button', class: 'sel', onclick: () => U.datePicker(shown, { value: now, min, max, clearable, onPick: (v) => { now = v; say(shown); onPick(v); } }) });
    say(shown);
    return h('span', { class: 'datebox' }, shown);
  };

  /** lưới ô lọc trong thẻ, dòng tóm tắt cuối thẻ, ô lọc có nhãn. Thẻ: V.filterCard ở common/filter-sheet.js */
  V.fields = (...kids) => h('div', { class: 'sfgrid' }, ...kids);
  V.filterSum = (...kids) => h('div', { class: 'sfsum' }, ...kids);
  V.field = (label, control, o = {}) => h(o.tag || 'label', { class: 'sf' + (o.cls ? ' ' + o.cls : '') }, V.lbl(label), control);

  /** thanh chọn chỉ số của các trang xu hướng. metrics: { khóa: [nhãn, …] } */
  V.metricBar = (metrics, current, onPick, note) => h('div', { class: 'tb' },
    V.lbl('Chỉ số'),
    Object.keys(metrics).map((k) => V.chip(metrics[k][0], { on: current === k, onClick: () => onPick(k) })),
    h('span', { class: 'sp' }),
    h('span', { class: 'mute' }, note));

  /** hàng chip dưới lưới ô lọc (kênh, nguồn, nút nhóm, nút bỏ lọc) */
  V.chipRow = (label, ...kids) => h('div', { class: 'sfrow' }, label ? V.lbl(label) : null, ...kids);

  /* kênh bán SUNDAY: thứ tự theo doanh thu, một tên, một màu cho mọi trang. cm là mặt nạ bit, 7 = tất cả */
  /** chọn kênh bằng chip. o: count(cm) hiện số mã; extra: nút đặt cuối hàng */
  V.channelRow = (current, onPick, o = {}) => V.chipRow('Kênh', [[7, 'Tất cả'], ...V.CH_ORDER.map((i) => [1 << i, CH_NAME[i]])].map(([cm, name]) =>
    V.chip(o.count ? [name, h('span', { class: 'cnt' }, U.int(o.count(cm)))] : name, { on: cm === 7 ? current === 7 : current !== 7 && (current & cm) > 0, dot: cm === 7 ? null : CH_COL[Math.log2(cm)], onClick: () => onPick(cm === 7 ? 7 : SD.toggleCm(current, cm)) })), ...(o.extra || []));
  /** tên các kênh trong mặt nạ cm */
  V.chName = (cm) => V.CH_ORDER.filter((i) => cm & (1 << i)).map((i) => CH_NAME[i]).join(' + ');

  /** nút chọn nhiều nhóm; chọn hết hoặc bỏ hết thì trả null (= tất cả) */
  V.groupBtn = (all, selected, onPick, text) => {
    const btn = h('button', { class: 'btn gbtn', onclick: () => {
      U.multiPicker(btn, all, selected || all, (s) => onPick(s.size === all.length || s.size === 0 ? null : s));
    } }, text || 'Nhóm hàng: ' + (selected ? selected.size + ' chọn' : 'tất cả'));
    return btn;
  };

  V.clearBtn = (onClick) => h('button', { class: 'btn', onclick: onClick }, U.ico('close'), ' Bỏ lọc');

  /* ---------- tồn kho: trạng thái, độ đủ bán, nhóm ---------- */
  V.ST_ORDER = ['out', 'crit', 'warn', 'part', 'ok', 'over', 'slow', 'low'];
  V.ST_COL = { out: '#f0527a', crit: '#f97316', warn: '#e6b800', part: '#7fb4e8', ok: '#22c55e', over: '#6366f1', slow: '#a3a8c7', low: '#cbd5e1' };
  V.NEED = ['out', 'crit', 'warn', 'part'];
  V.stTag = (s) => h('span', { class: 'tg ' + C.STATUS[s].cls }, C.STATUS[s].label);
  V.coverTxt = (v) => (v === null || v === undefined ? '' : v === Infinity ? '∞' : U.int(v));
  V.BUCKETS = [
    ['out', 'Hết hàng', '#f0527a'], ['d15', '< 15 ngày', '#f97316'], ['d30', '15–30 ngày', '#e6b800'], ['d60', '30–60 ngày', '#84cc16'],
    ['d90', '60–90 ngày', '#22c55e'], ['d180', '90–180 ngày', '#6366f1'], ['dmax', '> 180 ngày', '#8b5cf6'], ['nosale', 'Không bán', '#a3a8c7'],
  ];
  V.bucketOf = (p) => (p.stock <= 0 ? 'out' : !(p.v > 0) ? 'nosale' : p.cover < 15 ? 'd15' : p.cover < 30 ? 'd30' : p.cover < 60 ? 'd60' : p.cover < 90 ? 'd90' : p.cover < 180 ? 'd180' : 'dmax');
  V.gName = (p) => p.group || '(không nhóm)';

  /* ---------- bảng nhiệt và đường so sánh theo tháng × năm (SUNDAY, moments) ---------- */
  V.MON = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];
  V.YCOL = ['#a3a8c7', '#3fc1c9', '#ffb26b', '#7a6cff', '#ec5fb4', '#a78bfa'];
  V.mval = (s, m) => (m === 'r' ? s.r : m === 'q' ? s.q : s.perDay);
  /** màu ô nhiệt, đậm dần theo v / max */
  V.heatBg = (mx) => (v) => `rgba(37,99,235,${(0.06 + 0.5 * Math.min(1, v / (mx || 1))).toFixed(3)})`;
  V.heatHead = (metric) => h('tr', null, h('th', null, 'Năm'), V.MON.map((m) => h('th', { class: 'num' }, m)), h('th', { class: 'num' }, metric === 'd' ? 'TB/ngày' : 'Cả năm'), h('th', { class: 'num' }, 'So với năm trước'));
  /** gộp nhiều tháng thành một số theo chỉ số r | d | q */
  V.heatAgg = (metric) => (list) => { const a = list.reduce((x, s) => ({ r: x.r + s.r, q: x.q + s.q, d: x.d + s.days }), { r: 0, q: 0, d: 0 }); return metric === 'r' ? a.r : metric === 'q' ? a.q : a.d ? a.r / a.d : 0; };
  /** đường so sánh các năm; mt = [tên, định dạng tooltip, định dạng trục]; tooltip: thay hộp mặc định của biểu đồ */
  V.yearChart = (datasets, mt, tooltip) => U.chart({ type: 'line', data: { labels: V.MON, datasets }, options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: tooltip || { callbacks: { label: (c) => ` ${c.dataset.label}: ${mt[1](c.parsed.y)}` } } }, scales: { y: { ticks: { callback: mt[2] } } } } });

  /* ---------- biến động: tăng, giảm, mới bán, ngừng bán (a = kỳ này, b = kỳ trước, d = a - b) ---------- */
  V.movers = (all) => ({
    up: all.filter((x) => x.b > 0 && x.a > 0 && x.d > 0).sort((a, b) => b.d - a.d),
    down: all.filter((x) => x.b > 0 && x.d < 0 && x.a > 0).sort((a, b) => a.d - b.d),
    nw: all.filter((x) => x.b <= 0 && x.a > 0).sort((a, b) => b.a - a.a),
    stop: all.filter((x) => x.a <= 0 && x.b > 0).sort((a, b) => b.b - a.b),
  });

  /** ngày moments có chi tiết món không */
  V.hasItems = (day) => Object.values(day.b || {}).some((b) => b.it && Object.keys(b.it).length);

  /** Cảnh báo kỳ chưa đủ dữ liệu */
  V.periodNotes = (S) => {
    const M = S.M, f = S.flt, out = [];
    const partial = C.monthsBetween(f.from, f.to).filter((m) => M.info[m] && M.info[m].partial);
    if (partial.length) {
      const i = M.info[partial[partial.length - 1]];
      out.push(V.banner('warn', h('b', null, `${U.monthVN(i.m)} chưa đủ tháng: `), `dữ liệu mới đến ${U.dateVN(i.cover.to)} (${i.days}/${i.dim} ngày). Tổng kỳ bị thấp hơn thực tế; hãy xem thêm các chỉ số "bình quân/ngày" để so sánh công bằng.`));
    }
    const miss = C.periodMissing(M, f.from, f.to);
    if (miss.length) out.push(V.banner('warn', `Chưa có dữ liệu các tháng: ${miss.map(U.monthVN).join(', ')}.`));
    const cf = S.cmpFlt();
    if (cf) {
      const mm = C.periodMissing(M, cf.from, cf.to);
      if (mm.length === C.monthsBetween(cf.from, cf.to).length) out.push(V.banner('info', `Không có dữ liệu cho ${S.cmpLabel()} (${U.monthVN(cf.from)} → ${U.monthVN(cf.to)}), nên không so sánh được.`));
    }
    return out;
  };

  /** Số lượng bán tháng mới nhất / 3 / 6 tháng gần nhất của mã cha (tổng và từng mã hàng), theo kênh cm */
  V.recent = (M, code, cm) => {
    const q = (F) => (cm === C.ALL_CH ? F.q : (cm & 1 ? F.c[0] : 0) + (cm & 2 ? F.c[2] : 0) + (cm & 4 ? F.c[4] : 0));
    const wins = [1, 3, 6].map((n) => ({ n, days: Math.max(1, M.months.slice(-n).reduce((a, m) => a + M.info[m].days, 0)) }));
    const tot = [0, 0, 0], bySku = {};
    wins.forEach((w, i) => M.months.slice(-w.n).forEach((m) => M.byMonth[m].forEach((F) => {
      if (F.parent !== code) return;
      const v = q(F);
      tot[i] += v;
      (bySku[F.sku] = bySku[F.sku] || [0, 0, 0])[i] += v;
    })));
    const trend = (s) => {
      const r1 = s[0] / wins[0].days, r6 = s[2] / wins[2].days;
      if (!(r6 > 0)) return s[0] > 0 ? { c: 'up', t: '▲', tip: 'Mới bán gần đây' } : null;
      const x = r1 / r6;
      if (x >= 1.25) return { c: 'up', t: '▲', tip: 'Tháng gần nhất bán nhanh hơn trung bình 6 tháng ' + Math.round((x - 1) * 100) + '%' };
      if (x <= 0.75) return { c: 'down', t: '▼', tip: 'Tháng gần nhất bán chậm hơn trung bình 6 tháng ' + Math.round((1 - x) * 100) + '%' };
      return { c: 'flat', t: '●', tip: 'Tốc độ bán ổn định so với 6 tháng' };
    };
    return { tot, bySku, trend };
  };

  /** Xu hướng từ số bán 1/3/6 tháng s=[s1,s3,s6]: so tốc độ bán/ngày của tháng gần nhất với 6 tháng */
  V.trendOf = (M, s) => {
    const d = (n) => Math.max(1, M.months.slice(-n).reduce((a, m) => a + M.info[m].days, 0));
    const r1 = s[0] / d(1), r6 = s[2] / d(6);
    if (!(r6 > 0)) return s[0] > 0 ? { c: 'up', t: '▲', x: 9 } : null;
    const x = r1 / r6;
    if (x >= 1.25) return { c: 'up', t: '▲', x, tip: 'Tháng gần nhất bán nhanh hơn trung bình 6 tháng ' + Math.round((x - 1) * 100) + '%' };
    if (x <= 0.75) return { c: 'down', t: '▼', x, tip: 'Tháng gần nhất bán chậm hơn trung bình 6 tháng ' + Math.round((1 - x) * 100) + '%' };
    return { c: 'flat', t: '●', x, tip: 'Tốc độ bán ổn định so với 6 tháng' };
  };
  /** Map khóa -> [bán 1T, 3T, 6T] theo kênh cm (không phụ thuộc kỳ lọc) */
  V.recentMap = (M, cm, keyFn) => {
    const q = (F) => (cm === C.ALL_CH ? F.q : (cm & 1 ? F.c[0] : 0) + (cm & 2 ? F.c[2] : 0) + (cm & 4 ? F.c[4] : 0));
    const mp = new Map();
    [1, 3, 6].forEach((n, i) => M.months.slice(-n).forEach((m) => M.byMonth[m].forEach((F) => {
      const k = keyFn(F);
      if (!mp.has(k)) mp.set(k, [0, 0, 0]);
      mp.get(k)[i] += q(F);
    })));
    return mp;
  };
  V.recentCols = (M, rec) => [['s1', V.m1(), 0, 'Số cái bán trong tháng mới nhất (tháng này, có thể chưa đủ ngày)'], ['s3', '3T', 1, 'Số cái bán trong 3 tháng gần nhất'], ['s6', '6T', 2, 'Số cái bán trong 6 tháng gần nhất']]
    .map(([k, label, i, title]) => ({ k, label, title, num: true, get: (r) => (rec.get(r.key) || [0, 0, 0])[i], fmt: U.int }))
    .concat([{ k: 'tr', label: 'Xu hướng', title: 'Tốc độ bán/ngày của tháng gần nhất so với trung bình 6 tháng', get: (r) => { const t = V.trendOf(M, rec.get(r.key) || [0, 0, 0]); return t ? t.x : null; }, fmt: (v, r) => { const t = V.trendOf(M, rec.get(r.key) || [0, 0, 0]); return t ? h('span', { class: 'tr ' + t.c, title: t.tip || 'Mới bán gần đây', style: { fontSize: '12px' } }, t.t) : ''; } }]);

  /** Mã cha -> modal chi tiết */
  V.openProduct = (S, code) => {
    const M = S.M;
    const R = S.inv.rows.length ? S.getR() : null;
    const rp = R ? R.list.find((x) => x.code === code) : null;
    const P = M.parents[code] || (rp ? { code, name: rp.name, skus: [] } : null);
    if (!P) return;
    const f = S.cur();
    const fp = { from: M.firstMonth, to: M.lastMonth, cm: f.cm, parent: code };
    const ser = C.series(M, { cm: f.cm, parent: code });
    const per = C.totals(M, Object.assign({}, f, { groups: null, parent: code }));
    const own = V.rank(V.CH_ORDER, (i) => per.ch[i * 2 + 1]);
    const cf = S.cmpFlt();
    const cmpT = cf ? C.totals(M, Object.assign({}, cf, { groups: null, parent: code })) : null;
    const sk = C.groupBy(M, Object.assign({}, f, { groups: null, parent: code }), (F) => F.sku);
    // biến thể có tồn nhưng không bán trong kỳ lọc vẫn phải hiện (doanh thu 0)
    if (rp) {
      const have = new Set(sk.map((x) => x.key));
      rp.kids.forEach((k) => { if (!have.has(k.sku)) sk.push({ key: k.sku, q: 0, r: 0, ch: [0, 0, 0, 0, 0, 0], skus: new Set([k.sku]), byMonth: {} }); });
    }
    const skCmp = cf ? new Map(C.groupBy(M, Object.assign({}, cf, { groups: null, parent: code }), (F) => F.sku).map((x) => [x.key, x])) : new Map();
    const kidMap = rp ? new Map(rp.kids.map((k) => [k.sku, k])) : new Map();
    const rc = V.recent(M, code, f.cm);
    const rtr = rc.trend(rc.tot);
    const body = h('div');
    const gInfo = (rp && rp.group) || (M.prod[P.skus[0]] && M.prod[P.skus[0]].group) || '';
    const kStock = rp ? rp.kids.filter((k) => k.stock > 0).length : 0;
    const kSell = rp ? rp.kids.filter((k) => k.sold > 0).length : 0;
    body.append(h('div', { class: 'pstate' },
      rp ? h('span', { class: 'tg ' + C.STATUS[rp.status].cls }, C.STATUS[rp.status].label) : h('span', { class: 'tg st-low' }, 'Chưa có dữ liệu tồn'),
      gInfo ? V.chip('Nhóm: ' + gInfo, { on: true }) : null,
      rp && rp._class ? V.chip('Hạng ' + rp._class, { on: true }) : null,
      rp ? h('span', { class: 'mute' }, `${U.int(rp.kids.length)} biến thể · ${U.int(kStock)} còn tồn · ${U.int(kSell)} đang bán${rp.v > 0 ? ' · bán ~' + (rp.v * 7 >= 10 ? U.int(rp.v * 7) : (Math.round(rp.v * 70) / 10).toString().replace('.', ',')) + ' cái/tuần' : ''}${rp.transit ? ' · đang chuyển ' + U.int(rp.transit) : ''}${rp.lastSale ? ' · bán gần nhất ' + U.monthVN(rp.lastSale) : ''}`) : null));
    body.append(
      V.kpiGrid({ marginBottom: '14px' },
        V.kpi({ title: 'Doanh thu kỳ lọc', value: U.short(per.r), delta: cmpT ? C.pct(per.r, cmpT.r) : undefined, cmpText: 'vs ' + S.cmpLabel() }),
        V.kpi({ title: 'Số lượng bán', value: U.int(per.q), delta: cmpT ? C.pct(per.q, cmpT.q) : undefined }),
        V.kpi({ title: 'Giá bán bình quân', value: U.vnd(per.q ? per.r / per.q : 0), unit: 'đ' }),
        rp ? V.kpi({ title: 'Tồn hiện tại', value: U.int(rp.stock), sub: rp.v > 0 ? `đủ ~${rp.cover === Infinity ? '∞' : Math.round(rp.cover)} ngày bán` : 'không có tốc độ bán', unit: 'cái' }) : V.kpi({ title: 'Tồn hiện tại', value: '–', sub: 'không có trong file tồn' }),
        V.kpi({ title: 'Bán gần đây (1T · 3T · 6T)', value: rc.tot.map(U.int).join(' · '), unit: rtr ? rtr.t : '', sub: (rtr ? rtr.tip + '. ' : '') + 'Số cái bán tháng mới nhất / 3 / 6 tháng gần nhất; tháng mới nhất chưa đủ ngày.' }),
        rp ? V.kpi({ title: 'Đề xuất nhập', value: U.int(rp.sug), unit: 'cái', sub: SD.calc.STATUS[rp.status].label }) : null),
      h('div', { class: 'grid g21' },
        V.card('Doanh thu theo tháng', 'Toàn bộ lịch sử (đường: số lượng)', U.chart({
          data: { labels: ser.map((s) => U.monthS(s.m)), datasets: [
            { type: 'bar', label: 'Doanh thu', data: ser.map((s) => s.r), backgroundColor: ser.map((s) => (s.partial ? '#bdb5ff' : '#7a6cff')), yAxisID: 'y', order: 2 },
            { type: 'line', label: 'Số lượng', data: ser.map((s) => s.q), borderColor: '#ffb26b', backgroundColor: '#ffb26b', yAxisID: 'y1', pointRadius: 1.5, tension: .25, order: 1 }] },
          options: { plugins: { legend: { display: true, position: 'bottom' } }, scales: { y: { ticks: { callback: U.shortAxis } }, y1: { position: 'right', grid: { display: false } }, x: { ticks: { maxTicksLimit: 14 } } } },
        }, 'sm')),
        V.card('Cơ cấu kênh bán', 'Theo kỳ đang lọc', U.chart({
          type: 'doughnut',
          data: { labels: own.map((i) => CH_NAME[i]), datasets: [{ data: own.map((i) => per.ch[i * 2 + 1]), backgroundColor: own.map((i) => CH_COL[i]) }] },
          options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${U.vnd(c.parsed)} đ` } } } },
        }, 'sm'))),
      h('div', { style: { marginTop: '14px' } }, V.card('Các biến thể (mã hàng)', 'Doanh thu và tồn của từng mã hàng thuộc mã cha này', SD.u.dataTable({
        rows: sk, sort: { k: 'r', dir: 'desc' }, pageSize: 15, csv: 'bien-the-' + code, search: (r) => r.key + ' ' + (M.prod[r.key] ? M.prod[r.key].name : ''), searchPh: 'Tìm biến thể…',
        cols: [
          { k: 'key', label: 'Mã hàng', get: (r) => r.key },
          { k: 'name', label: 'Tên', get: (r) => (M.prod[r.key] ? M.prod[r.key].name : (kidMap.has(r.key) ? kidMap.get(r.key).name : '')), cls: 'wrap' },
          { k: 'r', label: 'Doanh thu', num: true, get: (r) => r.r, fmt: U.vnd },
          { k: 'q', label: 'SL', num: true, get: (r) => r.q, fmt: U.int },
          { k: 'chg', label: 'Δ DT', num: true, title: 'So với ' + S.cmpLabel(), get: (r) => (skCmp.size ? C.pct(r.r, (skCmp.get(r.key) || { r: 0 }).r) : null), fmt: (v) => (v === null ? '' : U.delta(v)), val: (r) => (skCmp.size ? C.pct(r.r, (skCmp.get(r.key) || { r: 0 }).r) : null) },
          { k: 's1', label: V.m1(), num: true, title: 'Số cái bán trong tháng mới nhất (tháng này, có thể chưa đủ ngày)', get: (r) => (rc.bySku[r.key] || [0])[0], fmt: U.int },
          { k: 's3', label: '3T', num: true, title: 'Số cái bán trong 3 tháng gần nhất', get: (r) => (rc.bySku[r.key] || [0, 0])[1], fmt: U.int },
          { k: 's6', label: '6T', num: true, title: 'Số cái bán trong 6 tháng gần nhất', get: (r) => (rc.bySku[r.key] || [0, 0, 0])[2], fmt: U.int },
          { k: 'stock', label: 'Tồn', num: true, cls: 'stk', get: (r) => (kidMap.has(r.key) ? kidMap.get(r.key).stock : null), fmt: (v) => (v === null ? '–' : U.int(v)) },
          { k: 'cover', label: 'Ngày tồn', num: true, get: (r) => (kidMap.has(r.key) ? kidMap.get(r.key).cover : null), fmt: (v) => (v === null ? '' : v === Infinity ? '∞' : U.int(v)) },
          { k: 'st', label: 'Trạng thái', get: (r) => (kidMap.has(r.key) ? kidMap.get(r.key).status : null), fmt: (v) => (v ? h('span', { class: 'tg ' + C.STATUS[v].cls }, C.STATUS[v].label) : '') },
          { k: 'need', label: 'Đề xuất nhập', num: true, get: (r) => (kidMap.has(r.key) ? kidMap.get(r.key).need : null), fmt: (v) => (v ? h('b', null, U.int(v)) : '') },
        ] }).el)));
    U.modal(`${code} · ${P.name}`, body, { width: '1180px' });
  };

  /** doanh thu 12 tháng cuối theo khóa (cho sparkline) */
  V.sparkMap = (S, keyFn, over) => {
    const M = S.M;
    const months = M.months.slice(-12);
    const g = C.groupBy(M, Object.assign({ from: months[0], to: months[months.length - 1], cm: S.flt.cm, groups: S.flt.groups }, over), keyFn);
    return new Map(g.map((x) => [x.key, months.map((m) => (x.byMonth[m] ? x.byMonth[m].r : 0))]));
  };
  /* cột doanh thu 12 tháng theo mã cha cho các bảng tồn kho, biến động. over: ghi đè bộ lọc của sparkMap */
  V.sparkCol = (S, codeOf, over) => {
    const map = V.sparkMap(S, (F) => F.parent, over);
    return { k: 'sp', label: 'Bán 12 tháng', title: 'Doanh thu theo tháng', nosort: true, noCsv: true, get: codeOf, fmt: (v, r) => U.spark(map.get(codeOf(r)) || []) };
  };

  /** thanh chia kênh */
  V.chBar = (ch) => SD.compare.mixBar(V.CH_ORDER.map((i) => ({ name: CH_NAME[i], value: ch[i * 2 + 1], color: CH_COL[i] })));
})();
