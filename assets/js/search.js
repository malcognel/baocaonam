/* Tìm nhanh sản phẩm: bảng tìm kiếm dùng ở mọi trang (nút 🔍, phím "/" hoặc Ctrl+K). Chọn kết quả mở "thực trạng" của mã cha. */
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
  function open(S) {
    if (!S.M || !S.M.months.length) return;
    if (document.querySelector('.smask')) return;
    const key = S.M.months.join(',') + '|' + (S.inv ? S.inv.asOf : '') + '|' + (S.M.asOfSales || '');
    if (!idx || idxKey !== key) { idx = buildIndex(S); idxKey = key; }
    let cur = 0, list = [];
    const res = h('div', { class: 'sres' });
    const input = h('input', { type: 'search', placeholder: 'Mã cha, mã hàng, tên sản phẩm, nhóm…', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    const close = () => { mask.remove(); document.removeEventListener('keydown', onKey, true); };
    const go = (it) => { close(); V.openProduct(S, it.code); };
    const paint = () => {
      const q = input.value;
      list = search(idx, q);
      cur = 0;
      if (!q.trim()) { res.replaceChildren(h('div', { class: 'shint' }, `Gõ để tìm trong ${U.int(idx.length)} mã cha. Hỗ trợ gõ không dấu, nhiều từ khóa.`)); return; }
      if (!list.length) { res.replaceChildren(h('div', { class: 'shint' }, 'Không tìm thấy sản phẩm nào khớp.')); return; }
      res.replaceChildren(...list.slice(0, 40).map((r, i) => {
        const it = r.it, p = it.inv;
        return h('div', { class: 'sit' + (i === 0 ? ' on' : ''), onclick: () => go(it), onmousemove: () => setCur(i) },
          h('div', { class: 'a' }, it.code + ' · ' + it.name),
          h('div', { class: 'b' }, [it.group || '(không nhóm)', r.hitSku && r.hitSku !== it.code ? 'khớp mã hàng ' + r.hitSku : '', `${U.int(it.skus.length)} mã hàng`].filter(Boolean).join(' · ')),
          h('div', { class: 'r' }, p ? h('span', { class: 'tg ' + C.STATUS[p.status].cls }, C.STATUS[p.status].label) : null,
            h('div', null, p ? `tồn ${U.int(p.stock)} · 3T bán ${U.int(p.s[1])}` : it.rev ? 'chưa có tồn' : '')));
      }));
      if (list.length > 40) res.append(h('div', { class: 'shint' }, `Còn ${U.int(list.length - 40)} kết quả nữa, gõ thêm từ khóa để thu hẹp.`));
    };
    const setCur = (i) => {
      cur = Math.max(0, Math.min(Math.min(list.length, 40) - 1, i));
      [...res.querySelectorAll('.sit')].forEach((e, j) => e.classList.toggle('on', j === cur));
      const e = res.querySelectorAll('.sit')[cur]; if (e) e.scrollIntoView({ block: 'nearest' });
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setCur(cur + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setCur(cur - 1); }
      else if (e.key === 'Enter' && list[cur]) { e.preventDefault(); go(list[cur].it); }
    };
    const mask = h('div', { class: 'smask', onclick: (e) => { if (e.target === mask) close(); } },
      h('div', { class: 'sbox' }, h('div', { class: 'sin' }, h('span', null, '🔍'), input, h('button', { class: 'btn', onclick: close }, 'Đóng')), res));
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
      if (SD.state) { e.preventDefault(); open(SD.state); }
    }
  });

  SD.search = { open };
})();
