/* Khối "Việc hôm nay": mỗi nhóm việc một khối, mỗi bài một dòng; bấm vào dòng mới hiện lý do và tin nhắn gửi agency. */
(function () {
  'use strict';
  const SD = window.SD;
  const M = SD.marketing;
  const KEY = 'mkt_todo'; // trạng thái từng việc, giữ trên máy này 7 ngày
  const STATES = [['told', 'Đã nhắc'], ['done', 'Đã làm'], ['skip', 'Bỏ qua']];
  const opened = new Set();
  let marks = null, filter = 'all', showDone = false;
  let unfolded = false; // mặc định khép khối để thấy báo cáo ngay, mở khi cần làm

  const vnDay = (shift) => new Date(Date.now() + 7 * 3600000 - shift * 86400000).toISOString().slice(0, 10);

  /* một dòng số của ngày gần nhất; giá mỗi tin tăng là xấu */
  function pulseLine(p) {
    const U = SD.u, h = U.h;
    const change = p.cpmsg && p.avgCpmsg ? Math.round((p.cpmsg / p.avgCpmsg - 1) * 100) : 0;
    const part = (label, value) => h('span', null, label + ' ', h('b', null, value));
    return h('div', { class: 'todo-pulse' }, h('b', null, U.dateS(p.d)), part('chi', U.short(p.spend)), part('tin nhắn', U.int(p.msgs)),
      part('mỗi tin', p.cpmsg ? U.vnd(p.cpmsg) : '–'),
      change ? h('span', { class: change > 0 ? 'todo-bad' : 'todo-good' }, `${change > 0 ? '▲ đắt hơn' : '▼ rẻ hơn'} ${Math.abs(change)}% so với 7 ngày trước`) : null);
  }

  M.todayCard = (doc, redraw) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    if (!marks) {
      marks = {};
      SD.data.kvGet(KEY).then((kept) => { marks = Object.fromEntries(Object.entries(kept || {}).filter(([, m]) => m.d >= vnDay(7))); redraw(); });
    }
    const copy = (text) => navigator.clipboard.writeText(text).then(() => U.toast('Đã copy, dán vào tin nhắn gửi agency'), () => U.toast('Trình duyệt không cho copy'));
    const state = (x) => (marks[x.key] && marks[x.key].s) || '';
    const closed = (x) => state(x) === 'done' || state(x) === 'skip';
    const mark = (key, s) => {
      if (marks[key] && marks[key].s === s) delete marks[key]; else marks[key] = { s, d: vnDay(0) };
      SD.data.kvSet(KEY, marks);
      redraw();
    };
    const row = (x) => {
      const open = opened.has(x.key);
      const [head, second, ...rest] = x.name.split('_');
      const view = doc.ads.info[x.id].view;
      const thumb = M.adThumb(view);
      if (thumb) {
        thumb.addEventListener('mouseenter', () => U.tipAt(thumb, M.adTip(view)));
        thumb.addEventListener('mouseleave', () => U.tipHide(thumb));
      }
      return h('div', { class: 'todo-item' + (closed(x) ? ' off' : '') },
        h('button', { type: 'button', class: 'todo-row', 'aria-expanded': String(open), onclick: () => { if (open) opened.delete(x.key); else opened.add(x.key); redraw(); } },
          h('span', { class: 'todo-name' }, thumb, h('span', { class: 'todo-text' }, h('b', null, [head, second].filter(Boolean).join(' · ')),
            h('small', null, [x.campaign.replace(/^Sunday_/, ''), ...rest].join(' · ') + (state(x) === 'told' ? ' · đã nhắc' : '')))),
          h('span', { class: 'todo-tag todo-' + x.type }, x.tag),
          h('span', { class: 'todo-num' }, x.num),
          h('span', { class: 'todo-arrow', 'aria-hidden': 'true' }, open ? '▴' : '▾')),
        open ? h('div', { class: 'todo-more' }, M.adCard(view, true), h('div', null, x.why, ' ', h('b', null, x.action)),
          h('div', { class: 'todo-act' }, h('button', { class: 'btn', onclick: () => copy(x.message) }, 'Copy nhắn agency'),
            STATES.map(([s, label]) => V.chip(label, { on: state(x) === s, onClick: () => mark(x.key, s) })))) : null);
    };

    const today = vnDay(0);
    const parts = [];
    const alerts = []; // cảnh báo số cũ, số lỗi: khép khối vẫn thấy
    const warn = (kind, text) => { const b = V.banner(kind, text); parts.push(b); alerts.push(b); };
    let waiting = null; // số việc chưa xử lý; null khi chưa có gợi ý
    let live = 0; // số bài đang chạy
    /* chỉ lấy ngày quảng cáo đã kéo đủ: kéo lúc giữa ngày thì ngày đó mới có một nửa */
    const p = M.pulse(doc.days, SD.compare.addDays(M.insight.fullDay(today, null, doc.updatedAt), 1));
    if (p) {
      parts.push(pulseLine(p));
      if (p.d < vnDay(1)) warn('warn', `Số quảng cáo mới đến ${U.dateVN(p.d)}. Bấm "Cập nhật ngay" để lấy số mới.`);
    }
    if (doc.adsError) warn('err', 'Chưa lấy được số từng bài: ' + doc.adsError);
    if (doc.ads && doc.ads.viewError) warn('warn', 'Chưa lấy được ảnh và nội dung bài: ' + doc.ads.viewError);
    /* chỉ nhắc khi còn bài đang chạy bị thiếu ảnh: bài đã tắt mà Meta không cho đọc thì không sửa được */
    const noPic = doc.ads && doc.ads.pictureError ? Object.values(doc.ads.info || {}).filter((x) => x.active && x.view && /\/t39\.30808-1\//.test(x.view.img || x.view.thumb || '')).length : 0;
    if (noPic) warn('warn', `${noPic} bài đang chạy chưa lấy được ảnh, đang hiện logo trang: ` + doc.ads.pictureError);

    if (!doc.ads) {
      parts.push(V.banner('info', 'Chưa có số từng bài quảng cáo nên chưa có gợi ý.'));
    } else {
      const r = M.suggest(doc.ads, today);
      const todo = r.items.filter((x) => !closed(x));
      const done = r.items.filter(closed);
      waiting = todo.length;
      live = r.live;
      const groups = M.TYPES.map(([type, label]) => ({ type, label, list: todo.filter((x) => x.type === type) })).filter((g) => g.list.length);
      if (!groups.some((g) => g.type === filter)) filter = 'all';
      const shown = groups.filter((g) => filter === 'all' || g.type === filter);
      const pick = (type, label, n) => V.chip(`${label} ${n}`, { on: filter === type, onClick: () => { filter = type; redraw(); } });
      if (!todo.length) parts.push(V.banner('info', `Không còn việc nào trong ${r.live} bài đang chạy.`));
      else {
        parts.push(h('div', { class: 'todo-head' },
          h('div', { class: 'todo-act' }, pick('all', 'Tất cả', todo.length), groups.map((g) => pick(g.type, g.label, g.list.length))),
          h('button', { class: 'btn', onclick: () => copy(shown.flatMap((g) => g.list).map((x, i) => `${i + 1}. ${x.message}`).join('\n')) }, 'Copy cả danh sách')));
        shown.forEach((g) => parts.push(h('section', { class: 'todo-group' }, h('h4', { class: 'todo-' + g.type }, `${g.label} (${g.list.length})`), g.list.map(row))));
      }
      if (done.length) {
        parts.push(h('section', { class: 'todo-group' },
          h('button', { type: 'button', class: 'todo-toggle', 'aria-expanded': String(showDone), onclick: () => { showDone = !showDone; redraw(); } }, `Đã xử lý (${done.length}) ${showDone ? '▴' : '▾'}`),
          showDone ? done.map(row) : null));
      }
    }
    const hint = unfolded ? 'Bấm vào một dòng để xem lý do và nhắn agency. Ngưỡng là đề xuất, chốt lại với agency'
      : waiting === null ? 'Chưa có gợi ý' : waiting ? `${waiting} việc đang chờ xử lý · ${live} bài đang chạy` : `Không còn việc nào · ${live} bài đang chạy`;
    const body = unfolded ? parts : alerts;
    return V.foldCard('Việc hôm nay', hint, unfolded, () => { unfolded = !unfolded; redraw(); }, body.length ? h('div', { class: 'todo-wrap' }, body) : null);
  };
})();
