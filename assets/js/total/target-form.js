/* Popup đặt mục tiêu tháng: chọn nguồn và tháng, ba mức đề xuất, ô nhập (triệu đồng, chưa VAT), giải thích.
   TG.form({ S, src, sources, month, months, saved(tháng) → bản ghi, canEdit, onSave(tháng, {sd, mo}) }) */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const { h } = U;
  const V = SD.vc;
  const TG = SD.target;
  const MIL = 1e6;

  TG.form = ({ S, src, sources, month, months, saved, canEdit, onSave, draft }) => {
    const modal = U.editModal('Mục tiêu doanh thu tháng');
    const body = h('div');
    const typed = Object.assign({}, draft); // 'tháng|nguồn' → chữ đang gõ (triệu đồng); draft: số của lần lưu lỗi
    let cur = src, m = month;

    const key = (k) => m + '|' + k;
    const valueOf = (k) => {
      if (typed[key(k)] !== undefined) return typed[key(k)];
      const v = (saved(m) || {})[k];
      return v === undefined ? '' : String(Math.round(v / MIL));
    };

    const chips = (list, on, pick) => list.map(([v, label]) => V.chip(label, { on: on === v, onClick: () => { pick(v); draw(); } }));

    /* câu đánh giá số đang gõ */
    function verdict(s, text) {
      const v = Number(text) * MIL;
      if (!text || !(v > 0)) return 'Chưa đặt. Bỏ trống thì thẻ mục tiêu dùng mức Cân bằng và ghi rõ là đề xuất.';
      const parts = [`${U.short(v / TG.dim(m))}/ngày`];
      if (s.ly) parts.push(`${v >= s.ly ? 'tăng' : 'giảm'} ${U.pct0(Math.abs(v / s.ly - 1))} so ${U.monthVN(TG.back(m, 12))} (${U.short(s.ly)})`);
      const c = s.chance(v);
      if (c) parts.push(`theo lịch sử dự đoán lệch, ${c.hit}/${c.n} tháng đạt được mức tương đương`);
      return parts.join(' · ');
    }

    function draw() {
      const s = TG.suggest(TG.series(S, cur), m);
      const note = h('div', { class: 'mute' }, verdict(s, valueOf(cur)));
      const input = h('input', { class: 'inp', type: 'number', min: '0', inputmode: 'decimal', value: valueOf(cur), disabled: canEdit ? null : true,
        oninput: (e) => { typed[key(cur)] = e.target.value; note.textContent = verdict(s, e.target.value); modal.touch(); } });
      const level = (l) => h('div', { class: 'card kpi' + (l.key === 'mid' ? ' hero' : '') },
        h('div', { class: 't' }, l.name), h('div', { class: 'v' }, U.short(l.value)),
        h('div', { class: 'd' }, h('span', { class: 'mute' }, `đạt ${l.hit}/${l.n} tháng thử${s.ly ? ` · ${U.pct0(l.value / s.ly - 1)} so cùng kỳ` : ''}`)),
        canEdit ? h('button', { type: 'button', class: 'btn', onclick: () => { typed[key(cur)] = String(Math.round(l.value / MIL)); modal.touch(); draw(); } }, 'Dùng số này') : null);
      body.replaceChildren(
        h('div', { class: 'sfrow' }, V.lbl('Nguồn'), chips(sources.map((k) => [k, TG.SOURCES[k].name]), cur, (v) => (cur = v)),
          V.lbl('Tháng'), chips(months.map((x) => [x, U.monthVN(x)]), m, (v) => (m = v))),
        s.levels.length ? V.kpiGrid({ margin: '12px 0' }, s.levels.map(level)) : '',
        U.formRow(`Mục tiêu ${TG.SOURCES[cur].name} ${U.monthVN(m)} (triệu đồng, chưa VAT)`, input),
        note, ...TG.explain(s, m),
        canEdit ? U.saveFoot({ single: true, save, leave: modal.leave }) : '');
    }

    function save() {
      const changes = {};
      for (const [k, text] of Object.entries(typed)) {
        const [mm, source] = k.split('|');
        const n = Number(text);
        if (text !== '' && !(Number.isFinite(n) && n >= 0)) return U.toast('Mục tiêu phải là số không âm');
        (changes[mm] = changes[mm] || {})[source] = text === '' || n === 0 ? null : n * MIL;
      }
      const list = Object.keys(changes);
      if (!list.length) return U.toast('Chưa sửa gì.');
      const say = list.map((mm) => `${U.monthVN(mm)}: ` + Object.entries(changes[mm]).map(([k, v]) => `${TG.SOURCES[k].name} ${v === null ? 'bỏ mục tiêu' : U.short(v)}`).join(', ')).join('; ');
      if (!confirm(`Lưu mục tiêu?\n${say}`)) return undefined;
      modal.close();
      return Promise.resolve(onSave(changes)).then((ok) => { if (ok === false) TG.form({ S, src: cur, sources, month: m, months, saved, canEdit, onSave, draft: typed }); });
    }

    draw();
    modal.open(body);
    if (draft) modal.touch();
  };
})();
