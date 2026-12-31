/* Danh sách trang của web và biểu tượng trong menu. */
(function () {
  'use strict';
  const SD = window.SD;
  const h = SD.u.h;

  const ICON = {
    globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.6 2.5 3.8 5.5 3.8 9S14.6 18.5 12 21c-2.6-2.5-3.8-5.5-3.8-9S9.4 5.5 12 3z',
    coffee: 'M5 9h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M12 3v3',
    shopbag: 'M4 8h16l-1 12.2a1 1 0 0 1-1 .8H6a1 1 0 0 1-1-.8L4 8zM8.5 8V6.5a3.5 3.5 0 0 1 7 0V8M14 12.2c-.4-.8-1.2-1.2-2.1-1.2-1.2 0-2.1.7-2.1 1.7 0 2.3 4.4 1.3 4.4 3.6 0 1-.9 1.8-2.2 1.8-1 0-1.9-.5-2.3-1.3',
    bed: 'M3 19V6M3 15h18M21 19v-6a3 3 0 0 0-3-3h-8v5M6.5 12.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
    trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
    bars: 'M6 20v-5M12 20V5M18 20v-9',
    group: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    box: 'M21 8l-9-5-9 5v8l9 5 9-5V8zM3.3 7.7L12 12.5l8.7-4.8M12 22V12.5',
    channel: 'M4 6h16M4 12h10M4 18h6',
    move: 'M7 17l5-5-5-5M13 17l5-5-5-5',
    stock: 'M3 7l9-4 9 4v10l-9 4-9-4V7zM12 11v10M3 7l9 4 9-4',
    data: 'M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3',
    target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 12h.01',
    gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0',
    receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6',
    people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.8c2.2.7 3.5 2.5 3.5 5.2',
  };
  SD.icon = (k) => h('span', { html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[k]}"/></svg>` });

  /* link cũ của hai trang Theo ngày: mở dashboard tương ứng ở tab Theo ngày */
  SD.DAY_ALIAS = { 'total-days': 'total', 's-days': 'overview' };

  SD.ROUTES = [
    { id: 'total', vat: true, dayView: 'total-days', daySub: 'Ngày đông hay vắng, bán gì, bán giờ nào, thời vụ', label: 'TỔNG QUAN CHUNG', ic: 'globe', filters: false, sub: 'SUNDAY (Offline Hội An, Ký gửi, Online) + moments theo tháng, quý, năm' },
    { id: 'total-target', vat: true, parent: 'total', label: 'Mục tiêu', title: 'Tổng quan chung · Mục tiêu', ic: 'target', filters: false, sub: 'Mục tiêu doanh thu theo tháng, theo năm: đề xuất, đánh giá tiến độ' },
    { id: 'total-trends', vat: true, parent: 'total', label: 'Xu hướng & mùa vụ', title: 'Tổng quan chung · Xu hướng & mùa vụ', ic: 'trend', filters: false, sub: 'SUNDAY + moments so theo tháng, theo năm, lũy kế' },
    { line: true },
    { id: 'moments', vat: true, dayView: 'm-days', daySub: 'moments theo ngày: đông hay vắng, bán gì, bán giờ nào', label: 'moments', ic: 'coffee', filters: false, sub: 'Chuỗi moments (dữ liệu CukCuk): doanh thu theo ngày, mặt hàng bán chạy' },
    { id: 'm-trends', vat: true, parent: 'moments', label: 'Xu hướng & mùa vụ', title: 'moments · Xu hướng & mùa vụ', ic: 'trend', filters: false, sub: 'So sánh theo tháng, theo năm, lũy kế' },
    { id: 'm-groups', vat: true, parent: 'moments', label: 'Nhóm hàng', title: 'moments · Nhóm hàng', ic: 'group', filters: false, sub: 'Cơ cấu và thay đổi theo nhóm món' },
    { id: 'm-items', vat: true, parent: 'moments', label: 'Mã hàng', title: 'moments · Mã hàng', ic: 'box', filters: false, sub: 'Chi tiết từng món, phân hạng ABC' },
    { id: 'm-movers', vat: true, parent: 'moments', label: 'Biến động', title: 'moments · Biến động', ic: 'move', filters: false, sub: 'Món tăng, giảm, mới bán, ngừng bán' },
    { line: true },
    { id: 'overview', vat: true, dayView: 's-days', daySub: 'Bán gì trong ngày, ngày đông ngày vắng', label: 'SUNDAY in HOI AN', ic: 'shopbag', filters: true, sub: 'Bức tranh doanh thu cho điều hành' },
    { id: 'trends', vat: true, parent: 'overview', label: 'Xu hướng & mùa vụ', ic: 'trend', filters: 'noRange', sub: 'So sánh theo tháng, theo năm, lũy kế' },
    { id: 'groups', vat: true, parent: 'overview', label: 'Nhóm hàng', ic: 'group', filters: true, sub: 'Cơ cấu và tăng trưởng theo nhóm hàng' },
    { id: 'products', vat: true, parent: 'overview', label: 'Mã cha & mã hàng', ic: 'box', filters: true, sub: 'Chi tiết từng mã cha, biến thể, phân hạng ABC' },
    { id: 'channels', vat: true, parent: 'overview', label: 'Kênh bán', ic: 'channel', filters: true, sub: 'Offline Hội An · Ký gửi · Online' },
    { id: 'movers', vat: true, parent: 'overview', label: 'Biến động', ic: 'move', filters: true, sub: 'Mã tăng, giảm mạnh, hàng mới, hàng ngừng bán' },
    { id: 'stockrep', parent: 'overview', label: 'Báo cáo tồn kho', ic: 'stock', filters: false, sub: 'Dashboard tồn kho tổng quan' },
    { id: 'inventory', parent: 'overview', label: 'Tồn kho & nhập hàng', ic: 'stock', filters: false, sub: 'Cảnh báo nhập hàng theo mã cha' },
    { id: 'data', parent: 'overview', label: 'Dữ liệu & Import', ic: 'data', filters: false, sub: 'Cập nhật file mới, đồng bộ Drive' },
    { line: true },
    { id: 'daily', vat: true, dayView: 'daily-day', daySub: 'Đơn trong ngày: đông hay vắng, bán gì, bán giờ nào', label: 'Doanh số Online', ic: 'bed', filters: false, sub: 'Đơn hàng Shopee, Facebook, Zalo, website nhập mỗi ngày' },
    { id: 'd-import', parent: 'daily', label: 'Nhập đơn hàng', title: 'Doanh số Online · Nhập đơn hàng', ic: 'data', filters: false, sub: 'File Excel cả tháng từ KiotViet và mshopkeeper' },
    { id: 'd-orders', parent: 'daily', label: 'Đơn hàng', title: 'Doanh số Online · Đơn hàng', ic: 'receipt', filters: false, sub: 'Mỗi dòng một đơn, bấm vào để xem phiếu hóa đơn' },
    { id: 'd-promo', vat: true, parent: 'daily', label: 'Khuyến mãi', title: 'Doanh số Online · Khuyến mãi', ic: 'gift', filters: false, sub: 'Kỳ sale và chương trình khuyến mãi từng tháng, số đơn và doanh thu' },
    { id: 'd-customers', parent: 'daily', label: 'Khách hàng', title: 'Doanh số Online · Khách hàng', ic: 'people', filters: false, sub: 'Khách gom theo số điện thoại, chỉ số tính từ đơn hàng' },
    { id: 'd-marketing', dayView: 'd-marketing-day', daySub: 'Quảng cáo từng ngày: ngày nào rẻ, ngày nào đắt, bài nào cần cắt', parent: 'daily', label: 'Marketing', title: 'Doanh số Online · Marketing', ic: 'bars', filters: false, sub: 'Chi tiêu quảng cáo Meta so với doanh thu đơn hàng' },
    { id: 'd-hub', hidden: true, parent: 'daily', label: 'Executive Ads Hub', title: 'Doanh số Online · Executive Ads Hub', ic: 'group', filters: false, sub: 'Doanh thu thuần, chi quảng cáo, MER, CIR và mục tiêu tháng' },
    { id: 'd-trends', vat: true, parent: 'daily', label: 'Xu hướng & mùa vụ', title: 'Doanh số Online · Xu hướng & mùa vụ', ic: 'trend', filters: false, sub: 'So sánh theo tháng, theo năm, lũy kế' },
    { id: 'd-products', vat: true, parent: 'daily', label: 'Sản phẩm', title: 'Doanh số Online · Sản phẩm', ic: 'box', filters: false, sub: 'Danh sách hàng hóa dùng chung mọi cửa hàng, kèm số bán trong kỳ' },
    { sep: 'Hệ thống' },
    { id: 'accounts', label: 'Tài khoản', ic: 'user', filters: false, sub: 'Tạo, khóa tài khoản nhân viên và đặt lại mật khẩu' },
  ];
})();
