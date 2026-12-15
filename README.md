# SUNDAY · Báo cáo điều hành

Web app tĩnh (không cần máy chủ) để CEO/COO xem doanh thu theo mặt hàng và cảnh báo nhập hàng từ tồn kho.
Chạy hoàn toàn trên trình duyệt: mở `index.html` hoặc đưa lên GitHub Pages.

## Cấu trúc

| Thư mục / file | Việc |
|---|---|
| `index.html` | Trang duy nhất |
| `assets/js/parse.js` | Đọc file xuất từ phần mềm bán hàng (dùng chung cho web và Node) |
| `assets/js/data.js` | Ghép file mới vào dữ liệu cũ, lưu IndexedDB, cài đặt |
| `assets/js/calc.js` | Tổng hợp, so sánh kỳ, ABC, cảnh báo nhập hàng |
| `assets/js/view-*.js` | Các trang: Tổng quan, Xu hướng, Nhóm hàng, Mã cha & mã hàng, Kênh bán, Biến động, Tồn kho, Dữ liệu |
| `data/sales.js`, `data/inventory.js` | Dữ liệu đóng gói (sinh bằng `tools/build-data.mjs`) |
| `tools/build-data.mjs` | Dựng lại dữ liệu đóng gói từ các file xlsx trong thư mục Drive |
| `apps-script/Code.gs` | Kho dữ liệu trên Google Drive (tùy chọn) |
| `vendor/` | SheetJS (đọc xlsx) và Chart.js |

## Cập nhật hằng ngày

1. Xuất file **Doanh thu theo mặt hàng** của tháng hiện tại (từ ngày 01 đến hôm qua) và **Tổng hợp nhập xuất tồn kho**.
2. Mở trang **Dữ liệu & Import**, kéo file vào.
3. Web hiện bảng so sánh Đang có / File mới / Thay đổi. Bấm **Ghi vào hệ thống**.

Quy tắc cập nhật:

- File doanh thu luôn tính từ ngày 01, nên file mới **thay cả tháng đó**. Các tháng khác giữ nguyên.
- Ví dụ: tháng 12 đang đến 14/12, hôm sau nạp file 01/12 → 15/12: tháng 12 chuyển thành đến 15/12, doanh thu cập nhật, tháng 01/2023 → 11/2026 không đổi.
- Ngày dữ liệu đọc từ tên file (`… (den 15-12).xlsx`) nếu có; không có thì lấy "hôm qua". Sửa được ở ô ngày trên màn hình xem trước.
- Web chặn file **cũ hơn** dữ liệu đang có và cảnh báo khi doanh thu mới thấp hơn cũ hoặc file không bắt đầu từ ngày 01.
- Tồn kho: mỗi file mới thay ảnh chụp tồn cũ. Tổng tồn theo ngày được giữ lại để vẽ biểu đồ.
- File doanh thu trải nhiều tháng bị từ chối (không tách được). CSV gộp có cột "Tháng" vẫn nhập được.

Dữ liệu import nằm trong trình duyệt (IndexedDB). Để máy khác cũng thấy: dùng **Đồng bộ Google Drive** hoặc **Xuất data cho web** rồi thay `data/*.js`.

## Dựng lại dữ liệu đóng gói từ Drive

```powershell
node tools/build-data.mjs
```

Đọc mọi file `*.xlsx` trong `..\Báo cáo doanh thu theo mặt hàng` và `..\Báo cáo tồn kho`, ghi `data/sales.js` và `data/inventory.js`.

## Cách tính cảnh báo nhập hàng

- Mã cha = phần mã SKU trước dấu `-` đầu tiên (`QDU_SI_001-BCR-2.4MX2.6M` → `QDU_SI_001`). Biến thể = mã đầy đủ.
- Bán/ngày = số lượng bán trong N tháng gần nhất (mặc định 3, gồm tháng đang dở với đúng số ngày đã có) ÷ số ngày có dữ liệu.
- Ngày tồn = tồn cuối kỳ ÷ bán/ngày. Chỉ tính từng biến thể rồi cộng lên mã cha.
- Hết hàng: tồn ≤ 0 mà còn bán. Nhập gấp: ngày tồn < thời gian chờ hàng (mặc định 30). Sắp cần nhập: < chờ hàng + muốn đủ bán thêm (30 + 45). Tồn dư: > 180 ngày.
- Đề xuất nhập = bán/ngày × (chờ hàng + muốn đủ bán thêm) − tồn. Giá trị ước tính theo giá vốn bình quân đang tồn của mã cha (mã đã hết sạch dùng giá của mã cha nếu có, nếu không thì bằng 0).
- Chỉ cảnh báo khi mã cha bán ≥ 3 cái và biến thể bán ≥ 2 cái trong cửa sổ tính, để tránh nhiễu.
- "Đang chuyển đi / Sắp nhận về" là điều chuyển nội bộ, không cộng vào tồn.
- Không có dữ liệu mùa vụ trong công thức: vào mùa cao điểm hãy tăng "Muốn đủ bán thêm".

## Giới hạn dữ liệu cần biết

- Doanh thu chỉ có theo tháng, không có theo ngày. Tháng chưa đủ được so sánh bằng "doanh thu bình quân/ngày".
- File tồn không tách theo kho; chỉ có tổng các cửa hàng.
- Một số mã bán được nhưng không có trong file tồn (hàng may theo đơn, dịch vụ, mã đã xóa). Web liệt kê riêng, không cảnh báo.
- Nhóm "Nhóm khác" gồm phí giao hàng, phụ thu và mã "Hàng bán trên Shopee" gộp (không có chi tiết SKU). Tính vào tổng doanh thu, ẩn mặc định ở bảng mã hàng.

## Bảo mật

### Xem trực tiếp trên mọi thiết bị

- Dữ liệu nằm trên Drive (thư mục `SUNDAY-BaoCao-Data`), web lấy qua Apps Script (`apps-script/Code.gs`).
- Hai mã trong Script Properties: `API_KEY` = mã ghi (chỉ chủ dùng), `VIEW_KEY` = mã xem (chỉ đọc).
- Người xem mở link `https://malcognel.github.io/baocaonam/#k=MÃ_XEM`: web lưu mã, tự tải dữ liệu, ẩn trang Import. Mã bị bỏ khỏi thanh địa chỉ ngay sau khi lưu.
- Web tự kiểm tra bản mới mỗi 5 phút và mỗi khi quay lại tab. Chủ ghi dữ liệu mới thì mọi thiết bị thấy trong vài phút.
- Muốn thu hồi quyền xem: đổi `VIEW_KEY` trong Apps Script, các link cũ hết hiệu lực.
- Địa chỉ Web App nằm trong `data.js` (`DEFAULT_SETTINGS.cloudUrl`); không có mã thì không đọc được gì.

Repo công khai thì mọi người đều xem được `data/*.js`. Với dữ liệu kinh doanh, nên để dữ liệu ngoài repo (xem `.gitignore`) và dùng Đồng bộ Google Drive, hoặc để repo ở chế độ riêng tư.
