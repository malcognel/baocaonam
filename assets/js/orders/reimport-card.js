/* Màn xem trước nhập đơn: chỗ lệch giữa bản web và file, đơn có tag/sửa sắp biến mất, phần sửa không còn bám được, đơn có vẻ trùng. */
(function () {
  'use strict';
  const SD = window.SD;

  /* r: kết quả SD.orders.reimport.reconcile; take: Set chỗ lấy theo file; state: trạng thái bảng. Trả danh sách nút DOM */
  SD.orders.reimportNotes = (r, take, state) => {
    const notes = [
      ...r.gone.map((x) => `Đơn ${x.id} không còn trong file, sẽ biến khỏi web dù đang ${[x.tags.length ? 'gắn tag ' + x.tags.join(', ') : '', x.edited ? 'có phần sửa trên web' : ''].filter(Boolean).join(' và ')}. Phần này vẫn được lưu, đơn có lại trong file thì hiện lại.`),
      ...r.lost.map((x) => `Đơn ${x.who}: dòng ${x.sku} đã sửa trên web không còn trong file, phần sửa của dòng này sẽ bỏ.`),
      ...r.dups.map((x) => `Đơn gõ tay ${x.manual} giống đơn ${x.file} trong file (cùng khách, ngày, số tiền). Kiểm rồi xóa đơn gõ tay nếu trùng.`),
    ];
    return [
      notes.length ? SD.vc.issues(notes.slice(0, 10).map((text) => ({ level: 'warn', text })).concat(notes.length > 10 ? [{ level: 'warn', text: `…và ${notes.length - 10} chỗ nữa.` }] : [])) : null,
      SD.conflictCard({ list: r.conflicts, take, state, label: 'Đơn' }),
    ].filter(Boolean);
  };

  /* vừa sửa trên web ô của phần mềm bán hàng thì nhắc: lần nhập sau file đổi là file thắng */
  SD.orders.warnMaster = (store, key, before, after) => {
    if (!key || !store.orders[key] || store.orders[key].src === SD.daily.MANUAL) return;
    const names = SD.orders.reimport.masterEdits(before, after);
    if (names.length) SD.u.toast(`${names.join(', ')}: nhớ sửa cả ở phần mềm bán hàng, lần nhập file sau số trong file sẽ thắng.`, 8000);
  };
})();
