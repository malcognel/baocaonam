/* Popup khai một chương trình khuyến mại (tạo, sửa, nhân bản): thông tin chung, thời gian, cửa hàng và phần riêng
   của hình thức (promo-fields.js). Web chỉ lưu để thống kê, không tự giảm tiền trên đơn. */
(function () {
  'use strict';
  const SD = window.SD;
  const NS = SD.orders;
  const S = NS.sales;
  const DAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
  const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

  /* menu chọn hình thức ở nút "Thêm mới" */
  S.newPromo = (anchor, opt) => SD.u.menu(anchor, Object.entries(S.TYPES).map(([type, label]) => [label, () => S.editPromo(Object.assign({}, opt, { type }))]));

  async function goodsList() {
    const store = SD.cloudStore.store('products');
    let doc = await store.cached().catch(() => null);
    if (!doc || !Object.keys(doc.items || {}).length) doc = await store.pull().catch(() => doc); // chưa đăng nhập thì chọn trong hàng đã bán
    const sales = SD.daily.cached();
    return S.goods(doc, sales ? Object.values(SD.dailyEdits.apply(sales.orders, sales.edits)) : []);
  }

  /* promo: đang sửa (copy: nhân bản từ promo). draft: form đang gõ dở ("Lưu và nhân bản"). orders(): có thì thêm nút "Xem đơn" */
  S.editPromo = async (opt) => {
    const { promo, copy, type, draft, edits, write, onSaved, orders } = opt;
    const U = SD.u;
    const h = U.h;
    const V = SD.vc;
    const goods = await goodsList();
    const editing = promo && !copy;
    const form = draft || S.programForm(promo, type);
    if (promo && copy) form.name = `${promo.name} (bản sao)`;
    delete form.id;
    const modal = U.editModal(`${editing ? 'Sửa' : 'Thêm'} chương trình khuyến mại`);
    const { touch } = modal;
    const undo = U.undoStack();
    const kept = {}; // phần riêng của từng hình thức, đổi qua lại không mất
    let tab = 'main';
    const tabs = h('div', { class: 'promotabs' });
    const body = h('div');
    const redraw = () => draw();
    const ctx = { form, goods, touch, redraw, keep: (message, restore) => undo.push(message, restore) };

    const text = (k, max, placeholder) => h('input', { class: 'inp', type: 'text', maxlength: max, value: form[k] || '', placeholder, 'aria-label': placeholder, oninput: (e) => { form[k] = e.target.value; touch(); } });
    const check = (k, label) => h('label', { class: 'fcheck' }, h('input', { type: 'checkbox', checked: form[k], onchange: (e) => { form[k] = e.target.checked; touch(); } }), label);
    const date = (k, label) => U.formRow(label, V.dateInput(form[k], (v) => { form[k] = v; touch(); }, { clearable: true, 'aria-label': label }));
    const time = (k, label) => U.formRow(label, U.combo({ value: form[k], options: TIMES, label, placeholder: 'Không giới hạn', onType: (v) => { form[k] = v; touch(); } }));
    const toggle = (list, v) => { const i = list.indexOf(v); if (i < 0) list.push(v); else list.splice(i, 1); touch(); draw(); };

    function setType(next) {
      kept[form.type] = form.rule;
      form.type = next;
      form.rule = kept[next] || S.programForm(null, next).rule;
      if (!S.hasCond(next)) tab = 'main';
      touch(); draw();
    }

    function main() {
      return h('div', null,
        h('div', { class: 'fsec' }, 'Thông tin chung'),
        U.formRow('Hình thức', V.select(Object.entries(S.TYPES), form.type, setType), true),
        U.formRow('Tên chương trình', text('name', '80', 'Tên chương trình'), true),
        U.formRow('Mô tả', text('note', '200', 'Mô tả')),
        U.formRow('Áp dụng cho', h('div', { class: 'dpair' },
          V.select([['all', 'Tất cả khách hàng'], ['group', 'Nhóm khách hàng']], form.who === null ? 'all' : 'group', (v) => { form.who = v === 'all' ? null : ''; touch(); draw(); }),
          form.who === null ? null : text('who', '60', 'Tên nhóm khách hàng'))),
        U.formRow('Trạng thái', check('stopped', 'Ngừng theo dõi')),
        h('div', { class: 'fsec' }, 'Thời gian áp dụng'),
        h('div', { class: 'hint' }, 'Bỏ trống ngày, giờ là không giới hạn.'),
        date('from', 'Ngày bắt đầu'), date('to', 'Ngày kết thúc'),
        U.formRow('Ngày trong tuần', h('div', { class: 'promochips' }, DAYS.map((label, i) => V.chip(label, { on: !form.days.length || form.days.includes(i + 1), onClick: () => {
          if (!form.days.length) form.days = DAYS.map((_, n) => n + 1);
          toggle(form.days, i + 1);
        } })))),
        time('t1', 'Giờ bắt đầu'), time('t2', 'Giờ kết thúc'),
        h('div', { class: 'fsec' }, 'Cửa hàng áp dụng'),
        S.radios([['all', 'Toàn bộ chuỗi'], ['pick', 'Các cửa hàng được chọn']], form.stores ? 'pick' : 'all', (v) => { form.stores = v === 'all' ? null : []; touch(); draw(); }),
        form.stores ? h('div', { class: 'promochips' }, SD.parse.ORDER.map((i) => SD.parse.CHANNELS[i]).map((c) => V.chip(c.name, { on: form.stores.includes(c.name), onClick: () => toggle(form.stores, c.name) }))) : null,
        S.promoRule(ctx));
    }

    function draw() {
      tabs.replaceChildren(...[['main', 'Khuyến mại'], ['cond', 'Điều kiện áp dụng']].filter(([k]) => k === 'main' || S.hasCond(form.type))
        .map(([k, label]) => V.chip(label, { on: tab === k, onClick: () => { tab = k; draw(); } })));
      body.replaceChildren(tab === 'main' ? main() : S.promoCond(ctx));
    }

    const save = async (mode) => {
      const wrong = S.promoError(form, S.promos(edits()), editing ? promo.id : undefined) || S.programError(form);
      if (wrong) return U.toast(wrong);
      const label = form.name.trim();
      if (!confirm(editing ? `Sửa chương trình "${label}"? Kỳ sale và đơn đang chọn đổi theo.` : `Thêm chương trình "${label}"?`)) return undefined;
      const id = editing ? promo.id : S.newId();
      if (!(await write(S.savePromo(id, S.programRecord(form)), `${editing ? 'Đã sửa' : 'Đã thêm'} chương trình ${label}`))) return undefined;
      modal.close();
      if (onSaved) onSaved(id);
      const next = { edits, write, onSaved };
      if (mode === 'new') S.editPromo(Object.assign(next, { type: form.type }));
      if (mode === 'copy') S.editPromo(Object.assign(next, { draft: Object.assign(JSON.parse(JSON.stringify(form)), { name: `${label} (bản sao)` }) }));
      return undefined;
    };
    const remove = editing ? async () => {
      if (!confirm(`Xóa chương trình "${promo.name}"? Kỳ sale và đơn đang chọn bỏ chương trình này, trên mọi máy. Ngay sau đó có thể Hoàn tác.`)) return;
      if (await write(S.removePromo(promo.id), `Đã xóa chương trình ${promo.name}`)) modal.close();
    } : null;

    draw();
    const foot = U.saveFoot({ save, leave: modal.leave, remove });
    if (orders) foot.append(U.btn('search', 'Xem đơn', orders));
    modal.open(h('div', null, check('auto', 'Tự động áp dụng chương trình này khi tính tiền (chỉ lưu lại, web không tự giảm)'), tabs, undo.el, body, foot));
  };
})();
