# Bàn giao phiên (cập nhật 15/12/2026, cuối ngày)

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

## Chuỗi 2 · moments (CukCuk), phiên 15/12/2026
- View `view-moments.js` (route moments): xem theo Tháng/Ngày, doanh thu chính = **gồm VAT** (TotalAmount, khớp CukCuk) + số chưa VAT; nút Tải lại; nút **Cập nhật ngay** (gọi action `sync`, kéo hôm qua + hôm nay).
- Apps Script `apps-script/CukCuk.gs`: `syncCukcuk` (trigger hằng ngày 0–1h), `backfillCukcuk` (trigger 5 phút, kéo 2024-01-01 đến 2026-11-30 bằng `momDayLite_`: chỉ tổng theo ngày, không có bảng món), `syncCukcukToday` (chạy tay) / `syncNow_` (nút web, giới hạn 1 lần/phút), `checkCukcukData`. Dữ liệu: `moments-sales.json` trên Drive.
- Ô tick "Xem chung" ở 2 trang tồn kho: đã xong. Kỳ mặc định Tổng quan = tháng này. Cột Tồn xanh lá, icon SVG (`U.ico`), nhãn cột bán tháng mới nhất (vd 12/26).

## Việc dở (quan trọng)
- **Hết hạn mức UrlFetch/ngày** của Apps Script (backfill bản cũ gọi từng hóa đơn). Hôm nay vẫn lệch CukCuk; trigger backfill đang lỗi mỗi 5 phút. Hạn mức hồi khoảng chiều 16/12 (giờ VN, chưa xác nhận).
- **Chưa bấm Deploy** phiên bản mới của Web app (vẫn Version 4): nút Cập nhật ngay chưa chạy được cho tới khi Deploy (Deploy > Manage deployments > sửa > New version).
- Chưa thử nút Cập nhật ngay; chưa kiểm số hôm nay khớp CukCuk sau khi hạn mức hồi.
- Khi backfill xong (chạy `checkCukcukData` xem mốc `bfCursor`), xóa trigger `backfillCukcuk`. Ngày lịch sử kéo bản nhẹ không có bảng món bán chạy.
- Trigger 30 phút cho syncCukcukToday: người dùng chọn KHÔNG đặt, chỉ kéo khi bấm nút.
- SUNDAY (Tổng quan chính) chưa xem theo ngày: nguồn là Excel theo tháng, cần API/phần mềm bán hàng.

## Việc người dùng tự làm
- Xóa `VIEW_KEY` trong Script Properties khi đăng nhập mã 6 số ổn; xóa `C:\Users\Dell\sunday-authenticator.txt` và `sunday-ma-bi-mat.txt` sau khi cất khóa vào trình quản lý mật khẩu.

## Điểm tiếp nối
- Deploy bản Apps Script mới, đợi hạn mức hồi, bấm Cập nhật ngay, so số hôm nay với CukCuk.
- Hỏi người dùng phần mềm bán hàng SUNDAY có API không (để xem theo ngày).