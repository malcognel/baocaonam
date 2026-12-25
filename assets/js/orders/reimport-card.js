/* Màn xem trước nhập đơn: chỗ lệch giữa bản web và file, phần sửa không còn bám được, đơn có vẻ trùng. */
(function () {
  'use strict';
  const SD = window.SD;

  /* r: kết quả SD.orders.reimport.reconcile; take: Set chỗ lấy theo file; state: trạng thái bảng. Trả danh sách nút DOM */
  SD.orders.reimportNotes = (r, take, state) => {
    const notes = [
      ...r.lost.map((x) => `Đơn ${x.who}: dòng ${x.sku} đã sửa trên web không còn trong file, phần sửa của dòng này sẽ bỏ.`),
      ...r.dups.map((x) => `Đơn gõ tay ${x.manual} giống đơn ${x.file} trong file (cùng khách, ngày, số tiền). Kiểm rồi xóa đơn gõ tay nếu trùng.`),
    ];
    return [
      notes.length ? SD.vc.issues(notes.slice(0, 10).map((text) => ({ level: 'warn', text })).concat(notes.length > 10 ? [{ level: 'warn', text: `…và ${notes.length - 10} chỗ nữa.` }] : [])) : null,
      SD.conflictCard({ list: r.conflicts, take, state, label: 'Đơn' }),
    ].filter(Boolean);
  };
})();
