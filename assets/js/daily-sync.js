/* Đồng bộ đơn hàng Doanh số Online với Drive. Trên máy vẫn giữ một bản (khóa 'orders') để mở khi mất mạng.
   base = bản trên Drive ở lần đồng bộ trước; thay đổi của máy này = chỗ bản trên máy khác base.
   Nhờ vậy sửa lúc mất mạng được gửi lên sau, và không đè thay đổi của máy khác. */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});

  /* mỗi đơn, mỗi chỉnh sửa, mỗi dòng nhật ký là một bản ghi trên Drive */
  function toItems(store) {
    const out = Object.assign({}, store.orders);
    for (const [k, v] of Object.entries(store.edits || {})) out['edit:' + k] = v;
    for (const f of store.files || []) out[`log:${f.at}|${f.name}`] = f;
    return out;
  }
  function fromItems(items, updatedAt) {
    const orders = {}, edits = {}, files = [];
    for (const [k, v] of Object.entries(items)) {
      if (k.startsWith('edit:')) edits[k.slice(5)] = v;
      else if (k.startsWith('log:')) files.push(v);
      else orders[k] = v;
    }
    files.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    return { orders, files, edits, updatedAt: updatedAt || null };
  }
  const diff = (base, cur) => {
    const out = {};
    for (const [k, v] of Object.entries(cur)) if (JSON.stringify(v) !== JSON.stringify(base[k])) out[k] = v;
    for (const k of Object.keys(base)) if (!(k in cur)) out[k] = null;
    return out;
  };
  const patch = (items, changes) => {
    const out = Object.assign({}, items);
    for (const [k, v] of Object.entries(changes)) { if (v === null) delete out[k]; else out[k] = v; }
    return out;
  };
  /* hai máy cùng sửa một đơn: chỉ ô máy này đã đổi (so với base) mới đè lên bản trên Drive */
  const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function merge3(base, local, server) {
    if (eq(server, base)) return local;
    if (eq(local, base)) return server;
    if (!plain(local) || !plain(server)) return local; // cùng một ô: người lưu sau thắng
    const was = plain(base) ? base : {};
    const out = {};
    for (const k of new Set([...Object.keys(server), ...Object.keys(local)])) {
      const v = merge3(was[k], local[k], server[k]);
      if (v !== undefined) out[k] = v;
    }
    return Object.keys(out).length ? out : undefined;
  }
  const rebase = (changes, base, server) => Object.fromEntries(Object.entries(changes).map(([k, v]) => {
    if (k.startsWith('log:') || v === null) return [k, v];
    const merged = merge3(base[k], v, server[k]);
    return [k, merged === undefined ? null : merged];
  }));

  /* lần đầu của một máy: chỉ đưa lên những tháng mà Drive chưa có, để không làm sống lại đơn đã bỏ */
  function firstChanges(local, server) {
    const month = (o) => o.src + '|' + o.t.slice(0, 7);
    const isOrder = (k) => !k.startsWith('edit:') && !k.startsWith('log:');
    const have = new Set(Object.entries(server).filter(([k]) => isOrder(k)).map(([, o]) => month(o)));
    return Object.fromEntries(Object.entries(local).filter(([k, v]) => !(k in server) && !(isOrder(k) && have.has(month(v)))));
  }

  /* hoàn tác một lần ghi (before → after): chỉ trả lại các bản ghi lần đó đã đổi; tag, sửa tay, đơn gõ sau đó giữ nguyên */
  const revert = (current, before, after) => fromItems(patch(toItems(current), diff(toItems(after), toItems(before))), before.updatedAt);
  if (SD.daily) SD.daily.revert = revert;

  const logic = { toItems, fromItems, diff, patch, rebase, firstChanges, revert };
  if (typeof module !== 'undefined' && module.exports) module.exports = logic;
  if (!root.document) return;

  const Y = SD.daily;
  const D = SD.data;
  const BASE = 'orders_base';
  const BACKUP = 'orders_backup'; // giữ trên máy để tải lại trang vẫn còn yêu cầu sao lưu
  Y.needBackup = () => D.kvSet(BACKUP, true);
  const localLoad = Y.load;
  const localSave = Y.save;
  let running = null, again = false, watcher = null;
  let waiting = false; // bỏ lượt vì đang mở popup: lần dò sau phải đồng bộ lại

  /* đọc lỗi phải dừng đồng bộ: coi là trống thì mọi đơn bị hiểu là đã xóa và xóa luôn trên Drive */
  const read = () => D.kvGet('orders').then((o) => o || { orders: {}, files: [], updatedAt: null });

  async function once() {
    if (!SD.cloud.cfg()) return false;
    waiting = !!document.querySelector('.mask'); // đang mở popup sửa thì chờ
    if (waiting) return false;
    const cloud = SD.cloudStore.store('orders');
    const local = toItems(await read());
    const base = await D.kvGet(BASE);
    let doc = await cloud.pull();
    const may = SD.state.perms.orders;
    const canWrite = may.add || may.edit || may.import;
    const pending = !canWrite ? {} : base ? rebase(diff(base, local), base, doc.items) : firstChanges(local, doc.items);
    if (Object.keys(pending).length) {
      const backup = await D.kvGet(BACKUP);
      // base: bản vừa đọc; máy khác ghi chen vào giữa thì máy chủ gộp theo đó
      const seenBase = Object.fromEntries(Object.keys(pending).map((k) => [k, doc.items[k] || null]));
      doc = await cloud.save(pending, { base: seenBase, backup: !!backup });
      if (backup) await D.kvSet(BACKUP, false);
    }
    // máy chủ bỏ thay đổi vai này không được làm: bản trên máy quay về đúng Drive
    if (doc.skipped) SD.u.toast(`${doc.skipped} thay đổi không được phép nên đã bỏ.`, 6000);
    const now = toItems(await read());
    const late = canWrite ? rebase(diff(local, now), local, doc.items) : {}; // thay đổi xảy ra trong lúc đang đồng bộ
    const next = fromItems(patch(doc.items, late), doc.updatedAt);
    await D.saveOrders(next);
    await D.kvSet(BASE, doc.items);
    if (Object.keys(late).length) again = true;
    Y.set(next);
    return Object.keys(diff(now, toItems(next))).length > 0;
  }

  Y.sync = () => {
    if (running) { again = true; return running; }
    Y.syncing = true;
    running = (async () => {
      const errorBefore = Y.syncError;
      const wasEmpty = !Object.keys((Y.cached() || { orders: {} }).orders).length;
      let changed = false;
      try {
        do { again = false; changed = (await once()) || changed; } while (again);
        Y.syncError = null;
      } catch (e) { console.warn('đồng bộ đơn', e); Y.syncError = e.message; }
      Y.syncing = false;
      running = null;
      if (watcher && !document.querySelector('.mask') && (changed || wasEmpty || errorBefore !== Y.syncError)) watcher(changed);
    })();
    return running;
  };
  /* trang đang mở đăng ký hàm vẽ lại rồi đồng bộ; redraw(true) = dữ liệu vừa đổi từ Drive */
  Y.watch = (el, redraw) => {
    watcher = redraw;
    localLoad().then(() => Y.sync());
    SD.live.watch('orders', el, () => Y.sync(), () => !!Y.syncError || waiting);
  };
  Y.save = async (next) => { await localSave(next); Y.sync(); };

  /* dòng báo tình trạng đồng bộ, đặt đầu trang */
  Y.syncNote = () => {
    if (Y.syncError) return SD.vc.banner('err', `Chưa đồng bộ Drive: ${Y.syncError}. Đơn trên máy này vẫn được giữ.`);
    return Y.syncing && !Object.keys((Y.cached() || { orders: {} }).orders).length ? SD.vc.banner('info', 'Đang lấy đơn từ Drive…') : null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
