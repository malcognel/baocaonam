/* Khối "Việc hôm nay": ngày gần nhất so với cả tuần, và việc nên làm kèm tin nhắn soạn sẵn cho agency. */
(function () {
  'use strict';
  const SD = window.SD;
  const M = SD.marketing;
  const KEY = 'mkt_todo'; // trạng thái từng việc, giữ trên máy này 7 ngày
  const STATES = [['told', 'Đã nhắc'], ['done', 'Đã làm'], ['skip', 'Bỏ qua']];
  let marks = null;

  const vnDay = (shift) => new Date(Date.now() + 7 * 3600000 - shift * 86400000).toISOString().slice(0, 10);

  M.todayCard = (doc, redraw) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    if (!marks) {
      marks = {};
      SD.data.kvGet(KEY).then((kept) => { marks = Object.fromEntries(Object.entries(kept || {}).filter(([, m]) => m.d >= vnDay(7))); redraw(); });
    }
    const copy = (text) => navigator.clipboard.writeText(text).then(() => U.toast('Đã copy, dán vào tin nhắn gửi agency'), () => U.toast('Trình duyệt không cho copy'));
    const mark = (key, s) => {
      if (marks[key] && marks[key].s === s) delete marks[key]; else marks[key] = { s, d: vnDay(0) };
      SD.data.kvSet(KEY, marks);
      redraw();
    };
    const today = vnDay(0);
    const parts = [];

    const p = M.pulse(doc.days, today);
    if (p) {
      parts.push(V.kpiGrid({},
        V.kpi({ title: `Chi tiêu ${U.dateS(p.d)}`, value: U.short(p.spend), sub: `trung bình 7 ngày trước: ${U.short(p.avgSpend)}` }),
        V.kpi({ title: `Tin nhắn ${U.dateS(p.d)}`, value: U.int(p.msgs), sub: `trung bình 7 ngày trước: ${U.int(Math.round(p.avgMsgs))}` }),
        V.kpi({ title: 'Giá mỗi tin', value: p.cpmsg ? U.vnd(p.cpmsg) : '–', sub: p.avgCpmsg ? `trung bình 7 ngày trước: ${U.vnd(p.avgCpmsg)}` : '' })));
      if (p.d < vnDay(1)) parts.push(V.banner('warn', `Số quảng cáo mới đến ${U.dateVN(p.d)}. Bấm "Cập nhật ngay" để lấy số mới.`));
    }
    if (doc.adsError) parts.push(V.banner('err', 'Chưa lấy được số từng bài: ' + doc.adsError));

    if (!doc.ads) {
      parts.push(V.banner('info', 'Chưa có số từng bài quảng cáo nên chưa có gợi ý.'));
    } else {
      const r = M.suggest(doc.ads, today);
      const open = r.items.filter((x) => !marks[x.key] || marks[x.key].s === 'told');
      const names = Object.fromEntries(M.TYPES);
      const rank = (x) => (marks[x.key] && marks[x.key].s !== 'told' ? 1 : 0); // việc xong hoặc bỏ qua xuống cuối
      if (!r.items.length) parts.push(V.banner('info', `Không có bài nào cần xử lý trong ${r.live} bài đang chạy.`));
      else {
        parts.push(h('div', { class: 'todo-head' }, h('b', null, `${open.length} việc cần xem, ${r.live} bài đang chạy`),
          h('button', { class: 'btn', disabled: !open.length, onclick: () => copy(open.map((x, i) => `${i + 1}. ${x.message}`).join('\n')) }, 'Copy cả danh sách')));
        parts.push(h('div', { class: 'todo' }, r.items.slice().sort((a, b) => rank(a) - rank(b)).map((x) => h('div', { class: 'todo-item' + (rank(x) ? ' off' : '') },
          h('div', null, h('span', { class: 'pill todo-' + x.type }, names[x.type]), ' ', h('b', null, x.name), h('span', { class: 'todo-camp' }, x.campaign)),
          h('div', null, x.why, ' ', h('b', null, x.action)),
          h('div', { class: 'todo-act' }, h('button', { class: 'btn', onclick: () => copy(x.message) }, 'Copy nhắn agency'),
            STATES.map(([s, label]) => V.chip(label, { on: Boolean(marks[x.key] && marks[x.key].s === s), onClick: () => mark(x.key, s) })))))));
      }
    }
    return V.card('Việc hôm nay', 'Gợi ý theo số 7 ngày trọn gần nhất. Ngưỡng là đề xuất, chốt lại với agency', h('div', { class: 'todo-wrap' }, parts));
  };
})();
