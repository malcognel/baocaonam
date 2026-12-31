/* Phần dưới của trang Mục tiêu: biểu đồ, bảng 12 tháng và giải thích cách tính mục tiêu năm.
   TG.yearView({ year, rows, plans, level, canEdit, edit(tháng) }) → danh sách phần tử */
(function () {
  'use strict';
  const SD = window.SD;
  const U = SD.vat.lens(SD.u); // số ở đây là chưa VAT, lens đổi lúc hiện
  const { h } = U;
  const TG = SD.target;
  const CLS = { ok: 'ok', near: 'near', bad: 'over' };
  const SHARE_FROM = {
    season: 'trung bình của 12 tháng gần nhất và chỉ số mùa các năm đủ số',
    last: 'đúng tỷ trọng từng tháng trong 12 tháng gần nhất',
    even: 'chia theo số ngày, vì chưa đủ 12 tháng lịch sử',
  };
  const times = (v) => U.pct0(v - 1);

  function status(r) {
    if (r.state === 'future' || r.actual === null || !(r.target > 0)) return r.state === 'future' ? 'Chưa tới' : r.actual === null ? 'Chưa có số' : 'Chưa đặt';
    const g = TG.grade(r.actual / (r.target * (r.state === 'now' ? r.share || 1 : 1)));
    return g ? g[1] + (r.state === 'now' ? ' nhịp' : '') : '';
  }
  const tone = (text) => (text.startsWith('Đạt') ? CLS.ok : text.startsWith('Gần') ? CLS.near : text.startsWith('Chưa đạt') ? CLS.bad : '');

  function table({ year, rows, canEdit, edit }) {
    const money = (k, label) => ({ k, label, num: true, get: (r) => r[k], fmt: (v) => (v === null ? '–' : U.vnd(v)) });
    const cols = [
      { k: 'm', label: 'Tháng', get: (r) => r.m, fmt: (v) => U.monthVN(v) },
      money('target', 'Mục tiêu'),
      { k: 'kind', label: 'Loại số', get: (r) => (r.proposed ? 'Đề xuất' : r.target ? 'Đã đặt' : '–') },
      money('actual', 'Thực đạt'),
      { k: 'done', label: '% đạt', num: true, get: (r) => (r.actual !== null && r.target ? r.actual / r.target : null), fmt: (v) => (v === null ? '–' : U.pct0(v)) },
      { k: 'gap', label: 'Chênh', num: true, get: (r) => (r.actual !== null && r.target ? r.actual - r.target : null), fmt: (v) => (v === null ? '–' : U.vnd(v)) },
      { k: 'state', label: 'Đánh giá', get: status, fmt: (v) => (tone(v) ? h('span', { class: 'dl ' + tone(v) }, v) : v) },
      money('ly', 'Cùng kỳ năm trước'),
      { k: 'up', label: 'Mục tiêu so cùng kỳ', num: true, sum: false, get: (r) => (r.ly && r.target ? r.target / r.ly - 1 : null), fmt: (v) => (v === null ? '–' : U.delta(v)) },
    ];
    return SD.vc.card(`12 tháng của ${year}`, SD.vat.Word() + '. ' + (canEdit ? 'Bấm một dòng để đặt hoặc sửa mục tiêu tháng đó' : 'Bấm một dòng để xem cách tính tháng đó'),
      U.dataTable({ rows, cols, quick: false, csv: 'muc-tieu-' + year, onRow: (r) => edit(r.m) }).el);
  }

  function chart({ year, rows }) {
    return SD.vc.card(`Mục tiêu và thực đạt ${year}`, 'Cột là thực đạt, đường là mục tiêu; đoạn đứt là tháng còn là đề xuất', U.chart({
      type: 'bar',
      data: {
        labels: rows.map((r) => 'T' + Number(r.m.slice(5))),
        datasets: [
          { type: 'line', label: 'Mục tiêu', data: rows.map((r) => r.target), borderColor: U.PAL[1], backgroundColor: U.PAL[1], segment: { borderDash: (c) => (rows[c.p1DataIndex].proposed ? [5, 4] : undefined) } },
          { label: 'Thực đạt', data: rows.map((r) => r.actual), backgroundColor: U.PAL[0] },
          { label: 'Cùng kỳ năm trước', data: rows.map((r) => r.ly), backgroundColor: 'rgba(140,140,170,.35)' },
        ],
      },
      options: { plugins: { legend: { position: 'bottom' }, tooltip: U.moneyTip }, scales: { y: { beginAtZero: true, ticks: { callback: (v) => U.shortAxis(v) } } } },
    }));
  }

  function explain({ year, plans, level }) {
    const block = ({ src, plan }) => {
      const picked = plan.levels.find((x) => x.key === level);
      const span = `${U.monthVN(plan.last[0])} → ${U.monthVN(plan.last[plan.last.length - 1])}`;
      const head = ['Mức', 'Hệ số so nền', 'Cả năm', 'Trung bình tháng'];
      return h('div', null,
        h('h3', null, TG.SOURCES[src].name),
        !plan.assumed && plan.momentum < 1 ? SD.vc.banner('warn', `3 tháng gần nhất đang ${times(plan.momentum)} so cùng kỳ: mục tiêu này đòi đảo chiều đà giảm, không phải dự báo.`) : '',
        h('p', null, h('b', null, '1. Nền: '), `${U.short(plan.base)} = doanh thu ${plan.last.length} tháng đủ ngày ${span}${plan.annualized ? ', quy ra 12 tháng' : ''}.`),
        h('p', null, h('b', null, '2. Hệ số tăng: '), `mục tiêu không thấp hơn nền: Chắc chắn ít nhất ${times(TG.FLOOR.safe)}, Cân bằng ${times(TG.FLOOR.mid)}, Thách thức ${times(TG.FLOOR.push)}. `, plan.assumed
          ? 'Chưa đủ 3 tháng so được cùng kỳ nên dùng đúng ba mức này.'
          : `Đà = ${U.monthVN(plan.recent[0])} → ${U.monthVN(plan.recent[2])} so cùng 3 tháng năm trước (${times(plan.momentum)}); đà cao hơn sàn thì lấy đà × 0,95 · 1 · 1,1, tính đà tối đa ${times(TG.CAP)}.`),
        h('div', { class: 'tw plain' }, h('table', { class: 't' },
          h('thead', null, h('tr', null, head.map((x, i) => h('th', { class: i ? 'num' : '' }, x)))),
          h('tbody', null, plan.levels.map((l) => h('tr', null, h('td', null, l === picked ? h('b', null, l.name + ' (đang xem)') : l.name),
            h('td', { class: 'num' }, times(l.factor) + (Math.abs(l.raw - l.factor) > 1e-9 ? ` (theo đà ${times(l.raw)})` : '')), h('td', { class: 'num' }, U.short(l.total)), h('td', { class: 'num' }, U.short(l.total / 12))))))),
        h('p', null, h('b', null, '3. Chia xuống tháng: '), (plan.last.length === 12 ? 'mỗi tháng tăng ít nhất một nửa mức chung so cùng tháng của nền, nửa còn lại dồn vào tháng đang thấp hơn nhịp mùa; nhịp mùa là ' : 'mục tiêu tháng = nền × hệ số × tỷ trọng tháng; tỷ trọng là ') + `${SHARE_FROM[plan.share.from]}. Cao nhất: tháng ${plan.share.list.indexOf(Math.max(...plan.share.list)) + 1} (${U.pct0(Math.max(...plan.share.list))} cả năm); thấp nhất: tháng ${plan.share.list.indexOf(Math.min(...plan.share.list)) + 1} (${U.pct0(Math.min(...plan.share.list))}).`));
    };
    if (!plans.length) return '';
    return SD.vc.card(`Cách tính mục tiêu ${year}`, 'Chỉ dùng doanh thu thật đã đủ ngày, ' + SD.vat.word(), h('div', null,
      plans.map(block),
      SD.vc.banner('warn', `Tháng 1 và 2: Tết ${year === 2027 ? '2027 rơi ngày 6/2, năm 2026 là 17/2' : 'rơi ngày khác nhau từng năm'}, nên so cùng kỳ dễ lệch; xem gộp hai tháng.`),
      h('div', { class: 'mute' }, 'Công thức không biết kế hoạch mở bán, đổi giá, ngân sách quảng cáo. Có thay đổi lớn thì sửa tay tháng đó.')));
  }

  /* thứ tự để trình bày: hình trước, bảng số sau, cách tính cuối cùng */
  TG.yearView = (o) => ({
    charts: [...o.visual.top, chart(o), ...o.visual.bottom].filter(Boolean),
    tables: [...o.report.top, table(o), ...o.report.bottom].filter(Boolean),
    notes: explain(o),
  });
})();
