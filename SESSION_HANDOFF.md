# Bàn giao phiên (cập nhật 31/12/2026)

Đọc mục này trước. Phần "Lịch sử" bên dưới (15–16/12) giữ nguyên để tra cứu, nhiều việc trong đó có thể đã cũ. File này nằm trong repo công khai: không ghi số liệu kinh doanh hay dữ liệu khách.

## Điểm tiếp nối (31/12, đọc mục này trước)
- Web: `main` đã đẩy bản mới nhất (xem `version.json`); 316/316 test đạt. Apps Script Deploy Version 26 (lỗi thì chọn lại 25).
- 31/12, **đã đẩy**: "Khoảng ngày" cho SUNDAY và moments theo kỳ (`sunday/range.js`, `moments/range.js`, xem `COMPONENTS.md`). Trang con SUNDAY chưa có mục này. Chưa thử trên điện thoại thật.
- 31/12, **đã đẩy**: công tắc Chưa VAT / Gồm VAT cho Doanh số Online (Tổng quan, Theo ngày, Sản phẩm, Khuyến mãi, Xu hướng). Người dùng chốt: giá đơn mshopkeeper (và đơn gõ tay) gồm VAT, KiotViet chưa VAT. Đã thử trên máy. Mặc định chưa VAT nên số Online thấp hơn trước.
- Việc còn lại: Marketing Online chưa có công tắc (cần người dùng cho biết tiền quảng cáo và trần chi/doanh thu tính theo VAT hay chưa); Khách hàng giữ tiền khách thật trả.
- API MISA eShop (phần mềm bán hàng SUNDAY): đã được cho dùng, form tạo kết nối bắt khai IP máy chủ. Apps Script không có IP cố định; chờ người dùng hỏi MISA bỏ giới hạn IP hoặc cho khai dải CIDR. Khóa API để trong Script Properties, không vào repo.
- 31/12: hóa đơn SUNDAY của 48 tháng (01/2023 đến 12/2026) đã ghi lên hệ thống từ file Excel cũ, người dùng không phải nhập lại.
- Chưa commit, giữ nguyên có chủ ý: `DASHBOARD_SPEC.md` (chờ duyệt), `SPEC.md`, `tools/serve-api.mjs`.
- 31/12, **đã đẩy và đã Deploy** (304/304 test, đã thử trên máy; trên web thật đã bấm nút VAT và "Xem hóa đơn"): bấm doanh thu ở các tab Theo ngày xem được hóa đơn SUNDAY (không lưu tên, số điện thoại khách); nút Chưa VAT / Gồm VAT ở các bản đồ nhiệt số tiền. Hóa đơn cũ đã được tạo (xem dòng trên). Bảng "bán gì trong kỳ" (Theo kỳ) chưa bấm xem hóa đơn được.
- 31/12, **đã đẩy** (311/311 test, thử trên máy, máy tính và 375 px): một công tắc Chưa VAT / Gồm VAT ở đầu mọi dashboard Tổng quan chung, moments, SUNDAY, Mục tiêu (`common/vat.js`); bỏ nút VAT riêng ở các bản đồ nhiệt. Mặc định chưa VAT (trang moments trước đây lấy gồm VAT làm số chính). Trang Doanh số Online chưa làm: cần cậu cho biết giá đơn đã gồm VAT chưa. CSV trang Mục tiêu vẫn chưa VAT.
- 31/12, **đã đẩy** (308/308 test, đã thử trên máy, máy tính và 375 px): mục "Khoảng ngày" ở Tổng quan chung theo kỳ; lịch chọn ngày có ô gõ tay; mọi bản đồ nhiệt ghim cột đầu khi vuốt ngang; sửa lỗi có sẵn: chọn "So với cùng kỳ" ở Tổng quan chung thì phần dưới thẻ số biến mất.
- Người dùng yêu cầu: **mọi dashboard phải xem được cả chưa VAT và gồm VAT**. Đã chọn công tắc chung (dòng trên). Chưa rà trang Marketing và các tab Nhóm hàng, Mã hàng, Biến động của moments xem công tắc đã áp hết chưa.
- 31/12, đã đẩy (298/298 test, đã thử trên máy, chưa xem trên web thật): hai trang nhập file đưa ô thả file và nút "Ghi vào hệ thống" lên đầu, hướng dẫn và tình trạng xuống dưới; bốn tab Theo ngày đưa "bán gì" lên ngay sau KPI. Chưa sửa: thẻ "Nguồn đang dùng" ở Dữ liệu & Import vẽ trước khi đẩy Drive xong nên có thể vẫn ghi "chưa đẩy lên" (`view-data.js` `apply`).
- Đã đẩy tiếp ngày 30/12 (298/298 test): nhãn cột xoay dọc được chừa lề trên (mọi biểu đồ cột); biểu đồ theo tuần ở Marketing không còn ghi "Đỏ là vượt trần" khi tháng chưa đặt trần; số agency cũ hiện "–" ở lượt hiển thị, lượt bấm, CTR (trước là 0). Đã xem tháng cũ ở nền tối và khổ 375 px; điện thoại thật chưa thử. Chưa đối chiếu với Excel gốc những ngày agency cũ có rất ít tin nhắn (giá tin nhắn cao bất thường).
- Đã đẩy ngày 30/12 (version `20261230092126`, 296/296 test): màu biểu đồ tuần ở Marketing; số quảng cáo theo ngày của agency cũ (`history[tháng].days`, ghép trong `marketing/api.js`). `marketing-history.json` mới đã ghi lên Drive, bản cũ là `marketing-history.truoc-ngay-2026-12-30.json`. File Excel gốc: thư mục `Báo cáo năm/Excel doanh số Online 2024-2026` (ngoài repo). Đã xem trên web thật (máy tính): một tháng cũ và lịch nhiệt; chưa xem nền tối, điện thoại.
- Số cũ: tab Theo ngày chỉ mở được ngày có số theo bài (từ 17/12/2026), ngày cũ xem ở Theo kỳ; ngưỡng giá tin nhắn đặt theo agency mới; web chia chi cho tin nhắn, agency cũ chia cả bình luận.
- Chờ người dùng: muốn "cập nhật lại vài chỉ số" ở Marketing nhưng chưa nói chỉ số nào.
- Đã đẩy ngày 30/12 (version `20261230053008`, 295/295 test đạt): bình quân ngày ở Tổng quan chung chỉ tính ngày đã hết; form mục tiêu và Hub mở lại khi lưu lỗi (chưa thử bằng lỗi thật); Top 10 tồn kho ở 768 px; ghi chú nhịp mục tiêu tháng 1, 2 (công thức giữ nguyên); thư viện Excel chỉ nạp khi chọn file (`common/excel.js`).
- Cùng đợt: **làm lại trang Marketing** (người dùng duyệt "làm cả 3 bước"). Tab Theo kỳ / Theo ngày như các trang khác; chỉ tính ngày đã đủ đơn và quảng cáo; giá tin nhắn bỏ chiến dịch Shopee; Theo kỳ có kết luận, 4 số, biểu đồ; Theo ngày có bài cần xem, lịch nhiệt. Xem `COMPONENTS.md` mục Marketing. Đã soát bằng agent và thử trên máy (máy tính, 768, 375, nền tối); xem lại trên web thật sau khi đẩy.
- Ba câu hỏi còn treo (trang đang ghi "tạm tính"): trần CIR có gồm thuế, phí không; đơn Chủ nhật có nhập vào thứ Hai không; ai nhập Shopee Ads mỗi tháng. Ngưỡng giá tin nhắn (`insight.js` `PRICE`) là đề xuất, chốt với agency.
- Biểu đồ và bảng theo tháng ở các trang SUNDAY vẫn chia bình quân ngày theo cách cũ (tháng đang chạy có thể gồm doanh thu hôm nay).
- `Untitled.gs` trên dự án = `CukCuk.gs` của repo cộng 4 hàm dò API (`probeCukcuk`, `inspectCukcuk`, `probe2Cukcuk`, `inspectDetailCukcuk`): sửa thì gộp, đừng dán đè.
- CukCuk trả `Success: true`, 0 hóa đơn khi chưa có dữ liệu.
- Việc ngoài web app (thẩm định kế hoạch quảng cáo): tài liệu ở thư mục `Báo cáo năm`, ngoài repo này.

### Làm tiếp
- Chưa thử trên web thật: đăng nhập mã 6 số bằng code mới (lỗi thì chọn lại Deploy cũ); hai máy sửa cùng lúc.
- Backfill moments đã xong: trigger `backfillCukcuk` chạy không làm gì, xóa được (hỏi người dùng trước).
- Người dùng tự làm: xem hồ sơ Shopee Open Platform.
- File quá 200 dòng chưa tách, trong đó `view-total.js`, `view-moments.js` (tách thì trình kế hoạch trước).

## moments 2023 (30/12)
- `MOM_BF_START` = `2023-06-30` (ngày đầu CukCuk có hóa đơn), đã sửa trên Apps Script thật và repo; đã kéo đủ 30/06–31/12/2023, chỉ tổng theo ngày.
- CukCuk không tách VAT cho 2023–2025: số "chưa VAT" của moments ba năm này bằng số gồm VAT.
- Bản lưu trước khi kéo: `moments-sales.truoc-2023-2026-12-30.json` trên Drive.

## Bảng bán hàng ở hai trang Theo kỳ (30/12, đã đẩy)
- Tổng quan chung: "Bán gì" và "Bán hàng từng ngày" ngay dưới bản đồ nhiệt (`total/sold-period.js`). SUNDAY: bỏ Top 15, thay bằng "Chi tiết mặt hàng" và "Doanh thu từng ngày" (`sunday/period-tables.js`). Bung ra mã cha rồi mã con.
- Đã bấm thử nút + trên web thật (máy tính; khổ 375 px ở bảng từng ngày). Điện thoại thật chưa thử. Bảng mặt hàng trên điện thoại phải vuốt ngang.

## Chống ghi đè hai máy (30/12, đã đẩy)
- `Code.gs` gộp theo từng ô khi `patch` có `base`; web gửi `base` ở Sản phẩm, Khách, Mục tiêu, tag quảng cáo, đồng bộ đơn; đơn gõ tay gộp như đơn từ file.
- Còn: cùng một ô hoặc cùng một danh sách (dòng hàng, địa chỉ) thì máy sau thắng; Hoàn tác ở trang Đơn hàng chưa đổi.

## Audit và sửa lỗi (29/12)
- Web: ghi đơn đọc lại bản trên máy trước khi vá (tab cũ không xóa đơn trên Drive); ghi chú popup Online; tự vẽ lại moments không mất số khi đang bận; mục tiêu SUNDAY cũ; ngày 1 đầu tháng không so %; dự báo moments chỉ tính ngày đã hết; không ghi file Excel khi chưa kiểm được Drive.
- Apps Script: bản sửa đã đưa vào dự án thật (xem mục trên).
- Chưa làm: hai cách đề xuất mục tiêu cho cùng tháng (chờ chọn); % Online còn tính cả hôm nay chưa hết; nhịp Ký gửi; bộ lọc Tồn kho chưa áp mọi bảng.

## Điểm tiếp nối (28/12)

- Hồ sơ Shopee Open Platform hẹn duyệt 28/12/2026: kiểm kết quả.
- % Online ở Tổng quan chung và ở Doanh số Online khác nguồn: người dùng đã chốt không cần khớp, đừng nêu lại.
- Thử trên máy: `node tools/serve-api.mjs` (chỉ đọc; chưa commit, cách dùng ghi đầu file). Chưa thử trên điện thoại thật.

## Đã làm (27–28/12, đợt 13: popup, thứ tự cửa hàng)

- Mọi popup nền đặc (sáng và tối), khối trắng, chữ phụ đậm hơn (token `--pop-*` trong `app.css`).
- Cửa hàng SUNDAY xếp theo doanh thu giảm dần của kỳ hoặc ngày đang xem (`V.CH_ORDER`, `V.rank`, `SD.total.rankStores`). Người dùng đã bỏ phương án thứ tự cố định.
- Kiểm cuối phiên: rút `app.js` về 200 dòng; thử mọi trang (máy tính sáng, điện thoại tối) và popup của bốn dashboard, không NaN, không tràn, không lỗi. Trang Tài khoản chưa thử (máy chủ thử không có).

## Đã làm (27/12, đợt 12: so cùng số ngày)

- Tháng chưa hết thì % trên thẻ, bảng và popup so 1–N tháng này với 1–N tháng trước (`common/same-days.js`), bỏ ngày chưa hết. Áp cho Tổng quan chung, SUNDAY, moments.
- Popup so sánh thành khối hai thanh, có số chênh và cùng kỳ năm trước (`common/drill-compare.js`).
- Sửa lỗi cũ: popup Tỷ trọng Online ghi % theo tháng bị nhân 100 hai lần.
- Chưa đổi: trang xu hướng (vẫn bình quân ngày), tab Theo ngày.

## Đã làm (27/12, đợt 11: bảng so sánh và popup trên điện thoại)

- Popup trên điện thoại thành bảng trượt từ đáy (`common/modal-sheet.js`): đầu cố định, vuốt xuống hoặc Back để đóng. Khối báo cáo trong popup thẻ số gập lại.
- Bảng tách trong popup (`SD.drill.split`): mốc so đứng trước, cột đang xem đứng cuối, in đậm, có nền và mang % tăng giảm (ghi "theo ngày" khi tính bình quân ngày).

## Đã làm (27/12, đợt 10: popup chép báo cáo của trang, sửa mục tiêu năm)

- Popup thẻ số ở bốn dashboard hiện lại biểu đồ và bảng của trang, lọc theo thẻ (mỗi trang một hàm `reports`). Thẻ 7 ngày, Ngày này, ngày cao/thấp nhất giữ popup cũ.
- Mục tiêu năm: không còn thấp hơn 12 tháng gần nhất, ba mức ít nhất +0% · +10% · +20%, mỗi tháng tăng ít nhất nửa mức chung (`common/target-year.js`). Công thức áp cho cả số hồi cứu 2025, 2026.
- Trang Mục tiêu thêm bảng và biểu đồ so các năm trước.
- 238/238 test đạt. Chưa thử trên điện thoại thật.

## Đã làm (27/12, đợt 9: điện thoại gọn, bấm số xem chi tiết)

- Bộ lọc trên điện thoại, tablet thành bảng trượt từ đáy, đóng lại chỉ còn nút lọc và một dòng tóm tắt (`common/filter-sheet.js`). Lưới lọc chi tiết của Đơn hàng, Sản phẩm, Khách hàng cùng kiểu.
- Thẻ số của bốn dashboard bấm được, popup chia theo kênh, chi nhánh, giờ, ngày, mã (`common/drill*.js`, `*/drill*.js`).
- Nguyên tắc giao diện điện thoại ở COMPONENTS.md, `tests/ui-rules.test.mjs` giữ.
- QA: sửa 5 lỗi (tỷ trọng Online theo tháng, mốc TB/đơn, ẩn người nhận khi thiếu quyền, đóng rồi mở lại bảng lọc ngay, popup khi đổi trang). 237/237 test đạt.
- Chưa thử trên điện thoại thật. Chưa làm: nút Back với popup số (Back đổi trang, popup đóng theo).

## Đã làm (27/12, đợt 8: một thẻ điều khiển cho tab Theo ngày)

- Ngày, mốc so sánh và bộ lọc gộp vào một thẻ (`V.dayCard`) ở cả bốn tab Theo ngày; điện thoại chỉ còn hàng ngày và nút lọc.
- Thử bằng bản sao dữ liệu thật ở 375, 768, 1600 px: không tràn, không lỗi console. 229/229 test đạt.

## Đã làm (27/12, đợt 7: tab Theo ngày trong bốn dashboard)

- Đã nhập file chi tiết 2023–2026 vào web thật (qua Chrome, file đã bỏ cột khách hàng): 48/48 tháng có số theo ngày, chỉ T12/2026 đổi số. Bản trước khi nhập: `sales.truoc-nhap-2026-12-27.json` trên Drive.
- Bỏ hai mục "Theo ngày" khỏi menu; Tổng quan chung, moments, SUNDAY, Doanh số Online có tab "Theo kỳ | Theo ngày" (xem COMPONENTS.md). Tab Theo ngày mở ở hôm nay.
- Thử bằng bản sao dữ liệu thật ở 375, 768, 1366 px: 8 màn không tràn, không lỗi console. Chưa thử trên điện thoại thật.
- `view-moments.js` vẫn hơn 200 dòng (có từ trước).

## Đã làm (27/12, đợt 6: thiếu SUNDAY theo ngày)

- Nguyên nhân: dữ liệu trên Drive chưa có `days` vì các lần nhập đều dùng file "Doanh thu theo mặt hàng". Cần nhập file chi tiết hóa đơn.
- Trang Theo ngày (cả hai) nói rõ lần nhập gần nhất dùng file nào; thiếu nguồn thì thẻ ghi "Chỉ …" và có thẻ SUNDAY trống. Nhập file không có số theo ngày thì cảnh báo trước khi ghi.
- Duyệt 29 trang với bản sao dữ liệu thật (chỉ đọc), khổ máy tính và điện thoại: không lỗi console, không NaN, không tràn; số tổng khớp giữa các trang và dữ liệu gốc. Chưa bấm thử popup, nhập, sửa, xóa. 228/228 test đạt.
- Còn thiếu dữ liệu: chi tiết món moments từ 05/2024 đến 11/2026.

## Đã làm (27/12, đợt 5: theo ngày của Tổng quan chung)

- Trang mới `#total-days`: đánh giá ngày đông vắng, so với mốc, 30 ngày, thời vụ 28 ngày hai năm, theo thứ, theo giờ, bản đồ nhiệt, món tăng giảm, bảng bán gì, bảng từng ngày.
- Thẻ ngày gần nhất ở đầu Tổng quan chung.
- File chi tiết đọc thêm cột Giờ; SUNDAY · Theo ngày có thêm biểu đồ bán theo giờ. Muốn có số SUNDAY theo ngày và giờ thì nhập file chi tiết trên máy tính rồi Ghi vào hệ thống.
- 227/227 test đạt. Đã thử trên máy với dữ liệu thật ở khổ máy tính và điện thoại; chưa thử trên web thật.

## Đã làm (27/12, đợt 4: audit toàn bộ)
- Doanh thu SUNDAY trước 01/2026 quy về chưa VAT (chia 1,08) ngay ở mô hình (`calc.js`, `day-model.js`), mọi trang so được giữa các năm.
- File chi tiết nhiều tháng: tháng đã đủ chỉ thêm số theo ngày, giữ số và mã hàng đang có (file chi tiết dùng mã lúc bán). Tên hàng lấy bản mới nhất. Dòng tổng 0 nhưng từng kênh khác 0 được giữ.
- Đồng bộ Drive: chỉ đẩy phần mới hơn Drive, ghi file mới thì tải bản mới hơn về trước; khôi phục sao lưu có hỏi và đẩy lên.
- File không có số theo ngày không còn tự xóa số theo ngày đang có. Trang Theo ngày gồm cả mã bán ở ngày mốc.
- Mục tiêu năm: đà 3 tháng cuối (0,85 đến 1,25) × 0,95 · 1 · 1,1. Năm đang chạy và năm cũ có đề xuất lập hồi cứu đủ 12 tháng, xem từng tháng theo cửa hàng.
- Sửa lỗi popup khuyến mãi, ảnh quảng cáo, che nhầm ghi chú khuyến mãi (xem git log).

## Còn dở sau audit
- Apps Script đã deploy đủ (29/12). Ảnh bài còn cần quyền `pages_read_engagement`.
- Chưa nhập file 4 năm vào web thật. Không nhập file CSV gộp 2023–2026 (cột lệch kênh).
- Kế toán cần xác nhận: tháng 01/2026 file còn lẫn hóa đơn gồm VAT; 6 tháng đầu 2023 thuế suất 10% trong khi web chia 1,08.
- `put` trên Apps Script chưa kiểm phiên bản; chặn ghi đè hiện chỉ ở phía web.

## Trạng thái
- Bản đang chạy: xem `version.json` và mục điểm tiếp nối ở đầu file.
- 26/12: trang Marketing, bảng chiến dịch, ô "Bài đang chạy" bằng 0 ghi "Không chạy" thay "Đã tắt" (bài còn bật mà ngừng tiêu không phải đã tắt).
- 26/12: Doanh số Online có trang Khuyến mãi (`#d-promo`): kỳ sale từng tháng, nhiều chương trình mỗi kỳ (tên, loại, mức, điều kiện), số đơn và doanh thu. Đơn chọn tay một kỳ và nhiều chương trình (cột ở trang Đơn hàng, popup sửa đơn); trang Đơn hàng thêm nhanh được kỳ. Khối "Theo kỳ sale" vẫn ở Tổng quan. Lưu trong store.edits (`sale:`, `promo:`, `saleof:`), quyền xem theo trang Đơn hàng, không cần deploy Apps Script. Chưa gắn được nhiều đơn một lượt; chưa thử ghi và đồng bộ trên dữ liệu thật.
- 26/12: trang Khuyến mãi là danh sách kỳ sale có bộ lọc như trang Đơn hàng, bấm tên kỳ mở popup chương trình.
- 26/12: "Thêm kỳ sale" là bảng gõ kiểu Excel (`orders/sale-form.js`): nhiều kỳ một lượt, dán 3 cột từ Excel, ngày gõ ngày/tháng. Chưa thử dán từ Excel thật. Ô ngày bấm hình lịch chọn được; mỗi dòng có nút nhân bản và xóa (xóa dòng có chữ thì hỏi và hoàn tác được).
- 26/12: chương trình khuyến mãi là danh mục riêng (tab "Chương trình", `orders/promo-programs.js`, `orders/promo-form.js`); kỳ sale tích chọn chương trình (`sale:` có `p`) và có Tháng (`m`, bỏ trống thì tự tính); báo cáo theo kỳ và theo chương trình tách riêng. Chủ dự án: số liệu chỉ để thống kê, chưa cần đúng logic, chưa đồng bộ chương trình từ phần mềm cũ.
- 26/12: audit phần Khuyến mãi, đã sửa: ngày gõ không ghi năm lấy năm nay; kỳ trùng tên hiện kèm ngày; gắn đơn ngoài ngày của kỳ thì hỏi lại, doanh thu mỗi ngày không tính đơn đó; thêm kỳ từ một đơn chỉ gắn khi kỳ chứa ngày đơn. Chủ dự án quyết (26/12): vai sales giữ quyền xóa kỳ sale và chương trình, không sửa `Rules.gs`.
- 26/12: nhãn "Nguồn" ở chân thanh bên và trang Dữ liệu nói đúng đã khớp Drive hay chưa (`SD.cloud.source`). Cậu từng báo thấy "chưa đồng bộ Drive" ở vài trang: chưa rõ đúng nhãn này hay cảnh báo lỗi trên máy khác, cần ảnh chụp.
- 26/12: trang Marketing hiện bài Đang chạy, Ngừng tiêu, Đã tắt; bài không còn chạy thì không đề nghị tắt. Mỗi bài có ảnh nhỏ, rê chuột xem ảnh và nội dung, popup có đường dẫn xem bản thật (`marketing/ad-view.js`, `MarketingAds.gs`). Đã kiểm trên web thật: 62/63 bài có ảnh. Bài nhiều ảnh mới hiện một ảnh.
- 26/12: trang Xu hướng & mùa vụ cho Tổng quan chung; rê chuột hoặc chạm ở 4 trang xu hướng xem so tháng trước, cùng kỳ, lưu ý; nút Cách đọc. Trang SUNDAY dùng chung component. Không cần deploy Apps Script.
- Chưa xử lý: trang xu hướng SUNDAY so số 2026 (chưa VAT) với 2025 (gồm VAT), mới chỉ ghi lưu ý trong hộp. Trang mới chưa kiểm với số moments và đơn Online thật trên máy.
- Apps Script: Version 20 (deploy 26/12). File CukCuk trên dự án Apps Script tên `Untitled.gs`, khác bản trong repo: không ghi đè.
- Mới trong bản này: số trên đỉnh mọi biểu đồ cột (`common/bar-values.js`); icon Marketing thành biểu đồ cột; bấm lại mục menu đang mở thì tải lại trang; nhập file đơn báo đơn có tag/sửa sắp biến mất; hàng và hồ sơ khách xóa trên web (từ bản này trở đi) không bị file dựng lại. Không cần deploy Apps Script.
- So kỳ và biểu đồ nhỏ: ô chỉ số và bảng chi tiết ở Doanh số Online, Marketing, Khách hàng, Sản phẩm, Tổng quan chung, SUNDAY, moments, Biến động, Tồn kho, Tìm sản phẩm. Kỳ so: từ ngày 01 thì cùng những ngày tháng trước, còn lại là khoảng liền trước (`SD.compare`).
- Đã sửa lỗi so kỳ: ô nào kỳ này không tính được (chưa có đơn, chưa có chi) thì không hiện giảm 100% nữa; Tìm sản phẩm so 12 tháng đủ ngày với 12 tháng liền trước.
- Đã gỡ biểu đồ nhỏ thừa (người dùng duyệt). Quy tắc: % so kỳ giữ ở mọi ô; biểu đồ nhỏ chỉ khi không trùng biểu đồ lớn trên trang, đường có ý nghĩa, và các dòng trong bảng khác hình nhau.
- Đã kiểm trên web thật bản đang chạy: 14 trang ở 375 px và 768 px không tràn ngang, bấm sắp xếp mọi cột không lỗi, xuất thử mọi nút CSV.
- Đã sửa file CSV: cột Đủ bán ghi ∞ thay vì "Infinity"; bảng món moments để trống thay vì "undefined" ở món không có mã.
- Chưa commit: `SPEC.md`, `DASHBOARD_SPEC.md` (chỉ commit khi người dùng bảo).

## Đã làm (27/12)
- Mục tiêu doanh thu tháng cho SUNDAY và moments (chưa VAT): popup đề xuất có giải thích, nhịp, cảnh báo. Lưu ở khóa `sd`, `mo` của `targets.json`; cần quyền trang `d-hub` để xem, `manageData` để đặt. Chưa đặt mục tiêu thật nào.
- Trang Xu hướng & mùa vụ chung lọc theo nguồn, cửa hàng, nhóm hàng.
- Bảng báo cáo từ 8 dòng có ô tìm và nút "Lọc cột"; báo cáo kỳ sale và chương trình nằm cuối trang Doanh số Online.

## Đã làm (27/12, đợt 2)
- Khuyến mãi theo logic MISA eShop: 5 hình thức chương trình, tab Thẻ voucher (chỉ khai báo, thống kê).
- Mọi ngày hiển thị kèm "Hôm qua, Hôm nay, Ngày mai" hoặc thứ.
- Ảnh quảng cáo bài đăng sẵn (`MarketingAds.gs`): lấy `full_picture` của bài. Chờ: deploy Apps Script và thêm quyền `pages_read_engagement` cho `META_TOKEN`; chưa thử với token thật.
- Trang Tổng quan chung › Mục tiêu (`#total-target`), thay thẻ mục tiêu ở Tổng quan chung: mục tiêu tháng và năm cho 3 cửa hàng SUNDAY và moments, đề xuất 2027 (chưa lưu, chờ người dùng bấm), báo cáo theo cửa hàng, nhật ký đặt và sửa (`log:` trong `targets.json`). Chưa thử ghi lên kho Drive thật; mục tiêu `sd` đặt trước đó không tự chia cho cửa hàng.
- Bố cục trang gom vào `V.page` (`common/page-layout.js`), quy tắc và bản đồ trang trong `COMPONENTS.md`. Đã so cấu trúc trước và sau bằng dữ liệu giả trên máy, chưa xem với dữ liệu thật.

## Đã làm (27/12, đợt 3)

- Nhập được file "Chi tiết doanh thu theo hóa đơn và mặt hàng" (`parse-detail.js`); số tháng khớp cách cũ, lưu thêm số theo ngày, không lưu thông tin khách.
- Trang mới SUNDAY · Theo ngày (`s-days`). Đã thử bằng file tháng 12 trên máy, chưa xem trên web thật.
- Nhận được file nhiều tháng (đã thử file 2023–2026: 48 tháng). Mã cửa hàng ký gửi trong file đúng là `KYGOI`. Chưa nhập file 4 năm vào web thật.

## Điểm tiếp nối (26/12)
- Trang Đơn hàng còn đơn gắn kỳ sale ngoài ngày của kỳ: chủ dự án đã được báo, chưa sửa.
- Chưa kiểm: trang Khuyến mãi bằng tài khoản sales và tài khoản chỉ xem, dán từ Excel thật.
- Chưa audit toàn trang: mới rà phần Khuyến mãi và các thay đổi ngày 26/12, chưa rà phần cũ của SUNDAY, moments, Marketing.
- Lỗi nhỏ chưa sửa ở Khuyến mãi (chưa được yêu cầu): "Δ so kỳ trước" không có nghĩa khi hai kỳ chồng ngày; ô lọc "Kỳ" theo ngày chứ không theo trường Tháng; lọc "Kỳ" làm tab Chương trình để trống cột "Kỳ sale" của kỳ ngoài khoảng; nhân bản đơn thì chép cả kỳ sale; một máy xóa kỳ, máy khác sửa cùng kỳ thì kỳ sống lại.

## Đã làm trong ngày
- Marketing: phân tích theo ngày, gắn sản phẩm cho bài quảng cáo, ngày tạo bài, danh sách bài cần gắn sản phẩm.
- Khách hàng: nhập file danh mục khách (nút "Nhập khẩu", chỉ Quản lý), địa chỉ hồ sơ hiện trên phiếu đơn, ô tìm nhanh, cột chỉ số lên trước.
- Nhập lại file: phần sửa trên web lưu riêng. Đơn hàng: tiền, số lượng, trạng thái lệch thì theo file; người nhận, địa chỉ, ghi chú giữ web. Sản phẩm và khách: giữ web. Chỗ lệch được liệt kê để chọn.
- Hai máy sửa hai ô của cùng một đơn thì gộp. Bảng nào cũng cắt chữ dài bằng "…".

## Chờ người dùng
- Trên phần mềm bán hàng, lọc "Đã hủy": file xuất mshopkeeper không có đơn hủy nào, cần biết phần mềm có đơn hủy không.
- Trang Marketing bấm "Cập nhật ngay" một lần để có ngày tạo bài thật (chưa kiểm là đã bấm chưa).
- Phiên phụ "SUNDAY: KiotViet, phí giao hàng, đơn lệch ngày" đang đứng yên, chờ file xuất mshopkeeper.
- Hồ sơ Shopee Open Platform chờ duyệt (hẹn 28/12/2026).

## Cần kiểm ở lần sau
- Sau lần nhập file tiếp theo: trên Drive có file `...truoc-nhap-<ngày giờ>.json` không (bản sao trước khi nhập, chưa thấy chạy thật).
- Luật nhập file mới chỉ thử bằng dữ liệu giả, chưa nhập file thật.

## Còn mở
- Hàng, hồ sơ khách đã xóa trên web TRƯỚC bản `20261225104947` không có dấu xóa, nhập lại file vẫn dựng lại.
- Ô lọc: "Loại giảm giá" trống với đơn từ file; "Thu khác" chưa đơn nào có số (cần nhập lại file KiotViet); "Địa chỉ" trống với đơn mshopkeeper (file xuất không có cột); danh sách trạng thái khi sửa thiếu "Đã thanh toán", "Chưa thanh toán". Kênh "Tại cửa hàng" ghi loại "Giao hàng" là đúng (người dùng xác nhận có gửi hàng).
- Phí giao hàng thu khách: cần bản xuất mshopkeeper có cột phí đó và tiền cọc. Một đơn lệch ngày giữa web và hóa đơn thật, chưa rõ nguyên nhân.
- CRM: công nợ tạm bỏ (người dùng chọn); phân hạng và nhật ký chăm sóc mới là chỗ giữ (`SPEC.md`, giai đoạn 2, 3).
- Còn dùng `confirm()` và ô chọn màu tag mặc định của trình duyệt.
- File quá 200 dòng, chưa tách: 13 file JS (`calc.js`, `view-moments*.js`, `parse.js`...), `Code.gs`, `CukCuk.gs`, `app.css`.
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
