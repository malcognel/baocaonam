/* Phần giải thích trong popup mục tiêu: công thức kèm số thật, so các cách tính, thử ngược cách được chọn.
   TG.explain(đề xuất từ TG.suggest, tháng) → danh sách phần tử */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.u;
  const { h } = U;
  const TG = SD.target;

  const mv = (m) => U.monthVN(m);
  const pct = (v) => U.pct0(v);
  const times = (v) => U.dec1(v * 100) + '%';
  const span = (list) => list.map(mv).join(', ');

  /* một câu công thức cho từng cách */
  function formula(x, month) {
    const ly = mv(TG.back(month, 12));
    if (x.key === 'trend') return `${ly} đạt ${U.short(x.ly)} × đà ${times(x.factor)} (ba tháng ${span(x.months)}: ${U.short(x.now)} so ${U.short(x.then)} cùng kỳ)`;
    if (x.key === 'season') return `Mức nền ${U.short(x.level)} (ba tháng ${span(x.months)} đã bỏ yếu tố mùa) × chỉ số mùa của tháng ${Number(month.slice(5))} là ${times(x.index)} (tính từ năm ${x.years.join(', ')})`;
    if (x.key === 'recent') return `Trung bình ${span(x.months)}, không tính mùa vụ`;
    return `${ly} đạt ${U.short(x.ly)} + 10%`;
  }

  const table = (head, rows) => h('div', { class: 'tw plain' }, h('table', { class: 't' },
    h('thead', null, h('tr', null, head.map(([label, num]) => h('th', { class: num ? 'num' : '' }, label)))),
    h('tbody', null, rows)));
  const td = (v, num, cls) => h('td', { class: (num ? 'num ' : '') + (cls || '') }, v);

  TG.explain = (s, month) => {
    const best = s.best;
    if (!best) return [SD.vc.banner('warn', `Chưa đủ lịch sử để đề xuất: cần ít nhất ${6} tháng thử ngược. Nhập mục tiêu theo ý mình.`)];
    const t = best.test;
    const out = [
      h('h3', null, 'Vì sao là các số này'),
      h('p', null, h('b', null, `Cách được chọn: ${best.name}. `), formula(best, month) + ' = ', h('b', null, U.short(best.value)), '.'),
      h('p', null, `Cách này được chọn vì khi thử ngược ${t.n} tháng gần nhất (mỗi tháng chỉ dùng số có trước tháng đó), nó lệch thực tế ít nhất: trung bình ${pct(t.error)}. `,
        'Ba mức đề xuất lấy từ chính độ lệch đó: mức Chắc chắn là mức mà khoảng ba phần tư số tháng đã vượt, Cân bằng khoảng một nửa, Thách thức khoảng một phần tư.'),
    ];
    if (t.error > 0.2) out.push(SD.vc.banner('warn', `Sai số trung bình ${pct(t.error)} là lớn: coi ba mức là khoảng tham khảo, không phải dự đoán chắc.`));
    if (Number(month.slice(5)) <= 2) out.push(SD.vc.banner('warn', 'Tháng 1, 2 có Tết rơi ngày khác nhau từng năm, so cùng kỳ dễ lệch.'));
    out.push(h('h3', null, 'So các cách tính'), table([['Cách'], ['Công thức'], ['Ra số', true], ['Sai số TB', true], ['Đã đạt', true]], s.methods.map((x) => h('tr', null,
      td(x === best ? h('b', null, x.name + ' (chọn)') : x.name), td(formula(x, month), false, 'wrap'), td(U.short(x.value), true),
      td(x.test.n ? pct(x.test.error) : '–', true), td(x.test.n ? `${x.test.hit}/${x.test.n}` : '–', true)))));
    out.push(h('div', { class: 'mute' }, '"Đã đạt" = số tháng thử ngược mà doanh thu thật bằng hoặc cao hơn số cách đó đưa ra. "Cùng kỳ +10%" là quy tắc báo cáo ngày đang dùng, để so.'));
    out.push(h('h3', null, `Thử ngược: ${best.name}`), table([['Tháng'], ['Đoán', true], ['Thực tế', true], ['Lệch', true]], t.rows.slice().reverse().map((r) => h('tr', null,
      td(mv(r.m)), td(U.short(r.guess), true), td(U.short(r.actual), true), td(U.delta(r.ratio - 1), true)))));
    return out;
  };
})();
