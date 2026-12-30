/* Popup "Nhập khẩu hàng hóa": chọn file, chỉnh cột nếu nhận sai, xem trước, xác nhận rồi ghi. */
(function () {
  'use strict';
  const M = SD.products;
  const PREVIEW = 8;

  async function readFile(file) {
    const rows = await M.readSheet(await SD.excel(), file);
    if (rows.length < 2) throw new Error('File không có dòng hàng hóa nào.');
    return rows;
  }

  /* open({ items(): hàng đang có, gone(): dấu hàng đã xóa, commit(changes, câu báo): Promise<boolean> }) */
  M.importDialog = ({ items, gone, commit }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const I = M.importer;
    let file = null; // { name, rows, header, map }
    let merge = true;
    let revive = false; // nhập lại cả hàng đã xóa trên web
    let error = null;
    let busy = false;
    let choices = new Set(); // chỗ lệch chọn lấy theo file
    let table = {};
    const body = h('div');
    const box = U.modal('Nhập khẩu hàng hóa', body, { width: '1100px' });

    async function pick(files) {
      if (!files[0]) return;
      error = null;
      choices = new Set(); table = {}; revive = false;
      try {
        const rows = await readFile(files[0]);
        file = Object.assign({ name: files[0].name, rows }, I.guess(rows));
      } catch (e) { file = null; error = e.message; }
      draw();
    }

    async function save(plan) {
      const what = `${plan.added} hàng hóa mới, cập nhật ${plan.updated}`;
      if (busy || !confirm(`Thêm ${what} vào danh sách chung của mọi cửa hàng? Ngay sau đó có thể Hoàn tác.`)) return;
      busy = true; draw();
      const ok = await commit(plan.changes, `Đã nhập từ file: thêm ${what}`, { backup: true });
      busy = false;
      if (ok) box.close(); else draw();
    }

    function columns() {
      const names = Array.from(I.headers(file.rows, file.header), (v, i) => [String(i), v ? String(v).replace(/\s+/g, ' ') : `Cột ${i + 1}`]);
      return h('div', { class: 'binfo' }, I.FIELDS.map(([k, label]) => U.formRow(label,
        V.select([['', '— Không dùng —'], ...names], file.map[k] === undefined ? '' : String(file.map[k]), (v) => { if (v === '') delete file.map[k]; else file.map[k] = Number(v); draw(); }),
        k === 'sku' || k === 'name')));
    }

    function preview(plan) {
      const head = [['Mã SKU'], ['Tên hàng hóa'], ['Biến thể', 1], ['Giá bán', 1], ['Sẽ']];
      return U.sheet.table(head, plan.rows.slice(0, PREVIEW).map(({ product: p, isNew }) => h('tr', null,
        h('td', null, p.sku), h('td', { class: 'wrap' }, p.name), h('td', { class: 'num' }, p.variants.length ? U.int(p.variants.length) : ''),
        h('td', { class: 'num' }, U.vnd(p.price)), h('td', null, isNew ? 'Thêm mới' : 'Cập nhật'))));
    }

    function result() {
      if (file.map.sku === undefined || file.map.name === undefined) return [V.banner('warn', 'Chọn cột "Mã SKU" và "Tên hàng hóa" để xem trước.')];
      const read = I.readRows(file.rows, file.header, file.map);
      const list = I.group(read.list, merge);
      const made = () => I.plan(items(), list, new Date().toISOString(), choices, revive ? {} : gone());
      const plan = made();
      const dead = revive ? I.plan(items(), list, new Date().toISOString(), choices, gone()).gone : plan.gone;
      const bad = [...read.skipped, ...plan.skipped];
      const count = plan.added + plan.updated;
      const writes = Object.keys(plan.changes).length;
      return [
        h('div', { class: 'fsec' }, 'Xem trước'),
        h('p', null, h('b', null, `Thêm mới ${U.int(plan.added)} · Cập nhật ${U.int(plan.updated)} · Không đổi ${U.int(plan.same)} · Bỏ qua ${U.int(bad.length)}`), ` (từ ${U.int(read.list.length)} dòng trong file)`),
        dead ? h('div', { class: 'fchecks' }, h('label', null, h('input', { type: 'checkbox', checked: revive, onchange: (e) => { revive = e.target.checked; draw(); } }), `Nhập lại cả ${U.int(dead)} hàng hóa đã xóa trên web`)) : null,
        plan.rows.length ? preview(plan) : null,
        plan.rows.length > PREVIEW ? h('div', { class: 'mute' }, `…và ${U.int(plan.rows.length - PREVIEW)} hàng hóa nữa.`) : null,
        bad.length ? V.issues(bad.slice(0, PREVIEW).map((text) => ({ level: 'warn', text })).concat(bad.length > PREVIEW ? [{ level: 'warn', text: `…và ${bad.length - PREVIEW} dòng nữa.` }] : [])) : null,
        SD.conflictCard({ list: plan.conflicts, take: choices, state: table, label: 'Mã SKU' }),
        h('div', { class: 'mfoot' },
          h('button', { class: 'btn pri', disabled: busy || !writes, onclick: () => save(made()) }, U.ico('up'), busy ? 'Đang lưu…' : count || !writes ? `Nhập ${U.int(count)} hàng hóa` : 'Ghi nhớ lựa chọn'),
          U.btn('close', 'Hủy bỏ', () => box.close())),
      ];
    }

    function draw() {
      body.replaceChildren(...[
        V.dropzone(file ? file.name : 'Chọn file Excel danh sách hàng hóa', file ? 'Bấm để chọn file khác' : 'Kéo file vào đây hoặc bấm để chọn (.xlsx, .xls, .csv)', pick),
        error ? V.banner('err', error) : null,
        ...(file ? [
          h('div', { class: 'fsec' }, 'Cột trong file'), columns(),
          h('div', { class: 'fchecks' }, h('label', null, h('input', { type: 'checkbox', checked: merge, onchange: (e) => { merge = e.target.checked; draw(); } }), 'Gộp mã biến thể (màu, size) vào mã cha')),
          ...result(),
        ] : [])].filter(Boolean));
    }
    draw();
  };
})();
