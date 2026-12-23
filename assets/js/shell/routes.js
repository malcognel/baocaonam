/* Danh sách trang của web và biểu tượng trong menu. */
(function () {
  'use strict';
  const SD = window.SD;
  const h = SD.u.h;

  const ICON = {
    overview: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
    trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
    group: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    box: 'M21 8l-9-5-9 5v8l9 5 9-5V8zM3.3 7.7L12 12.5l8.7-4.8M12 22V12.5',
    channel: 'M4 6h16M4 12h10M4 18h6',
    move: 'M7 17l5-5-5-5M13 17l5-5-5-5',
    stock: 'M3 7l9-4 9 4v10l-9 4-9-4V7zM12 11v10M3 7l9 4 9-4',
    data: 'M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  };
  SD.icon = (k) => h('span', { html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[k]}"/></svg>` });

  SD.ROUTES = [
    { id: 'total', label: 'TỔNG QUAN CHUNG', ic: 'overview', filters: false, sub: 'SUNDAY (Offline Hội An, Ký gửi, Online) + moments theo tháng, quý, năm' },
    { line: true },
    { id: 'moments', label: 'moments', ic: 'overview', filters: false, sub: 'Chuỗi moments (dữ liệu CukCuk): doanh thu theo ngày, mặt hàng bán chạy' },
    { id: 'm-trends', parent: 'moments', label: 'Xu hướng & mùa vụ', title: 'moments · Xu hướng & mùa vụ', ic: 'trend', filters: false, sub: 'So sánh theo tháng, theo năm, lũy kế' },
    { id: 'm-groups', parent: 'moments', label: 'Nhóm hàng', title: 'moments · Nhóm hàng', ic: 'group', filters: false, sub: 'Cơ cấu và thay đổi theo nhóm món' },
    { id: 'm-items', parent: 'moments', label: 'Mã hàng', title: 'moments · Mã hàng', ic: 'box', filters: false, sub: 'Chi tiết từng món, phân hạng ABC' },
    { id: 'm-movers', parent: 'moments', label: 'Biến động', title: 'moments · Biến động', ic: 'move', filters: false, sub: 'Món tăng, giảm, mới bán, ngừng bán' },
    { line: true },
    { id: 'overview', label: 'SUNDAY in HOI AN', ic: 'overview', filters: true, sub: 'Bức tranh doanh thu cho điều hành' },
    { id: 'trends', parent: 'overview', label: 'Xu hướng & mùa vụ', ic: 'trend', filters: 'noRange', sub: 'So sánh theo tháng, theo năm, lũy kế' },
    { id: 'groups', parent: 'overview', label: 'Nhóm hàng', ic: 'group', filters: true, sub: 'Cơ cấu và tăng trưởng theo nhóm hàng' },
    { id: 'products', parent: 'overview', label: 'Mã cha & mã hàng', ic: 'box', filters: true, sub: 'Chi tiết từng mã cha, biến thể, phân hạng ABC' },
    { id: 'channels', parent: 'overview', label: 'Kênh bán', ic: 'channel', filters: true, sub: 'Offline Hội An · Ký gửi · Online' },
    { id: 'movers', parent: 'overview', label: 'Biến động', ic: 'move', filters: true, sub: 'Mã tăng, giảm mạnh, hàng mới, hàng ngừng bán' },
    { id: 'stockrep', parent: 'overview', label: 'Báo cáo tồn kho', ic: 'stock', filters: false, sub: 'Dashboard tồn kho tổng quan' },
    { id: 'inventory', parent: 'overview', label: 'Tồn kho & nhập hàng', ic: 'stock', filters: false, sub: 'Cảnh báo nhập hàng theo mã cha', badge: true },
    { line: true },
    { id: 'daily', label: 'Doanh số Online', ic: 'channel', filters: false, sub: 'Đơn hàng Shopee, Facebook, Zalo, website nhập mỗi ngày' },
    { id: 'd-products', parent: 'daily', label: 'Sản phẩm', title: 'Doanh số Online · Sản phẩm', ic: 'box', filters: false, sub: 'Danh sách hàng hóa dùng chung mọi cửa hàng, kèm số bán trong kỳ' },
    { id: 'd-orders', parent: 'daily', label: 'Đơn hàng', title: 'Doanh số Online · Đơn hàng', ic: 'data', filters: false, sub: 'Mỗi dòng một đơn, bấm vào để xem phiếu hóa đơn' },
    { id: 'd-import', parent: 'daily', label: 'Nhập đơn hàng', title: 'Doanh số Online · Nhập đơn hàng', ic: 'data', filters: false, sub: 'File Excel cả tháng từ KiotViet và mshopkeeper' },
    { sep: 'Hệ thống' },
    { id: 'data', label: 'Dữ liệu & Import', ic: 'data', filters: false, sub: 'Cập nhật file mới, đồng bộ Drive' },
    { id: 'accounts', label: 'Tài khoản', ic: 'user', filters: false, sub: 'Tạo, khóa tài khoản nhân viên và đặt lại mật khẩu' },
  ];
})();
