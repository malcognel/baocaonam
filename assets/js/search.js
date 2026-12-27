/* Tìm nhanh sản phẩm: bảng tìm kiếm dùng ở mọi trang (nút tìm, phím "/" hoặc Ctrl+K). Chọn kết quả mở "thực trạng" của mã cha. */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const C = SD.calc;
  const V = SD.vc;

  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();

  /* chỉ mục: mỗi mã cha có mã, tên, nhóm, các mã hàng; gom từ dữ liệu bán và dữ liệu tồn */
  function buildIndex(S) {
    const M = S.M;
    const R = S.inv && S.inv.rows.length ? S.getR() : null;
    const inv = new Map(R ? R.list.map((p) => [p.code, p]) : []);
    const rev = {};
    for (const m of M.months) for (const F of M.byMonth[m]) rev[F.parent] = (rev[F.parent] || 0) + F.r;
    const items = new Map();
    const add = (code, name, group, skus) => {
      let it = items.get(code);
      if (!it) { it = { code, name: name || code, group: group || '', skus: new Set() }; items.set(code, it); }
      if (!it.name || it.name === code) it.name = name || it.name;
      if (!it.group) it.group = group || '';
      skus.forEach((k) => k && it.skus.add(k));
    };
    for (const code of Object.keys(M.parents)) {
      const P = M.parents[code];
      add(code, P.name, (M.prod[P.skus[0]] || {}).group, P.skus);
    }
    inv.forEach((p, code) => add(code, p.name, p.group, p.kids.map((k) => k.sku)));
    const out = [];
    items.forEach((it) => {
      const skus = [...it.skus];
      out.push({ code: it.code, name: it.name, group: it.group, skus, rev: rev[it.code] || 0, inv: inv.get(it.code) || null,
        nCode: norm(it.code), nName: norm(it.name), nGroup: norm(it.group), nSkus: skus.map(norm) });
    });
    return out;
  }

  function search(index, qRaw) {
    const q = norm(qRaw).trim();
    if (!q) return [];
    const toks = q.split(/\s+/);
    const res = [];
    for (const it of index) {
      let score = 0, hitSku = null, ok = true;
      for (const t of toks) {
        let s = 0;
        if (it.nCode === t) s = 100;
        else if (it.nCode.startsWith(t)) s = 80;
        else if (it.nCode.includes(t)) s = 60;
        else {
          const i = it.nSkus.findIndex((k) => k.includes(t));
          if (i >= 0) { s = it.nSkus[i] === t ? 70 : 50; hitSku = hitSku || it.skus[i]; }
          else if (it.nName.includes(t)) s = 30;
          else if (it.nGroup.includes(t)) s = 10;
        }
        if (!s) { ok = false; break; }
        score += s;
      }
      if (ok) res.push({ it, score, hitSku });
    }
    res.sort((a, b) => b.score - a.score || b.it.rev - a.it.rev);
    return res;
  }

  let idx = null, idxKey = null;
  function getIndex(S) {
    const key = S.M.months.join(',') + '|' + (S.inv ? S.inv.asOf : '') + '|' + (S.M.asOfSales || '') + '|' + (S.settings ? JSON.stringify([S.settings.leadDays, S.settings.coverDays, S.settings.velMonths]) : '');
    if (!idx || idxKey !== key) { idx = buildIndex(S); idxKey = key; }
    return idx;
  }
  /** Tập mã cha khớp từ khóa (mọi từ khóa đều phải có, không phân biệt dấu/hoa thường) */
  function codes(S, q) {
    if (!q || !String(q).trim()) return null;
    return new Set(search(getIndex(S), q).map((r) => r.it.code));
  }

  /* ---------- xem chung nhiều sản phẩm cùng từ khóa (vd "áo thun") ---------- */
  function openKeyword(S, q, only) {
    const M = S.M;
    const set = only || codes(S, q);
    if (!set || !set.size) return;
    const R = S.inv && S.inv.rows.length ? S.getR(7) : null;
    const inv = new Map(R ? R.list.filter((p) => set.has(p.code)).map((p) => [p.code, p]) : []);
    const months = M.months;
    const wins = [1, 3, 6].map((n) => ({ n, days: Math.max(1, months.slice(-n).reduce((a, m) => a + M.info[m].days, 0)) }));
    const m12 = new Set(months.slice(-12));
    const ser = months.map((m) => ({ m, r: [0, 0, 0], q: 0, partial: M.info[m].partial }));
    const per = {};
    const skus = new Set();
    const getP = (code) => (per[code] = per[code] || { code, rev12: 0, q12: 0, s: [0, 0, 0], first: null });
    months.forEach((m, mi) => M.byMonth[m].forEach((F) => {
      if (!set.has(F.parent)) return;
      skus.add(F.sku);
      const o = ser[mi];
      o.r[0] += F.c[1]; o.r[1] += F.c[3]; o.r[2] += F.c[5]; o.q += F.q;
      const p = getP(F.parent);
      if (m12.has(m)) { p.rev12 += F.r; p.q12 += F.q; }
      wins.forEach((w, i) => { if (mi >= months.length - w.n) p.s[i] += F.q; });
    }));
    inv.forEach((p, code) => { getP(code); p.kids.forEach((k) => skus.add(k.sku)); });
    const rows = [...set].map((code) => {
      const p = per[code] || { code, rev12: 0, q12: 0, s: [0, 0, 0] };
      const ip = inv.get(code);
      const P = M.parents[code];
      return { code, name: (P && P.name) || (ip && ip.name) || code, group: (ip && ip.group) || (P && (M.prod[P.skus[0]] || {}).group) || '', rev12: p.rev12, q12: p.q12, s: p.s, ip };
    });
    const sum = (f) => rows.reduce((a, r) => a + f(r), 0);
    const tot = [0, 1, 2].map((i) => sum((r) => r.s[i]));
    const monthly = ser.map((o) => o.r[0] + o.r[1] + o.r[2]);
    const total = (list) => list.reduce((a, v) => a + v, 0);
    const full = monthly.filter((v, i) => i < monthly.length - 1 || !ser[i].partial); // bỏ tháng cuối nếu chưa đủ ngày
    const tr = V.trendOf(M, tot);
    const ips = rows.filter((r) => r.ip).map((r) => r.ip);
    const stock = ips.reduce((a, p) => a + p.stock, 0), value = ips.reduce((a, p) => a + p.value, 0), vel = ips.reduce((a, p) => a + p.v, 0);
    const nNeed = ips.filter((p) => ['out', 'crit', 'warn', 'part'].includes(p.status)).length;
    const nIdle = ips.filter((p) => p.status === 'over' || p.status === 'slow').length;
    const { ST_ORDER, ST_COL } = V;
    const valBy = {}; ST_ORDER.forEach((st) => { valBy[st] = 0; }); ips.forEach((p) => { valBy[p.status] += p.value; });
    const coverV = vel > 0 ? stock / vel : null;
    const body = h('div');
    body.append(h('div', { class: 'pstate' },
      V.chip('Từ khóa: ' + q + (only ? ' · ' + only.size + ' sản phẩm đã chọn' : ''), { on: true }),
      h('span', { class: 'mute' }, `${U.int(rows.length)} mã cha · ${U.int(skus.size)} mã hàng · ${[...new Set(rows.map((r) => r.group).filter(Boolean))].length} nhóm hàng`)));
    body.append(V.kpiGrid({ marginBottom: '14px' },
      V.kpi(Object.assign({ title: 'Doanh thu 12 tháng', value: U.short(sum((r) => r.rev12)), sub: `${U.int(sum((r) => r.q12))} cái`, hero: true },
        /* đủ 24 tháng mới so được hai quãng 12 tháng */
        full.length >= 24 ? { delta: C.pct(total(full.slice(-12)), total(full.slice(-24, -12))), cmpText: '12 tháng đủ so 12 tháng liền trước' } : {})),
      V.kpi({ title: 'Bán gần đây (1T · 3T · 6T)', value: tot.map(U.int).join(' · '), unit: tr ? tr.t : '', sub: (tr && tr.tip ? tr.tip + '. ' : '') + 'Số cái bán tháng mới nhất / 3 / 6 tháng gần nhất.' }),
      ips.length ? V.kpi({ title: 'Tồn hiện tại', value: U.int(stock), unit: 'cái', sub: `${U.short(value)} giá vốn · ${coverV ? 'đủ ~' + U.int(coverV) + ' ngày bán' : 'không có tốc độ bán'}` }) : V.kpi({ title: 'Tồn hiện tại', value: '–', sub: 'không có trong file tồn' }),
      ips.length ? V.kpi({ title: 'Tình trạng', value: U.int(nNeed), unit: 'mã cần nhập', sub: `${U.int(nIdle)} mã tồn dư / không bán · ${U.int(ips.length)} mã có tồn` }) : null,
      ips.length ? V.kpi({ title: 'Đề xuất nhập', value: U.int(ips.reduce((a, p) => a + p.sug, 0)), unit: 'cái', sub: '≈ ' + U.short(ips.reduce((a, p) => a + p.sugValue, 0)) + ' (giá vốn)' }) : null));
    body.append(h('div', { class: 'grid g21' },
      V.card('Doanh thu theo tháng', 'Gộp tất cả sản phẩm khớp, chia theo kênh (cột nhạt = tháng chưa đủ ngày)', U.chart({
        type: 'bar',
        data: { labels: ser.map((o) => U.monthS(o.m)), datasets: V.rank(V.CH_ORDER, (i) => ser.reduce((a, o) => a + o.r[i], 0)).map((i) => ({ label: V.CH_NAME[i], data: ser.map((o) => o.r[i]), backgroundColor: V.CH_COL[i], stack: 's' })) },
        options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${U.short(c.parsed.y)}` } } }, scales: { x: { stacked: true, ticks: { maxTicksLimit: 14 } }, y: { stacked: true, ticks: { callback: U.shortAxis } } } },
      }, 'sm')),
      ips.length ? V.card('Giá trị tồn theo tình trạng', 'Hàng khớp đang khỏe hay nằm kho', U.chart({ type: 'doughnut', data: { labels: ST_ORDER.map((st) => C.STATUS[st].label), datasets: [{ data: ST_ORDER.map((st) => valBy[st]), backgroundColor: ST_ORDER.map((st) => ST_COL[st]) }] }, options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${U.short(c.parsed)}` } } } } }, 'sm')) : V.card('Tồn kho', '', h('div', { class: 'empty' }, 'Chưa có dữ liệu tồn kho.'))));
    body.append(h('div', { style: { marginTop: '14px' } }, V.card(`Các mã cha khớp "${q}"`, 'Bấm dòng để xem chi tiết từng mã cha.', U.dataTable({
      rows, sort: { k: 'rev12', dir: 'desc' }, pageSize: 15, csv: 'tim-' + norm(q).replace(/\s+/g, '-'), onRow: (r) => { V.openProduct(S, r.code); },
      cols: [
        { k: 'code', label: 'Mã cha', get: (r) => r.code },
        { k: 'name', label: 'Tên', get: (r) => r.name, cls: 'wrap' },
        { k: 'group', label: 'Nhóm', get: (r) => r.group },
        { k: 'rev12', label: 'DT 12T', num: true, get: (r) => r.rev12, fmt: U.short },
        V.sparkCol(S, (r) => r.code, { cm: 7, groups: null }),
        { k: 's0', label: V.m1(), num: true, get: (r) => r.s[0], fmt: U.int },
        { k: 's1', label: '3T', num: true, get: (r) => r.s[1], fmt: U.int },
        { k: 's2', label: '6T', num: true, get: (r) => r.s[2], fmt: U.int },
        { k: 'tr', label: 'Xu hướng', get: (r) => { const t = V.trendOf(M, r.s); return t ? t.x : null; }, fmt: (v, r) => { const t = V.trendOf(M, r.s); return t ? h('span', { class: 'tr ' + t.c, title: t.tip }, t.t) : ''; } },
        { k: 'stock', label: 'Tồn', num: true, cls: 'stk', get: (r) => (r.ip ? r.ip.stock : null), fmt: (v) => (v === null ? '–' : U.int(v)) },
        { k: 'cover', label: 'Đủ bán (ngày)', num: true, get: (r) => (r.ip && r.ip.v > 0 ? r.ip.cover : null), fmt: (v) => (v === null ? '' : v === Infinity ? '∞' : U.int(v)) },
        { k: 'st', label: 'Tình trạng', get: (r) => (r.ip ? C.SEV[r.ip.status] : 99), fmt: (_, r) => (r.ip ? h('span', { class: 'tg ' + C.STATUS[r.ip.status].cls }, C.STATUS[r.ip.status].label) : '') },
        { k: 'sug', label: 'Nên nhập', num: true, get: (r) => (r.ip ? r.ip.sug : null), fmt: (v) => (v ? U.int(v) : '') },
      ],
    }).el)));
    U.modal('Xem chung: ' + q + (only ? ' (' + only.size + ' đã chọn)' : ''), body, { width: '1180px' });
  }

  /* bảng tick chọn mã cha trước khi xem chung (dùng cho trang tồn kho); items = các mã cha đang hiện theo bộ lọc */
  function pickKeyword(S, q, items) {
    if (!items || !items.length) return;
    const sel = new Set(items.map((p) => p.code));
    const info = h('b', null);
    const allBtn = h('button', { class: 'btn' });
    const go = h('button', { class: 'btn pri' }, U.ico('chart'), ' Xem chung');
    const boxes = [];
    const up = () => {
      info.textContent = `${U.int(sel.size)}/${U.int(items.length)} mã cha đã chọn`;
      allBtn.textContent = sel.size === items.length ? 'Bỏ chọn hết' : 'Chọn tất cả';
      go.disabled = !sel.size;
    };
    allBtn.onclick = () => { if (sel.size === items.length) sel.clear(); else items.forEach((p) => sel.add(p.code)); boxes.forEach((c) => { c.checked = sel.has(c.dataset.code); }); up(); };
    const rows = items.map((p) => {
      const cb = h('input', { type: 'checkbox', class: 'sck', 'data-code': p.code, checked: true, onchange: (e) => { if (e.target.checked) sel.add(p.code); else sel.delete(p.code); up(); } });
      boxes.push(cb);
      return h('label', { class: 'pkrow' }, cb,
        h('div', { class: 'pkt' }, h('div', { class: 'a' }, p.code + ' · ' + p.name), h('div', { class: 'b' }, p.group || '(không nhóm)')));
    });
    const body = h('div', null,
      h('div', { class: 'pkbar' }, info, allBtn, go),
      h('div', { class: 'hint', style: { margin: '0 0 8px' } }, 'Tick chọn các sản phẩm muốn gộp doanh thu, xu hướng, tồn kho, đề xuất nhập.'),
      h('div', { class: 'pklist' }, rows));
    const m = U.modal('Chọn sản phẩm để xem chung: ' + q, body, { width: '720px' });
    go.onclick = () => { if (!sel.size) return; m.close(); openKeyword(S, q, new Set(sel)); };
    up();
  }

  function open(S) {
    if (!S.M || !S.M.months.length) return;
    if (document.querySelector('.smask')) return;
    getIndex(S);
    let cur = 0, list = [], acts = [];
    const res = h('div', { class: 'sres' });
    const input = h('input', { type: 'search', placeholder: 'Mã cha, mã hàng, tên sản phẩm, nhóm…', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    const close = () => { mask.remove(); document.removeEventListener('keydown', onKey, true); };
    const go = (it) => { close(); V.openProduct(S, it.code); };
    let sel = new Set(), lastQ = null;
    const goKw = () => {
      const q = input.value.trim();
      if (!sel.size) { U.toast('Hãy tick chọn ít nhất 1 sản phẩm để xem chung', 3000); return; }
      const all = sel.size === list.length;
      close(); openKeyword(S, q, all ? null : new Set(sel));
    };
    const kwTitle = h('div', { class: 'a' });
    const kwBtn = h('button', { class: 'btn', onclick: (e) => { e.stopPropagation(); if (sel.size === list.length) sel.clear(); else list.forEach((r) => sel.add(r.it.code)); res.querySelectorAll('.sck').forEach((c) => { c.checked = sel.has(c.dataset.code); }); upKw(); } });
    const upKw = () => { kwTitle.replaceChildren(U.ico('chart'), ` Xem chung ${U.int(sel.size)}/${U.int(list.length)} sản phẩm đã chọn`); kwBtn.textContent = sel.size === list.length ? 'Bỏ chọn hết' : 'Chọn tất cả'; };
    const paint = () => {
      const q = input.value;
      list = search(idx, q);
      if (q !== lastQ) { sel = new Set(list.map((r) => r.it.code)); lastQ = q; }
      cur = 0;
      acts = [];
      if (!q.trim()) { res.replaceChildren(h('div', { class: 'shint' }, `Gõ để tìm trong ${U.int(idx.length)} mã cha. Hỗ trợ gõ không dấu, nhiều từ khóa.`)); return; }
      if (!list.length) { res.replaceChildren(h('div', { class: 'shint' }, 'Không tìm thấy sản phẩm nào khớp.')); return; }
      const kw = list.length > 1;
      acts = (kw ? [goKw] : []).concat(list.slice(0, 40).map((r) => () => go(r.it)));
      upKw();
      const head = kw ? [h('div', { class: 'sit kw on', onclick: goKw, onmousemove: () => setCur(0) },
        h('div', { class: 'sk' }, kwTitle, h('div', { class: 'b' }, 'Tick chọn các sản phẩm bên dưới để gộp doanh thu, xu hướng, tồn kho, đề xuất nhập'), kwBtn))] : [];
      res.replaceChildren(...head, ...list.slice(0, 40).map((r, i) => {
        const it = r.it, p = it.inv;
        const ix = i + (kw ? 1 : 0);
        return h('div', { class: 'sit' + (kw ? ' hasck' : '') + (ix === 0 ? ' on' : ''), onclick: () => go(it), onmousemove: () => setCur(ix) },
          kw ? h('input', { type: 'checkbox', class: 'sck', 'data-code': it.code, checked: sel.has(it.code), title: 'Chọn để xem chung', onclick: (e) => e.stopPropagation(), onchange: (e) => { if (e.target.checked) sel.add(it.code); else sel.delete(it.code); upKw(); } }) : null,
          h('div', { class: 'a' }, it.code + ' · ' + it.name),
          h('div', { class: 'b' }, [it.group || '(không nhóm)', r.hitSku && r.hitSku !== it.code ? 'khớp mã hàng ' + r.hitSku : '', `${U.int(it.skus.length)} mã hàng`].filter(Boolean).join(' · ')),
          h('div', { class: 'r' }, p ? h('span', { class: 'tg ' + C.STATUS[p.status].cls }, C.STATUS[p.status].label) : null,
            h('div', null, p ? `tồn ${U.int(p.stock)} · 3T bán ${U.int(p.s[1])}` : it.rev ? 'chưa có tồn' : '')));
      }));
      if (list.length > 40) res.append(h('div', { class: 'shint' }, `Còn ${U.int(list.length - 40)} kết quả nữa, gõ thêm từ khóa để thu hẹp.`));
    };
    const setCur = (i) => {
      cur = Math.max(0, Math.min(acts.length - 1, i));
      [...res.querySelectorAll('.sit')].forEach((e, j) => e.classList.toggle('on', j === cur));
      const e = res.querySelectorAll('.sit')[cur]; if (e) e.scrollIntoView({ block: 'nearest' });
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setCur(cur + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setCur(cur - 1); }
      else if (e.key === 'Enter' && acts[cur]) { e.preventDefault(); acts[cur](); }
    };
    const mask = h('div', { class: 'smask', onclick: (e) => { if (e.target === mask) close(); } },
      h('div', { class: 'sbox' }, h('div', { class: 'sin' }, h('span', null, U.ico('search')), input, h('button', { class: 'btn', onclick: close }, 'Đóng')), res));
    input.addEventListener('input', paint);
    document.addEventListener('keydown', onKey, true);
    document.body.append(mask);
    paint();
    input.focus();
  }

  /* phím tắt: "/" hoặc Ctrl+K */
  document.addEventListener('keydown', (e) => {
    const t = e.target, typing = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if ((e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      if (SD.state && SD.state.perms.data) { e.preventDefault(); open(SD.state); }
    }
  });

  SD.search = { open, codes, openKeyword, pickKeyword };
})();
