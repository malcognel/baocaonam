/* Trang Tổng quan chung · Mục tiêu: mở ở năm nay, tháng đang chạy (thẻ TG.card) đứng đầu, rồi đánh giá cả năm, bảng 12 tháng, đề xuất năm.
   Tháng chưa lưu mục tiêu hiện số đề xuất và ghi rõ là đề xuất. Năm đang chạy và năm cũ: đề xuất là số lập hồi cứu,
   chỉ dùng doanh thu đến 31/12 năm trước, nên so với thực đạt được cả 12 tháng. */
(function () {
  'use strict';
  const SD = window.SD;
  const TG = SD.target;
  const SRC = ['off', 'kg', 'onl', 'mo']; // 3 cửa hàng SUNDAY và moments
  const PRESET = { all: SRC, sd: ['off', 'kg', 'onl'], ha: ['off', 'mo'] };
  const flt = { year: null, src: new Set(SRC), level: 'mid' };
  let pulledAt = 0;

  (SD.views = SD.views || {})['total-target'] = (S) => {
    const U = SD.vat.lens(SD.u); // số ở đây là chưa VAT, lens đổi lúc hiện
    const { h } = U;
    const V = SD.vc;
    const goals = SD.hub.goals;
    const root = h('div');
    const canEdit = !!S.perms.manageData;
    const today = SD.periods.today();
    const now = today.slice(0, 7);
    const year0 = Number(today.slice(0, 4));
    if (!flt.year) flt.year = year0; // mở đúng tháng đang chạy; đặt cho năm sau thì bấm chip Năm
    let failed = null;

    /* 12 tháng của một nguồn: mục tiêu đã lưu, hoặc đề xuất (từ tháng này trở đi), và số đã đạt */
    function monthsOf(src, plan) {
      const level = plan && plan.levels.find((x) => x.key === flt.level);
      const ser = TG.series(S, src);
      return Array.from({ length: 12 }, (_, i) => {
        const m = `${flt.year}-${String(i + 1).padStart(2, '0')}`;
        const saved = (goals.items()[m] || {})[src];
        const proposed = saved > 0 || !level ? null : level.months[i];
        const state = m < now ? 'past' : m === now ? 'now' : 'future';
        const p = state === 'future' ? null : TG.progress(S, src, m);
        const actual = p && p.day ? p.actual : null;
        const share = state === 'now' && p ? TG.pace({ month: m, target: 1, actual: 0, day: p.day, lastYearDays: TG.lastYearDays(S, src, m) }).share : 0;
        return { m, target: saved > 0 ? saved : proposed, proposed: proposed !== null, actual, state, share, ly: ser[TG.back(m, 12)] || null };
      });
    }
    const add = (a, b) => (a === null && b === null ? null : (a || 0) + (b || 0));
    /* gộp hai nguồn; phần tháng đã qua tính theo mục tiêu của từng nguồn */
    const merge = (lists) => lists[0].map((x, i) => lists.slice(1).reduce((r, l) => {
      const target = add(r.target, l[i].target);
      const share = target ? ((r.target || 0) * r.share + (l[i].target || 0) * l[i].share) / target : 0;
      return Object.assign(r, { target, share, actual: add(r.actual, l[i].actual), ly: add(r.ly, l[i].ly), proposed: r.proposed || l[i].proposed });
    }, Object.assign({}, x)));

    function save(plans) {
      const level = plans[0].plan.levels.find((x) => x.key === flt.level);
      const changes = {};
      const total = {};
      for (const { src, plan } of plans) {
        plan.levels.find((x) => x.key === flt.level).months.forEach((v, i) => {
          const m = `${flt.year}-${String(i + 1).padStart(2, '0')}`;
          /* nút lưu cả năm chỉ điền chỗ còn trống, không viết lại mục tiêu đã đặt (đổi thì sửa từng tháng) */
          if ((goals.items()[m] || {})[src] > 0) return;
          if (!(v > 0)) return;
          (changes[m] = changes[m] || {})[src] = v;
          total[src] = (total[src] || 0) + v;
        });
      }
      const what = Object.entries(total).map(([src, v]) => `${TG.SOURCES[src].name} ${SD.u.short(v)}`).join(', ');
      const late = flt.year <= year0 ? ' Đây là mục tiêu lập hồi cứu, chỉ dùng số đến 31/12 năm trước.' : '';
      if (!what) return U.toast('Không có tháng nào để lưu.');
      if (!confirm(`Lưu mục tiêu ${flt.year}, mức ${level.name}: ${what} (chưa VAT)?${late} Mục tiêu đã đặt được giữ nguyên. Ngay sau đó có thể Hoàn tác.`)) return undefined;
      goals.save(changes, `Đã lưu mục tiêu ${flt.year}${late ? ' (lập hồi cứu)' : ''}`, draw);
      return undefined;
    }

    const edit = (m) => TG.form({
      S, src: order().find((k) => flt.src.has(k)), sources: order(), month: m, months: [m], saved: (x) => goals.items()[x], canEdit,
      onSave: (changes) => goals.save(changes, 'Đã lưu mục tiêu doanh thu', draw),
    });

    /* các năm có doanh thu, thêm năm sau để đặt trước */
    const years = () => { const first = Number((S.M.months[0] || today).slice(0, 4)) + 1; return Array.from({ length: year0 + 2 - first }, (_, i) => first + i); };

    /* cửa hàng xếp theo doanh thu 12 tháng gần nhất tính đến năm đang xem, moments đứng sau */
    const order = () => [...SD.total.ranked().map((c) => c.k), 'mo'];
    const rankYear = () => SD.vc.setChOrder((i) => {
      const s = TG.series(S, SD.parse.CHANNELS[i].id);
      return Object.keys(s).filter((m) => m <= flt.year + '-12').sort().slice(-12).reduce((a, m) => a + s[m], 0);
    });

    function draw() {
      U.destroyCharts();
      if (!root.isConnected && root.childNodes.length) return;
      rankYear();
      const have = order().filter((k) => Object.keys(TG.series(S, k)).length);
      const picked = have.filter((k) => flt.src.has(k));
      const chip = (field, v, label) => V.chip(label, { on: flt[field] === v, onClick: () => { flt[field] = v; draw(); } });
      /* nhóm chọn sẵn và từng nguồn (bấm thêm để cộng gộp) */
      const preset = (k, label) => V.chip(label, { on: flt.src.size === PRESET[k].length && PRESET[k].every((x) => flt.src.has(x)), onClick: () => { flt.src = new Set(PRESET[k]); draw(); } });
      const one = (k) => V.chip(TG.SOURCES[k].name, { on: flt.src.size < SRC.length && flt.src.has(k), title: 'Bấm thêm nguồn khác để xem gộp', onClick: () => { flt.src = SD.pickMany(flt.src, k, SRC); draw(); } });
      const filters = V.filterCard(
        V.chipRow('Năm', years().map((y) => chip('year', y, String(y)))),
        V.chipRow('Nguồn', [preset('all', 'Tất cả'), preset('sd', 'SUNDAY (3 cửa hàng)'), preset('ha', 'Hội An'), ...order().map(one)]),
        V.chipRow('Mức đề xuất', [['safe', 'Chắc chắn'], ['mid', 'Cân bằng'], ['push', 'Thách thức']].map(([k, n]) => chip('level', k, n))));
      const loading = failed ? V.banner('warn', 'Không tải được dữ liệu moments: ' + failed + '. Số bên dưới chỉ có SUNDAY.')
        : S.mom ? '' : V.banner('info', 'Đang tải dữ liệu moments… Số bên dưới tạm thời chỉ có SUNDAY.');
      const vatNote = SD.vat.on() ? V.banner('info', 'Gồm VAT ở trang này = số chưa VAT × 1,08. Mục tiêu đặt và lưu bằng chưa VAT; ô nhập và file CSV cũng vậy.') : '';
      if (!picked.length) { root.replaceChildren(filters, loading, vatNote, V.banner('info', 'Nguồn này chưa có tháng nào đủ số để tính.')); return; }

      const plans = picked.map((src) => ({ src, plan: TG.yearPlan(TG.series(S, src), flt.year) })).filter((p) => p.plan);
      /* mỗi nguồn đang có số: 12 tháng; báo cáo theo cửa hàng dùng đủ, phần đầu trang theo ô Nguồn */
      const every = have.map((src) => ({ src, plan: TG.yearPlan(TG.series(S, src), flt.year) })).map((p) => Object.assign(p, { rows: monthsOf(p.src, p.plan), ser: TG.series(S, p.src) }));
      const rows = merge(every.filter((p) => picked.includes(p.src)).map((p) => p.rows));
      const s = TG.summary(rows);
      const proposed = rows.filter((r) => r.proposed).length;
      const g = TG.grade(s.ratio);
      const lyTotal = rows.reduce((a, r) => a + (r.ly || 0), 0);
      const kpis = V.kpiGrid({ margin: '12px 0' },
        V.kpi({ hero: true, title: s.set && s.set < 12 ? `Mục tiêu ${s.set} tháng của ${flt.year}` : `Mục tiêu năm ${flt.year}`, value: s.target ? U.short(s.target) : '–', sub: s.target ? `${U.vnd(s.target)} đ${proposed ? ` · ${proposed} tháng là đề xuất` : ''}` : 'chưa đặt' }),
        V.kpi({ title: 'Đã đạt', value: s.actual ? U.short(s.actual) : '–', sub: !s.actual ? 'chưa có số của năm này' : s.set < 12 ? `cả năm; các tháng có mục tiêu đạt ${U.pct0(s.done)}` : `${U.pct0(s.done)} mục tiêu năm` }),
        V.kpi({ title: 'Nhịp đến nay', value: s.ratio === null ? '–' : U.pct0(s.ratio), sub: g ? `${g[1]} · nên đạt ${U.short(s.expected)}` : 'chưa tới kỳ đánh giá' }),
        V.kpi({ title: s.set < 12 ? 'Dự phóng các tháng có mục tiêu' : 'Dự phóng cả năm', value: s.forecast === null ? '–' : U.short(s.forecast), sub: s.forecast === null ? (lyTotal ? `cùng kỳ có số: ${U.short(lyTotal)}` : '') : `${U.pct0(s.forecast / s.target)} mục tiêu` }),
        V.kpi({ title: 'Cần mỗi tháng còn lại', value: s.perMonth === null ? '–' : U.short(s.perMonth), sub: s.left ? `còn ${s.left} tháng` : 'hết năm' }));
      const unsaved = proposed && canEdit && plans.length ? h('div', { class: 'card' },
        h('div', null, `${proposed} tháng của ${flt.year} chưa lưu mục tiêu, đang hiện số đề xuất${flt.year <= year0 ? ' lập hồi cứu (chỉ dùng doanh thu đến 31/12/' + (flt.year - 1) + ')' : ''}.`),
        h('div', { style: { marginTop: '8px' } }, U.btn('check', `Lưu mức ${plans[0].plan.levels.find((x) => x.key === flt.level).name} cho chỗ chưa đặt`, () => save(plans), 'pri'))) : '';
      /* thứ tự khối do V.page giữ (COMPONENTS.md, Chuẩn xếp trang) */
      root.replaceChildren();
      const lay = V.page(root);
      lay.filter(filters);
      lay.alert(vatNote, loading, goals.undoBanner(draw), goals.problem() ? V.banner('warn', goals.problem()) : '', unsaved);
      const planMonth = { name: `mức ${({ safe: 'Chắc chắn', mid: 'Cân bằng', push: 'Thách thức' })[flt.level]} của kế hoạch ${flt.year}`, value: (src, m) => {
        const p = every.find((x) => x.src === src);
        const r = p && p.rows.find((x) => x.m === m);
        return r ? r.target : null;
      } };
      lay.kpi(flt.year === year0 ? TG.card(S, picked, planMonth) : '', kpis);
      const view = TG.yearView({ year: flt.year, rows, plans, level: flt.level, canEdit, edit, report: TG.report({ year: flt.year, every, merge, log: goals.log() }),
        visual: TG.visual({ year: flt.year, parts: every.filter((p) => picked.includes(p.src)), rows }) });
      lay.chart(view.charts);
      lay.table(view.tables);
      lay.note(view.notes);
    }

    const start = async () => {
      if (Object.keys(goals.items()).length) draw(); // đã có sẵn: vẽ ngay để giữ được chỗ cuộn
      await goals.cached();
      draw();
      if (Date.now() - pulledAt > 60000) { pulledAt = Date.now(); await goals.pull(); draw(); }
    };
    start().catch((e) => { root.replaceChildren(V.banner('warn', 'Chưa hiện được mục tiêu: ' + e.message)); });
    goals.watch(root, () => draw());
    if (!S.mom) {
      SD.loadMoments(S).then(() => { if (root.isConnected) draw(); })
        .catch((e) => { failed = SD.data.getSettings().cloudKey ? e.message : 'chưa đăng nhập Drive'; if (root.isConnected) draw(); });
    }
    return root;
  };
})();
