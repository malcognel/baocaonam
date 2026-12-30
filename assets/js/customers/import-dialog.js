/* Popup "Nhập khẩu khách hàng": chọn file, xem trước số lượng, xác nhận rồi ghi. */
(function () {
  'use strict';
  const SD = window.SD;
  const C = SD.customers;
  const PREVIEW = 8;

  /* open({ plan(parsed, choices, revive): Promise<kế hoạch>, commit(changes, câu báo, tùy chọn): Promise<boolean> }) */
  C.importDialog = ({ plan, commit }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    let file = null; // { name, parsed, plan }
    let error = null;
    let busy = '';
    let choices = new Set(); // chỗ lệch chọn lấy theo file
    let revive = false; // nhập lại cả hồ sơ đã xóa trên web
    let dead = 0; // số hồ sơ trong file đã bị xóa trên web
    let table = {};
    const body = h('div');
    const box = U.modal('Nhập khẩu khách hàng', body, { width: '900px' });

    async function pick(files) {
      if (!files[0] || busy) return;
      error = null; file = null; choices = new Set(); table = {}; revive = false; busy = 'Đang đọc file…'; draw();
      try {
        const parsed = C.readImport(await SD.products.readSheet(await SD.excel(), files[0]), new Date().getFullYear());
        if (!parsed) throw new Error('Không thấy cột Tel và CustomerName. Chọn file "Danh mục khách hàng" xuất từ phần mềm bán hàng.');
        file = { name: files[0].name, parsed, plan: await plan(parsed, choices, revive) };
        dead = file.plan.gone;
      } catch (e) { error = e.message; }
      busy = ''; draw();
    }

    async function save() {
      const { added, updated } = file.plan;
      const what = `${U.int(added)} hồ sơ khách mới, cập nhật ${U.int(updated)}`;
      if (busy || !confirm(`Thêm ${what}? Ngay sau đó có thể Hoàn tác.`)) return;
      busy = 'Đang lưu…'; draw();
      try {
        const fresh = await plan(file.parsed, choices, revive); // tính lại trên bản mới nhất
        if (await commit(fresh.changes, `Đã nhập từ file: thêm ${U.int(fresh.added)} hồ sơ khách mới, cập nhật ${U.int(fresh.updated)}`, { backup: true })) return box.close();
      } catch (e) { error = e.message; }
      busy = ''; draw();
      return undefined;
    }

    async function toggleRevive(on) {
      revive = on; busy = 'Đang tính lại…'; draw();
      try { file.plan = await plan(file.parsed, choices, revive); } catch (e) { error = e.message; }
      busy = ''; draw();
    }

    function result() {
      const p = file.plan;
      const count = p.added + p.updated;
      const writes = Object.keys(p.changes).length;
      const line = (label, n) => h('tr', null, h('td', null, label), h('td', { class: 'num' }, U.int(n)));
      return [
        h('div', { class: 'fsec' }, 'Xem trước'),
        U.sheet.table([['Trong file'], ['Số khách', 1]], [
          line('Khách đã có đơn trên web', p.matched), line('· Hồ sơ mới', p.added), line('· Cập nhật', p.updated), line('· Không đổi', p.same),
          line('Được thêm địa chỉ', p.fields.addresses), line('Được thêm ngày sinh', p.fields.birthday), line('Được thêm giới tính', p.fields.gender), line('Được thêm email', p.fields.email),
          line('Chưa có đơn trên web: không nhập', p.outside), line('Số điện thoại thiếu: không nhập', file.parsed.noPhone),
        ]),
        dead ? h('div', { class: 'fchecks' }, h('label', null, h('input', { type: 'checkbox', checked: revive, disabled: !!busy, onchange: (e) => toggleRevive(e.target.checked) }), `Nhập lại cả ${U.int(dead)} hồ sơ đã xóa trên web`)) : null,
        p.rows.length ? U.sheet.table([['SĐT'], ['Tên khách'], ['Địa chỉ']], p.rows.slice(0, PREVIEW).map((r) => h('tr', null,
          h('td', null, r.phone), h('td', null, r.name || ''), h('td', { class: 'wrap' }, (r.addresses || []).join(' · '))))) : null,
        count > PREVIEW ? h('div', { class: 'mute' }, `…và ${U.int(count - PREVIEW)} khách nữa.`) : null,
        SD.conflictCard({ list: p.conflicts, take: choices, state: table, label: 'SĐT' }),
        h('div', { class: 'mfoot' },
          h('button', { class: 'btn pri', disabled: !!busy || !writes, onclick: save }, U.ico('up'), busy || (count || !writes ? `Nhập ${U.int(count)} khách` : 'Ghi nhớ lựa chọn')),
          U.btn('close', 'Hủy bỏ', () => box.close())),
      ];
    }

    function draw() {
      body.replaceChildren(...[
        V.dropzone(file ? file.name : 'Chọn file Excel danh mục khách hàng', file ? 'Bấm để chọn file khác' : 'Kéo file vào đây hoặc bấm để chọn (.xlsx, .xls, .csv)', pick),
        busy && !file ? h('div', { class: 'mute' }, busy) : null,
        error ? V.banner('err', error) : null,
        ...(file ? result() : []),
      ].filter(Boolean));
    }
    draw();
  };
})();
