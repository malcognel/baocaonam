/* Trang Tài khoản (chỉ Quản lý): tạo, sửa, khóa, đặt lại mật khẩu. Danh sách nằm trên Apps Script. */
(function () {
  'use strict';
  const SD = window.SD;
  const selected = new Set();
  const table = {};

  SD.views = SD.views || {};
  SD.views.accounts = () => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const root = h('div');
    let list = null;
    let problem = null;
    let undo = null; // { message, account }

    async function reload() {
      problem = null; draw();
      try { list = await SD.accounts.list(); } catch (e) { problem = e.message; }
      draw();
    }
    /* before: bản trước khi sửa, để Hoàn tác tên, vai, trạng thái (mật khẩu thì không lấy lại được) */
    async function send(input, password, before) {
      try { list = await SD.accounts.save(input, password); }
      catch (e) {
        U.toast('Chưa lưu được: ' + e.message, 7000);
        return SD.accounts.form({ account: input, onSave: (i, p) => send(i, p, before) });
      }
      const changed = before && ['name', 'role', 'active'].some((k) => before[k] !== input[k]);
      undo = changed ? { message: `Đã sửa tài khoản ${input.id}`, account: before } : null;
      if (!undo) U.toast(input.create ? `Đã tạo tài khoản ${input.id}` : `Đã lưu tài khoản ${input.id}`);
      draw();
      return undefined;
    }
    const open = (account) => SD.accounts.form({ account, onSave: (input, password) => send(input, password, account) });

    async function revert() {
      const back = Object.assign({ create: false }, undo.account);
      try { list = await SD.accounts.save(back, ''); undo = null; U.toast('Đã hoàn tác.'); draw(); }
      catch (e) { U.toast('Không hoàn tác được: ' + e.message, 7000); }
    }

    const picked = () => (list || []).filter((a) => selected.has(a.id));
    const bar = U.toolbar({
      add: () => open(null),
      edit: () => picked().length === 1 && open(picked()[0]),
      reload,
      columns: (at) => shownGrid && shownGrid.columns(at),
    });
    let shownGrid = null;
    const onSelect = () => bar.set(picked().length);

    const grid = () => (shownGrid = U.dataTable({
      rows: list, state: table, sheet: true, pageSize: 50, selected, rowId: (a) => a.id, onSelect, onRow: open,
      sort: { k: 'id', dir: 'asc' },
      cols: [
        { k: 'id', label: 'ID', filter: 'text', get: (a) => a.id, fmt: (v) => h('span', { class: 'link' }, v) },
        { k: 'name', label: 'Tên', filter: 'text', get: (a) => a.name },
        { k: 'role', label: 'Vai', filter: 'text', get: (a) => SD.perms.roleName(a.role) },
        { k: 'active', label: 'Trạng thái', get: (a) => (a.active ? 'Đang dùng' : 'Đã khóa') },
        { k: 'createdAt', label: 'Ngày tạo', get: (a) => a.createdAt, fmt: (v) => U.dtVN(v) },
      ],
    })).el;

    function draw() {
      onSelect();
      root.replaceChildren(...[
        problem ? V.banner('err', 'Không đọc được danh sách tài khoản: ' + problem + '.') : null,
        undo ? V.undoBanner([undo.message], revert) : null,
        h('div', { class: 'card' }, bar.el,
          list && list.length ? grid() : h('div', { class: 'mute' }, list ? 'Chưa có tài khoản nào. Bấm "Thêm mới" để tạo cho nhân viên.' : problem ? '' : 'Đang tải danh sách tài khoản…'))].filter(Boolean));
    }

    reload();
    return root;
  };
})();
