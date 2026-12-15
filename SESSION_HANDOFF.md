# Bàn giao phiên (cập nhật 15/12/2026)

Web app báo cáo SUNDAY: sales + tồn kho từ MShopkeeper. Repo `malcognel/baocaonam`, Pages `https://malcognel.github.io/baocaonam/`. Dữ liệu nằm trên Google Drive (Apps Script), repo chỉ có code. Không commit `data/`.

## Quy trình đẩy bản mới
1. Sửa code, `node --check` từng file JS.
2. `node tools/bump.mjs` (đổi `?v=` trên JS/CSS, `version.json`, meta `app-version`). Trang tự tải lại khi thấy bản mới.
3. Commit (email noreply `361053787+malcognel@users.noreply.github.com`), đẩy `main`, chờ Pages phục vụ `version.json` mới.

## Đã làm trong phiên
- Tồn kho & nhập hàng: tab kênh, Top 10 nhập gấp, nhóm xếp theo doanh thu năm, trạng thái mã cha theo tỷ trọng lượng bán thiếu, bán 1T/3T/6T + xu hướng, bộ lọc (từ khóa, ABC, đủ bán, giá trị đề xuất).
- Báo cáo tồn kho (`view-stockrep.js`): KPI, biểu đồ bấm để lọc, bộ lọc kênh/nhóm/tình trạng/ABC/đủ bán/giá trị/từ khóa, danh sách mã cha.
- Đăng nhập Google Authenticator (TOTP) qua Apps Script (`apps-script/Code.gs`, Phiên bản 3 đã triển khai). Mã 6 số, token vĩnh viễn mỗi trình duyệt.
- Tìm nhanh (`search.js`): nút 🔍, phím `/` hoặc Ctrl+K; từ khóa chung không dấu; "Xem chung" nhiều sản phẩm, có tick chọn.
- Responsive điện thoại: menu trượt, thanh trên, bộ lọc thu gọn, modal không tràn.
- Dòng "Tổng cộng" tự động cho mọi bảng (`util.js` `autoFoot`).
- Tự cập nhật bản mới (`checkVersion` trong `app.js`).

## Việc người dùng tự làm
- Đặt `TOTP_SECRET` trong Script Properties (đã làm, máy chủ nhận), thêm khóa vào Authenticator.
- Xóa `VIEW_KEY` trong Script Properties khi đăng nhập mã 6 số đã chạy ổn.
- Xóa `C:\Users\Dell\sunday-authenticator.txt` và `sunday-ma-bi-mat.txt` sau khi cất khóa vào trình quản lý mật khẩu.

## Chưa kiểm tra
- Đăng nhập bằng mã Authenticator thật trên điện thoại; giao diện mới trên điện thoại thật (chỉ thử giả lập 320–1280px); chế độ tối cho phần mới.
- Nút "Xem chung" ở Báo cáo tồn kho và Tồn kho & nhập hàng gộp tất cả mã khớp, chưa có ô tick.

## Điểm tiếp nối
- Nhờ người dùng thử trên điện thoại thật, sửa chỗ còn khó dùng.
- Cân nhắc ô tick cho "Xem chung" ở hai trang tồn kho.
