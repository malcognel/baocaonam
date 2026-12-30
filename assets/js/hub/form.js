/* Popup mục tiêu tháng của Executive Ads Hub. */
(function () {
  'use strict';
  const SD = window.SD;

  const FIELDS = [
    ['revenue', 'Doanh thu mục tiêu (đ)'], ['budget', 'Ngân sách quảng cáo (đ)'], ['cir', 'CIR trần (%)'],
    ['shopee', 'Shopee Ads đã chi trong tháng (đ)'], ['feePct', 'Thuế và phí Meta (%)'],
  ];

  /* value: bản ghi đang có của tháng; onSave(bản ghi | null khi bỏ trống hết) */
  SD.hub.form = ({ month, value, onSave, draft }) => {
    const U = SD.u;
    const h = U.h;
    const form = Object.assign({}, value, draft); // draft: số đã gõ ở lần lưu lỗi
    const modal = U.editModal('Mục tiêu tháng ' + U.monthVN(month));
    const input = (k) => h('input', { class: 'inp', type: 'number', min: '0', inputmode: 'decimal', value: form[k] === undefined ? '' : form[k], oninput: (e) => { form[k] = e.target.value; modal.touch(); } });

    const save = () => {
      /* giữ các khóa popup này không có ô (mục tiêu doanh thu SUNDAY, moments) */
      const record = Object.assign({}, value);
      FIELDS.forEach(([k]) => delete record[k]);
      for (const [k, label] of FIELDS) {
        if (form[k] === undefined || form[k] === '') continue;
        const n = Number(form[k]);
        if (!Number.isFinite(n) || n < 0) return U.toast(label + ' phải là số không âm');
        record[k] = n;
      }
      if (!confirm(`Lưu mục tiêu tháng ${U.monthVN(month)}?`)) return undefined;
      modal.close();
      return Promise.resolve(onSave(Object.keys(record).length ? record : null)).then((ok) => {
        if (ok !== false) return;
        /* mở lại trên bản ghi mới nhất, chỉ đắp các ô vừa sửa để không đè số người khác vừa lưu */
        const typed = Object.fromEntries(FIELDS.map(([k]) => [k, form[k]]).filter(([k, v]) => String(v === undefined ? '' : v) !== String(value && value[k] !== undefined ? value[k] : '')));
        SD.hub.form({ month, value: SD.hub.goals.items()[month], onSave, draft: typed });
      });
    };

    modal.open(h('div', null,
      FIELDS.map(([k, label]) => U.formRow(label, input(k))),
      h('div', { class: 'mute' }, 'Để trống ô nào thì không chấm ô đó. Shopee Ads là số đã chi đến hôm nhập.'),
      U.saveFoot({ single: true, save, leave: modal.leave })));
    if (draft) modal.touch();
  };
})();
