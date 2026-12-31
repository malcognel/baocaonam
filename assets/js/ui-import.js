/* Khối dùng chung cho các trang nhập file (Dữ liệu & Import, Nhập đơn hàng) */
(function () {
  'use strict';
  const { h } = SD.u;
  const U = SD.u;
  const V = SD.vc;

  /** thẻ hướng dẫn: steps là mảng câu, tự đánh số */
  V.stepsCard = (title, steps) => h('div', { class: 'card' }, h('h3', null, title),
    h('div', { class: 'ins', style: { marginTop: '10px' } },
      steps.map((t, i) => h('div', { class: 'it info' }, h('div', { class: 'ic' }, String(i + 1)), h('div', null, t)))));

  /** thẻ tình trạng dữ liệu: rows là [nhãn, giá trị] */
  V.statusCard = (hint, rows) => h('div', { class: 'card' }, h('h3', null, 'Tình trạng dữ liệu'),
    h('div', { class: 'hint' }, hint),
    h('div', { class: 'diff', style: { gridTemplateColumns: 'auto 1fr' } },
      rows.map(([label, value]) => [h('div', null, label), h('div', { class: 'r' }, value)]).flat()));

  /** ô kéo thả hoặc bấm chọn file */
  V.dropzone = (title, sub, onFiles) => {
    const input = h('input', { type: 'file', multiple: true, accept: '.xlsx,.xls,.csv', style: { display: 'none' }, onchange: (e) => onFiles([...e.target.files]) });
    const drop = h('div', { class: 'drop', onclick: () => input.click(),
      ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'),
      ondrop: (e) => { e.preventDefault(); drop.classList.remove('over'); onFiles([...e.dataTransfer.files]); } },
      h('div', { style: { fontSize: '30px' } }, U.ico('up')), h('b', null, title), h('div', null, sub), input);
    return drop;
  };

  /** thẻ xem trước một file, có nút chọn ghi hay bỏ qua */
  V.fileCard = ({ title, pill, file, include, onToggle }, ...body) => h('div', { class: 'card', style: { marginBottom: '12px' } },
    h('div', { class: 'head' },
      h('div', null, h('h3', null, title, pill ? h('span', { class: 'pill', style: { marginLeft: '8px' } }, pill) : null), h('div', { class: 'hint' }, file)),
      h('span', { class: 'sp' }),
      V.toggle(include ? [U.ico('check'), ' Sẽ ghi'] : 'Bỏ qua', include, onToggle)),
    ...body);

  /** bảng so: rows là [nhãn, đang có, mới, thay đổi] */
  V.diffTable = (newLabel, rows) => h('div', { class: 'diff' },
    ['', 'Đang có', newLabel, 'Thay đổi'].map((t) => h('div', { class: 'h' }, t)),
    rows.map(([label, old, next, change]) => [h('div', null, label), h('div', null, old), h('div', { class: 'r' }, next), h('div', null, change)]).flat());

  V.issues = (list) => (list && list.length ? h('ul', { class: 'iss' }, list.map((i) => h('li', { class: i.level }, i.text))) : null);

  V.applyBar = (n, onApply, onCancel) => h('div', { class: 'applybar', style: { display: 'flex', gap: '10px', marginBottom: '12px' } },
    h('button', { class: 'btn pri', disabled: !n, onclick: onApply }, `Ghi vào hệ thống (${n} file)`),
    h('button', { class: 'btn', onclick: onCancel }, 'Hủy'));

  V.doneBanner = (lines, extra) => h('div', { class: 'banner ok' }, h('div', null, h('b', null, 'Đã cập nhật: '), lines.map((x) => h('div', null, '• ' + x)), extra || null));

  /** báo việc vừa làm kèm nút Hoàn tác (bỏ onUndo nếu không hoàn tác được) */
  V.undoBanner = (lines, onUndo) => V.doneBanner(lines, onUndo ? h('button', { class: 'btn undo-btn', style: { marginTop: '8px' }, onclick: onUndo }, 'Hoàn tác') : null);

  /** lưới 12 tháng theo năm; cell('YYYY-MM') trả null hoặc { cls, title, value, note } */
  V.monthGrid = (title, hint, years, cell) => h('div', { class: 'card' }, h('h3', null, title), h('div', { class: 'hint' }, hint),
    years.map((y) => h('div', { style: { margin: '10px 0' } }, h('div', { class: 'lbl', style: { marginBottom: '6px' } }, y),
      h('div', { class: 'mgrid' }, Array.from({ length: 12 }, (_, k) => {
        const mm = String(k + 1).padStart(2, '0');
        const c = cell(y + '-' + mm);
        if (!c) return h('div', { class: 'mcell none' }, h('b', null, 'T' + mm), '—');
        return h('div', { class: 'mcell ' + c.cls, title: c.title }, h('b', null, 'T' + mm), c.value, h('div', { class: 'mute' }, c.note));
      })))));
})();
