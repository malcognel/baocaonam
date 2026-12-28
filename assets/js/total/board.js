/* Bảng điều hành ở đầu tab Theo kỳ của Tổng quan chung: tháng mới nhất, mỗi chuỗi một dòng.
   Đã đạt, so tháng trước, so cùng kỳ năm trước, dự phóng cả tháng, mục tiêu và nhịp, cần mỗi ngày. Chưa VAT.
   Không theo ô Kỳ; theo ô Nguồn. Lọc nhóm hàng thì ẩn vì mục tiêu không chia theo nhóm.
   SD.total.board(S, flt) → phần tử, hoặc '' khi không có gì để hiện. */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const C = SD.calc;
  const { h } = U;
  let pulledAt = 0;

  /* nguồn mục tiêu theo ô Nguồn: đủ 3 cửa hàng thì gộp thành SUNDAY */
  function sourcesOf(flt) {
    const chans = SD.total.CHAN.filter((c) => flt.src.has(c.k)).map((c) => c.k);
    return [...(chans.length === SD.total.CHAN.length ? ['sd'] : chans), ...(flt.src.has('mo') ? ['mo'] : [])];
  }

  const sum = (list) => (list.length && list.every((v) => v !== null && v !== undefined) ? list.reduce((a, b) => a + b, 0) : null);
  const short = (v) => (v === null ? '–' : U.short(v));
  const delta = (d) => (d === null ? '–' : U.delta(d));

  function rowOf(S, src, m, allowTarget) {
    const TG = SD.target;
    const p = TG.progress(S, src, m);
    const t = allowTarget ? TG.targetOf(S, src, m) : null;
    const r = TG.pace({ month: m, target: t ? t.value : 0, actual: p.actual, day: p.day, lastYearDays: TG.lastYearDays(S, src, m) });
    return {
      k: src, name: TG.SOURCES[src].name, actual: p.actual, day: p.day, daysLeft: r.daysLeft,
      forecast: p.day ? r.forecast : null, lyFull: TG.series(S, src)[TG.back(m, 12)] || null,
      target: t ? t.value : null, set: t ? t.set : false, expected: t && p.day ? r.expected : null,
      perDay: t && p.day ? r.perDay : null,
    };
  }

  function totalRow(rows) {
    const have = rows.filter((r) => r.day); // nguồn chưa có số (moments còn đang tải) không quyết số ngày còn lại
    const days = have.map((r) => r.day);
    return {
      k: 'all', name: 'Tổng', actual: rows.reduce((a, r) => a + r.actual, 0), day: days.length ? Math.min(...days) : 0,
      daysLeft: Math.max(...(have.length ? have : rows).map((r) => r.daysLeft)),
      forecast: sum(rows.map((r) => r.forecast)), lyFull: sum(rows.map((r) => r.lyFull)),
      target: sum(rows.map((r) => r.target)), set: rows.every((r) => r.set), expected: sum(rows.map((r) => r.expected)),
      perDay: sum(rows.map((r) => r.perDay)),
    };
  }

  /* một câu kết luận cho dòng đầu: nói cả hai phép so để không nhìn một phía */
  function verdict(top, mom, yoy) {
    const word = (d) => (d >= 0 ? 'tăng ' : 'giảm ') + U.pct0(Math.abs(d));
    const ratio = top.expected ? top.actual / top.expected : null;
    const parts = [];
    if (mom !== null) parts.push(`${word(mom)} so tháng trước`);
    if (yoy !== null) parts.push(`${word(yoy)} so cùng kỳ năm trước`);
    let text = parts.length ? `${top.name} ${parts.join(', ')}.` : '';
    if (top.forecast !== null && top.target) text += ` Dự phóng cả tháng ${U.short(top.forecast)}, bằng ${U.pct0(top.forecast / top.target)} mục tiêu${top.set ? '' : ' đề xuất'}.`;
    const kind = ratio !== null && ratio < SD.target.LIMITS.pace ? 'err' : (yoy !== null && yoy < 0) || (ratio !== null && ratio < 1) ? 'warn' : 'ok';
    return text ? SD.vc.banner(kind, text.trim()) : '';
  }

  const cell = (label, value, sub, title) => h('div', { class: 'board-cell', title: title || null },
    h('small', null, label), h('b', null, value), sub ? h('small', null, sub) : null);

  function line(row, mom, yoy, open) {
    const ratio = row.expected ? row.actual / row.expected : null;
    return h('div', { class: 'board-row' },
      h('div', { class: 'board-name' }, h('button', { class: 'btn', onclick: open }, row.name, ' ›')),
      cell('Đã đạt', row.day ? U.short(row.actual) : '–', row.day ? '' : 'chưa có số', row.day ? U.vnd(row.actual) + ' đ' : ''),
      cell('So tháng trước', delta(mom)),
      cell('So cùng kỳ', delta(yoy)),
      cell('Dự phóng cả tháng', short(row.forecast),
        row.forecast !== null && row.lyFull ? [delta(C.pct(row.forecast, row.lyFull)), ' so cả tháng năm trước'] : ''),
      cell('Mục tiêu', short(row.target),
        row.target ? `${row.set ? 'đã đặt' : 'đề xuất'}${ratio === null ? '' : ' · nhịp ' + U.pct0(ratio)}` : ''),
      cell('Cần mỗi ngày', row.daysLeft ? short(row.perDay) : '–',
        row.daysLeft ? `còn ${row.daysLeft} ngày` + (row.day ? ` · đang ${U.short(row.actual / row.day)}/ngày` : '') : 'hết tháng'));
  }

  function board(S, flt) {
    const TG = SD.target;
    const sources = sourcesOf(flt);
    if (flt.groups || !sources.length) return '';
    const box = h('div', { style: { marginTop: '14px' } });
    const allowTarget = SD.perms.canSee(S.perms, 'd-hub'); // máy chủ chỉ cho quyền d-hub đọc mục tiêu
    const filter = { src: new Set(flt.src), groups: null };

    const draw = () => {
      const m = sources.map((k) => TG.latest(S, k)).filter(Boolean).sort().pop();
      if (!m) { box.replaceChildren(); return; }
      const rows = sources.map((k) => rowOf(S, k, m, allowTarget));
      const list = rows.length > 1 ? [totalRow(rows), ...rows] : rows;
      const cmp = SD.total.compare(S, filter, [m], [C.addMonths(m, -1)]);
      const vs = (side, k) => (side ? SD.total.change(side.cur, side.base, k, 'x') : null);
      const moms = list.map((r) => vs(cmp, r.k)), yoys = list.map((r) => vs(cmp.ly, r.k));
      const tot = SD.total.sumRows([SD.total.monthRow(S, m, filter)]);
      const ctx = { S, flt: filter, months: [m], tot, prev: cmp.base, cmpName: 'kỳ trước', cmp };
      const day = list[0].day;
      const action = SD.perms.canSee(S.perms, 'total-target') ? h('a', { class: 'btn', href: '#total-target' }, 'Mục tiêu ›') : null;
      box.replaceChildren(SD.vc.card('Bảng điều hành ' + U.monthVN(m),
        `Chưa VAT · ${day ? `đến ${day}/${Number(m.slice(5))}` : 'chưa có số'} · so sánh tính cùng số ngày · không theo ô Kỳ`,
        h('div', null, verdict(list[0], moms[0], yoys[0]),
          h('div', { class: 'board' }, list.map((r, i) => line(r, moms[i], yoys[i], () => SD.totalDrill.open(ctx, r.k, 'x'))))), action));
    };

    const start = async () => {
      if (!allowTarget) return;
      await SD.hub.goals.cached();
      draw();
      if (Date.now() - pulledAt > 60000) { pulledAt = Date.now(); await SD.hub.goals.pull(); draw(); }
    };
    draw();
    start().catch((e) => { box.prepend(SD.vc.banner('warn', 'Chưa lấy được mục tiêu tháng: ' + e.message)); });
    return box;
  }

  SD.total.board = board;
})();
