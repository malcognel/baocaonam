/* Tab "Thẻ voucher" của trang Khuyến mãi: danh sách có lọc theo cột, popup khai voucher. */
(function () {
  'use strict';
  const SD = window.SD;
  const S = SD.orders.sales;
  const table = {};
  const selected = new Set();

  /* voucher: đang sửa (copy: nhân bản từ đó). draft: form đang gõ dở */
  S.editVoucher = ({ voucher, copy, draft, edits, write, readOnly }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const editing = voucher && !copy;
    const form = draft || Object.assign({ issuer: '', name: '', face: '', from: '', to: '', stores: null, note: '' }, JSON.parse(JSON.stringify(voucher || {})));
    if (voucher && copy) form.name = `${voucher.name} (bản sao)`;
    delete form.id;
    const modal = U.editModal(readOnly ? 'Xem voucher' : `${editing ? 'Sửa' : 'Thêm mới'} voucher`);
    const { touch } = modal;
    const body = h('div');
    const issuers = [...new Set(S.vouchers(edits()).map((v) => v.issuer))];
    const set = (k) => (v) => { form[k] = v; touch(); };
    const date = (k, label) => U.formRow(label, V.dateInput(form[k], set(k), { clearable: true, 'aria-label': label }));

    function draw() {
      body.replaceChildren(
        date('from', 'Ngày bắt đầu'), date('to', 'Ngày kết thúc'),
        U.formRow('Áp dụng tại', S.radios([['all', 'Toàn bộ chuỗi'], ['pick', 'Các cửa hàng được chọn']], form.stores ? 'pick' : 'all', (v) => { form.stores = v === 'all' ? null : []; touch(); draw(); })),
        ...(form.stores ? [U.formRow('Cửa hàng', h('div', { class: 'promochips' }, SD.vc.CH_ORDER.map((i) => SD.parse.CHANNELS[i]).map((c) => V.chip(c.name, { on: form.stores.includes(c.name), onClick: () => {
          form.stores = form.stores.includes(c.name) ? form.stores.filter((x) => x !== c.name) : [...form.stores, c.name];
          touch(); draw();
        } }))))] : []),
        U.formRow('Nhà phát hành', U.combo({ value: form.issuer, label: 'Nhà phát hành', options: issuers, onType: set('issuer') }), true),
        U.formRow('Voucher', h('input', { class: 'inp', type: 'text', maxlength: '80', value: form.name, 'aria-label': 'Voucher', oninput: (e) => set('name')(e.target.value) }), true),
        U.formRow('Mệnh giá (đ)', h('input', { class: 'inp', type: 'number', min: '0', step: '1000', inputmode: 'numeric', value: form.face, 'aria-label': 'Mệnh giá', oninput: (e) => set('face')(e.target.value) }), true),
        U.formRow('Mô tả', h('textarea', { class: 'inp', maxlength: '200', 'aria-label': 'Mô tả', oninput: (e) => set('note')(e.target.value) }, form.note || '')));
    }

    const save = async (mode) => {
      const wrong = S.voucherError(form);
      if (wrong) return U.toast(wrong);
      const label = form.name.trim();
      if (!confirm(`${editing ? 'Sửa' : 'Thêm'} voucher "${label}"?`)) return undefined;
      const id = editing ? voucher.id : S.newId();
      if (!(await write(S.saveVoucher(id, form), `${editing ? 'Đã sửa' : 'Đã thêm'} voucher ${label}`))) return undefined;
      modal.close();
      if (mode === 'new') S.editVoucher({ edits, write });
      if (mode === 'copy') S.editVoucher({ edits, write, draft: Object.assign({}, form, { name: `${label} (bản sao)` }) });
      return undefined;
    };
    const remove = editing ? async () => {
      if (!confirm(`Xóa voucher "${voucher.name}"? Voucher mất trên mọi máy. Ngay sau đó có thể Hoàn tác.`)) return;
      if (await write(S.removeVoucher(voucher.id), `Đã xóa voucher ${voucher.name}`)) modal.close();
    } : null;

    draw();
    if (readOnly) body.querySelectorAll('input,textarea,button').forEach((el) => { el.disabled = true; });
    modal.open(h('div', null, body, U.saveFoot({ readOnly, save, leave: modal.leave, remove })));
  };

  S.voucherList = ({ edits, write, may, redraw }) => {
    const U = SD.u;
    const h = U.h;
    const canEdit = may.add || may.edit;
    const today = SD.periods.today();
    const rows = S.vouchers(edits()).map((v) => Object.assign(v, { status: S.voucherStatus(v, today) }));
    const known = new Set(rows.map((r) => r.id));
    [...selected].forEach((id) => { if (!known.has(id)) selected.delete(id); });
    const picked = () => rows.filter((r) => selected.has(r.id));
    const record = (r) => S.vouchers(edits()).find((v) => v.id === r.id);
    const view = (r) => S.editVoucher({ voucher: record(r), edits, write, readOnly: !canEdit });
    async function remove() {
      const list = picked();
      if (!list.length) return;
      const what = list.length === 1 ? `voucher "${list[0].name}"` : `${list.length} voucher`;
      if (!confirm(`Xóa ${what}? Mất trên mọi máy. Ngay sau đó có thể Hoàn tác.`)) return;
      selected.clear();
      await write({ edits: Object.assign({}, ...list.map((r) => S.removeVoucher(r.id).edits)) }, `Đã xóa ${what}`);
    }
    let grid = null;
    const bar = U.toolbar({
      readOnly: !canEdit,
      add: () => S.editVoucher({ edits, write }),
      copy: () => { const r = picked()[0]; if (r) S.editVoucher({ voucher: record(r), copy: true, edits, write }); },
      edit: () => { const r = picked()[0]; if (r) view(r); },
      remove,
      reload: async () => { await SD.daily.reload(); redraw(); },
      export: may.export ? () => (grid ? grid.exportCsv() : U.toast('Chưa có dữ liệu để xuất.')) : null,
      columns: (at) => grid && grid.columns(at),
    });
    const text = (k, label) => ({ k, label, filter: 'text', get: (r) => r[k], cls: 'wrap' });
    const day = (k, label) => ({ k, label, filter: 'date', get: (r) => r[k], fmt: (v) => (v ? U.dateVN(v) : 'Không giới hạn') });
    if (rows.length) {
      grid = U.dataTable({
        rows, state: table, sheet: true, pageSize: 50, csv: 'the-voucher', selected, rowId: (r) => r.id, onSelect: () => bar.set(selected.size),
        onRow: view, openKey: 'name',
        cols: [
          text('issuer', 'Nhà phát hành'), text('name', 'Voucher'), day('from', 'Ngày bắt đầu'), day('to', 'Ngày kết thúc'), text('note', 'Mô tả'),
          { k: 'face', label: 'Mệnh giá', num: true, filter: 'num', sum: false, get: (r) => r.face, fmt: (v) => U.vnd(v) },
          { k: 'stores', label: 'Áp dụng tại', filter: 'text', cls: 'wrap', get: (r) => (r.stores ? r.stores.join(', ') : 'Toàn bộ chuỗi') },
          { k: 'status', label: 'Trạng thái', filter: ['Đang áp dụng', 'Chưa áp dụng', 'Hết hạn'].map((v) => [v, v]), get: (r) => r.status },
        ],
      });
    }
    bar.set(selected.size);
    return h('div', { class: 'card' }, bar.el, grid ? grid.el : h('div', { class: 'mute' }, 'Chưa có voucher nào. Bấm "Thêm mới" để tạo.'));
  };
})();
