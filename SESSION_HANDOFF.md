# Bàn giao phiên (cập nhật 25/12/2026)

Đọc mục này trước. Phần "Lịch sử" bên dưới (15–16/12) giữ nguyên để tra cứu, nhiều việc trong đó có thể đã cũ.

## Trạng thái
- Bản đang chạy: `20261225050215`, commit `00388e6`, đã đẩy `main`. 70 file JS qua `node --check`, 91/91 test đạt.
- Apps Script: Version 9 (thêm tệp khách hàng và quyền). File CukCuk trên dự án Apps Script tên `Untitled.gs`, khác bản trong repo: không ghi đè.

## Đã làm gần nhất
- Sửa tính tiền đơn: cộng "Thu khác", trừ phiếu chuyển hoàn, đơn "thất bại" tính như hủy.
- Trang Khách hàng (CRM phase 1): `assets/js/customers/`, `customers.json`, quyền theo vai.
- Doanh số Online: thêm phân tích (`orders/analysis.js`, `analysis-cards.js`); bảng cuộn, quá 50 dòng mới phân trang.
- Bỏ badge số ở menu trái.
- Nhận cột địa chỉ của file mshopkeeper theo tên tiêu đề (`orders/model.js`).

## Đang tạm dừng: địa chỉ khách
- Web chưa có địa chỉ đơn mshopkeeper vì file xuất đơn không có cột địa chỉ (đã kiểm: thống kê theo đơn hàng, bảng kê hóa đơn và đơn hàng, chi tiết doanh thu theo hóa đơn và mặt hàng).
- Đơn KiotViet (Shopee) bị che địa chỉ ngay trong file xuất, chỉ đọc được khu vực.
- Địa chỉ giao có ở màn Đơn hàng của mshopkeeper, cửa hàng "SUNDAY Online" (không phải "SUNDAY IN HOI AN"); màn này không có nút xuất kèm địa chỉ.
- Danh bạ Khách hàng xuất được và có địa chỉ. File đã xuất: `..\Báo cáo khách hàng\Danh sanh khach hang_xuat khau.xlsx` (dữ liệu cá nhân, không đưa vào repo). Tiêu đề cột ở dòng 4: `Điện thoại (*)`, `Số nhà, đường phố`, `Phường/Xã`, `Quận/Huyện`, `Tỉnh thành`.
- Chờ người dùng chọn: lấy theo từng đơn (tạo file Số HĐ + địa chỉ, ghép theo số hóa đơn) hay theo danh bạ (ghép theo số điện thoại). Cả hai: chỉ điền địa chỉ, không ghi đè thứ đã gõ, có xác nhận và Hoàn tác. Chưa viết code.
- Không nhập file địa chỉ bằng nút nhập đơn hàng: nhập đơn thay cả tháng.

## Việc còn mở khác
- Phí giao hàng thu khách chưa được tính: cần bản xuất mshopkeeper có cột phí đó và tiền cọc.
- Một đơn lệch ngày giữa web và hóa đơn thật, chưa rõ nguyên nhân.
- Cần nhập lại file KiotViet để có "Thu khác".
- Còn dùng `confirm()` và ô chọn màu tag mặc định của trình duyệt.
- 14 file cũ quá 200 dòng (`calc.js`, `view-moments*.js`, `parse.js`, `app.css`...), chưa tách.
- CRM phase 2, 3 (`SPEC.md`, không commit): chưa được yêu cầu.
- Giới hạn số lần gửi mã đăng nhập mỗi ngày: người dùng để sau.

## Lịch sử (15–16/12/2026)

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

## Chuỗi 2 · moments (CukCuk), cập nhật 16/12/2026
- Web `view-moments.js`: dashboard Tháng (KPI + dự báo, lũy kế, thứ trong tuần, xu hướng 12 tháng, giờ, chi nhánh, top món, món tăng/giảm, bảng) và Ngày (so hôm trước / cùng thứ / TB 4 tuần). Bấm cột doanh thu hoặc dòng bảng ngày để mở popup/chuyển ngày. Bảng và tooltip hiện đủ số tiền; ô KPI viết tắt. Ngày hiển thị dd/mm/yy toàn trang (`U.dateVN`, `U.dtVN`).
- Doanh thu chính = gồm VAT (TotalAmount); kèm chưa VAT. Tên chi nhánh chưa có (gọi "Chi nhánh 1, 2…" theo thứ tự mã).
- Đăng nhập Authenticator 6 số giờ có quyền GHI (không cần API_KEY); VIEW_KEY vẫn là quyền xem.
- Apps Script `apps-script/CukCuk.gs` + `Code.gs` (Web App đã Deploy tới bản có action `sync` và quyền ghi cho thẻ T.):
  - `syncCukcuk`: trigger hằng đêm 0–1h, lùi 3 ngày.
  - `syncToday_`/`syncNow_`: nút "Cập nhật ngay" kéo CHỈ hôm nay (action `sync`, 1 lần/phút).
  - `backfillCukcuk`: trigger 5 phút, kéo LÙI từ 30/11/2026 về 01/01/2024 bằng `momDayLite_` (chỉ tổng theo ngày, không có món), bỏ qua ngày đã có, mốc `bfBack`, giới hạn 4.000 lượt/ngày (`MOM_BF_CAP`).
  - Giờ: mỗi ngày có thể có `h:{'HH':[số HĐ, tổng]}` nếu RefDate của CukCuk có giờ (CHƯA xác nhận).

## Việc dở (quan trọng)
- Hết hạn mức UrlFetch/ngày (backfill bản cũ); trigger backfill đang lỗi mỗi 5 phút. Hạn mức hồi khoảng 15:00 giờ VN (chưa xác nhận). Chưa thử nút Cập nhật ngay với CukCuk thật; chưa kiểm số hôm nay khớp CukCuk.
- Dữ liệu hiện có: 01/01/2024 đến ~30/06/2024 (đã kéo bản cũ) + 12/2026. Phần còn lại do backfill lùi kéo khi hạn mức hồi. Xong thì xóa trigger `backfillCukcuk` (chạy `checkCukcukData` xem log).
- Kiểm biểu đồ "Doanh thu theo giờ" có hiện không (cần RefDate có giờ); ngày cũ chưa có giờ.
- Bản web mới nhất (biểu đồ giờ) CHƯA đẩy lên GitHub; Apps Script đã lưu bản giới hạn backfill + giờ (chưa chạy thử).
- Món chi tiết của ngày kéo bản nhẹ: không có. Nếu cần, làm bản chậm riêng cho 09–11/2026 (~9.000 lượt/tháng) hoặc nhập file xuất từ CukCuk.
- SUNDAY (Tổng quan chính) chưa xem theo ngày: nguồn là Excel theo tháng, cần API phần mềm bán hàng.
- Trigger 30 phút cho syncCukcukToday: người dùng chọn KHÔNG đặt.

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
- Đẩy bản web (biểu đồ giờ) nếu người dùng cho phép ("Đẩy lên").
- Sau 15:00: bấm Cập nhật ngay, so số hôm nay với CukCuk, xem backfill lùi chạy và biểu đồ giờ.
- Xin tên chi nhánh thật; hỏi phần mềm bán hàng SUNDAY có API không.
