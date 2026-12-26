/* Kỳ sale: cột trong bảng Đơn hàng, popup thiết lập kỳ theo tháng, khối báo cáo ở Tổng quan Online. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const S = NS.sales;
  const span = (s) => `${SD.u.dateS(s.from)}–${SD.u.dateS(s.to)}`;

  /* [[mã, nhãn]] cho ô chọn của một đơn */
  S.options = (edits, date, current) => [['', 'Chưa chọn'], ...S.choices(S.list(edits), date, current).map((s) => [s.id, `${s.name} (${span(s)})`])];

  /* cột "Kỳ sale". edits(): store.edits; write(changes, thông báo); canTag: được gắn */
  S.column = ({ edits, write, canTag }) => ({
    k: 'camp', label: 'Kỳ sale', filter: [...new Set(S.list(edits()).map((s) => s.name))].map((v) => [v, v]), get: (r) => r.camp,
    fmt: (v, r) => (r && r.key && !v && canTag ? SD.u.h('span', { class: 'mute' }, '+ Chọn') : v),
    edit: canTag ? {
      type: 'select', label: 'Kỳ sale', value: (r) => r.campId, options: (r) => S.options(edits(), r.d, r.campId),
      save: (r, v) => write(S.assignChanges(r.key, v), `Đã ${v ? 'chọn' : 'bỏ'} kỳ sale của đơn ${r.id}`),
    } : undefined,
  });

  /* popup khai các kỳ sale của từng tháng */
  S.setup = ({ edits, write }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const today = SD.periods.today();
    let month = today.slice(0, 7);
    const body = h('div');
    const shift = (n) => new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + n, 1)).toISOString().slice(0, 7);
    const months = () => [...new Set([...[2, 1, 0, -1, -2, -3].map(shift), ...S.list(edits()).map((s) => s.from.slice(0, 7))])].sort().reverse();

    function listing() {
      const rows = S.list(edits()).filter((s) => S.inMonth(s, month));
      body.replaceChildren(
        U.formRow('Tháng', V.select(months().map((m) => [m, U.monthVN(m)]), month, (v) => { month = v; listing(); })),
        h('div', { class: 'salelist' }, rows.length ? rows.map((s) => h('div', null,
          h('b', null, s.name), h('span', { class: 'mute' }, span(s)),
          h('button', { class: 'btn', title: `Sửa kỳ ${s.name}`, 'aria-label': `Sửa kỳ ${s.name}`, onclick: () => editor(s) }, U.ico('edit'))))
          : h('div', { class: 'mute' }, 'Tháng này chưa có kỳ sale nào.')),
        h('div', { class: 'mfoot' }, U.btn('plus', 'Thêm kỳ sale', () => editor(null), 'pri'), U.btn('close', 'Đóng', () => box.close())));
    }

    function editor(sale) {
      const form = sale ? { name: sale.name, from: sale.from, to: sale.to } : { name: '', from: month + '-01', to: month + '-01' };
      const name = h('input', { class: 'inp', type: 'text', maxlength: '40', value: form.name, placeholder: 'Ví dụ: Sale 12.12', oninput: (e) => { form.name = e.target.value; } });
      const date = (k, label) => V.dateInput(form[k], (v) => { form[k] = v; }, { 'aria-label': label });
      const save = async () => {
        const wrong = S.error(form, S.list(edits()), sale && sale.id);
        if (wrong) return U.toast(wrong);
        const label = form.name.trim();
        if (!confirm(sale ? `Sửa kỳ sale "${sale.name}"? Đơn đang chọn kỳ này đổi theo.` : `Thêm kỳ sale "${label}"?`)) return undefined;
        const id = sale ? sale.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        if (!(await write(S.saveChanges(id, form), `${sale ? 'Đã sửa' : 'Đã thêm'} kỳ sale ${label}`))) return undefined;
        month = form.from.slice(0, 7);
        return listing();
      };
      const remove = async () => {
        if (!confirm(`Xóa kỳ sale "${sale.name}"? Đơn đang chọn kỳ này thành chưa chọn, trên mọi máy. Ngay sau đó có thể Hoàn tác.`)) return;
        if (await write(S.removeChanges(sale.id), `Đã xóa kỳ sale ${sale.name}`)) listing();
      };
      body.replaceChildren(
        U.formRow('Tên kỳ sale', name, true),
        U.formRow('Từ ngày', date('from', 'Từ ngày'), true),
        U.formRow('Đến ngày', date('to', 'Đến ngày'), true),
        h('div', { class: 'mfoot' }, U.btn('check', 'Lưu', save, 'pri'),
          sale ? U.btn('trash', 'Xóa', remove, 'danger') : null, U.btn('close', 'Quay lại', listing)));
      name.focus();
    }

    listing();
    const box = U.modal('Kỳ sale theo tháng', body, { width: '520px' });
  };

  /* khối báo cáo, chưa khai kỳ nào vẫn hiện để biết khai ở đâu. open(tiêu đề, khóa đơn) mở danh sách đơn */
  S.card = ({ lines, edits, last, open, csv, may }) => {
    const rows = S.report(lines, edits, last);
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    /* khai kỳ ở trang Đơn hàng (nơi có Hoàn tác): sang đó và mở sẵn popup */
    const setup = may.add || may.edit ? h('div', null, U.btn('calendar', rows.length ? 'Thêm, sửa kỳ sale' : 'Khai kỳ sale', () => { S.wantSetup = true; location.hash = 'd-orders'; }, rows.length ? '' : 'pri')) : null;
    if (!rows.length) return V.card('Theo kỳ sale', 'Chưa khai kỳ sale nào. Khai kỳ (tên, từ ngày, đến ngày), rồi chọn kỳ cho từng đơn ở cột "Kỳ sale" của trang Đơn hàng', setup || h('div'));
    const sold = rows.filter((r) => r.orders);
    const num = (k, label, fmt, more) => Object.assign({ k, label, num: true, get: (r) => r[k], fmt: (v) => (v === null || v === undefined || v === '' ? '–' : fmt(v)) }, more);
    const table = U.dataTable({
      rows: rows.slice().reverse(), csv, onRow: (r) => (r.keys.length ? open(`Đơn kỳ ${r.name}`, r.keys) : U.toast('Kỳ này chưa có đơn nào được chọn.')),
      cols: [
        { k: 'name', label: 'Kỳ sale', get: (r) => r.name, cls: 'wrap' },
        { k: 'from', label: 'Thời gian', get: (r) => r.from, fmt: (v, r) => (r && r.from ? span(r) : '') },
        num('orders', 'Số đơn', U.int), num('q', 'Sản phẩm', U.int), num('net', 'Doanh thu', U.vnd),
        num('aov', 'TB mỗi đơn', U.vnd, { sum: false }), num('perDay', 'Doanh thu mỗi ngày', U.vnd, { sum: false }),
        num('delta', 'Δ mỗi ngày so kỳ trước', (v) => U.delta(v), { sum: false }),
        num('off', 'Giảm giá', (v) => U.pct0(v), { sum: false }),
        num('loose', 'Đơn chưa chọn kỳ', U.int, { sum: false }),
      ],
    }).el;
    const chart = sold.length > 1 ? U.chart({
      type: 'bar',
      data: { labels: sold.map((r) => r.name), datasets: [{ label: 'Doanh thu', backgroundColor: '#7a6cff', data: sold.map((r) => Math.round(r.net)) }] },
      options: { plugins: { legend: { display: false }, tooltip: U.moneyTip }, scales: { y: { beginAtZero: true, ticks: { callback: U.shortAxis } } } },
    }) : null;
    return V.card('Theo kỳ sale', 'Tính trên đơn đã chọn kỳ, theo kênh và trạng thái đang lọc, không phụ thuộc ô Kỳ ở trên. Bấm một dòng để xem đơn. "Đơn chưa chọn kỳ" là đơn nằm trong những ngày của kỳ mà chưa được chọn', h('div', null, setup, chart, table));
  };
})();
