/* Popup thêm / sửa tài khoản nhân viên. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = (SD.accounts = SD.accounts || {});
  const HINT = {
    manager: 'Toàn quyền, kể cả giá vốn và tài khoản.',
    sales: 'Đơn hàng: xem, thêm, sửa, nhập file. Sản phẩm: chỉ xem, không thấy giá vốn.',
    marketing: 'Chỉ xem đơn (che người nhận, SĐT, địa chỉ, ghi chú) và sản phẩm (không thấy giá vốn).',
  };

  /* account: bản đang sửa, null = tạo mới. onSave(dữ liệu tài khoản, mật khẩu mới hoặc '') */
  NS.form = ({ account, onSave }) => {
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const isNew = !account || account.create;
    const a = Object.assign({ id: '', name: '', role: 'sales', active: true }, account);
    let pass = '';
    let again = '';
    const modal = U.editModal(isNew ? 'Thêm tài khoản' : `Sửa tài khoản ${a.id}`);
    const { touch } = modal;

    const text = (value, attrs, set) => h('input', Object.assign({ class: 'inp', type: 'text', value, autocomplete: 'off', oninput: (e) => { set(e.target.value); touch(); } }, attrs));
    const secret = (label, set) => text('', { type: 'password', autocomplete: 'new-password', 'aria-label': label }, set);
    const hint = h('div', { class: 'mute' });
    const picks = h('div', { class: 'sfrow', style: { marginTop: '0' } });
    /* chọn được nhiều vai, quyền là gộp lại; gợi ý theo vai rộng nhất đang chọn */
    function drawRoles() {
      const on = SD.perms.rolesOf(a.role);
      const top = SD.perms.PICKS.find((r) => on.includes(r));
      hint.textContent = !top ? 'Chọn ít nhất một vai.' : HINT[top] + (on.length > 1 ? ' Marketing không thêm quyền nào ngoài Sales.' : '');
      picks.replaceChildren(...['sales', 'marketing', 'manager'].map((r) => V.toggle(SD.perms.ROLE_NAMES[r], on.includes(r), () => { a.role = SD.perms.toggleRole(a.role, r); drawRoles(); touch(); })));
    }
    drawRoles();
    const state = (value, label) => h('label', null, h('input', { type: 'radio', name: 'acc-state', checked: a.active === value, onchange: () => { a.active = value; touch(); } }), label);

    const question = (id) => {
      if (isNew) return `Tạo tài khoản ${id} (${SD.perms.roleName(a.role)})? Tài khoản không xóa được, chỉ khóa được.`;
      return [`Lưu tài khoản ${id}?`,
        account.active && !a.active ? 'Tài khoản bị khóa, máy đang đăng nhập sẽ bị đăng xuất.' : '',
        pass ? 'Mật khẩu cũ mất và không lấy lại được.' : ''].filter(Boolean).join(' ');
    };
    const save = () => {
      const id = NS.cleanId(a.id);
      const name = a.name.trim();
      if (!/^[a-z0-9._-]{3,20}$/.test(id)) return U.toast('ID gồm 3–20 ký tự: chữ không dấu, số, dấu . _ -');
      if (!name) return U.toast('Chưa nhập tên.');
      if (!a.role) return U.toast('Chọn ít nhất một vai.');
      if (isNew && !pass) return U.toast('Chưa đặt mật khẩu.');
      if (pass && pass.length < 8) return U.toast('Mật khẩu cần ít nhất 8 ký tự.');
      if (pass !== again) return U.toast('Hai lần nhập mật khẩu không khớp.');
      if (!confirm(question(id))) return undefined;
      modal.close();
      return onSave({ create: isNew, id, name, role: a.role, active: a.active }, pass);
    };

    modal.open(h('div', null,
      U.formRow('ID đăng nhập', text(a.id, { disabled: !isNew, autocapitalize: 'none' }, (v) => { a.id = v; }), isNew),
      U.formRow('Tên nhân viên', text(a.name, {}, (v) => { a.name = v; }), true),
      h('div', { class: 'frow' }, h('span', null, 'Vai', h('b', { class: 'req' }, ' *')), picks), // không dùng U.formRow: chip không được lồng trong label
      U.formRow('', hint),
      isNew ? null : h('div', { class: 'fchecks' }, h('b', null, 'Trạng thái'), state(true, 'Đang dùng'), state(false, 'Đã khóa')),
      U.formRow(isNew ? 'Mật khẩu' : 'Mật khẩu mới (bỏ trống = giữ nguyên)', secret('Mật khẩu', (v) => { pass = v; }), isNew),
      U.formRow('Nhập lại mật khẩu', secret('Nhập lại mật khẩu', (v) => { again = v; }), isNew),
      U.saveFoot({ single: true, save, leave: modal.leave })));
  };
})();
