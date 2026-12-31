# Component dùng chung

Định nghĩa trong `assets/js/views-common.js` (`SD.vc`, viết tắt `V`), `assets/js/common/` và các thư mục chức năng ghi ở từng mục. CSS trong `assets/css/app.css`, `manage.css`. Trang chỉ gọi, không chép markup.

## Chuẩn xếp trang

Mỗi trang thuộc đúng một kiểu dưới đây. Thêm trang mới thì chọn kiểu trước, không tự nghĩ bố cục. Thanh tiêu đề không chứa bộ lọc.

| Kiểu trang | Thứ tự khối, từ trên xuống | Cách hoạt động giống nhau |
|---|---|---|
| A. Báo cáo | thẻ lọc › cảnh báo (kể cả lời nhắc kèm nút lưu) › KPI › biểu đồ › bảng › ghi chú cách tính | Đổi bộ lọc là vẽ lại cả trang. Bấm dòng bảng mở popup chi tiết. Bảng có CSV |
| B. Xu hướng | thẻ lọc hoặc hàng chip chỉ số › bản đồ nhiệt › biểu đồ › bảng từng tháng | Một component `SD.vc.trendReport`; rê chuột hoặc chạm xem so tháng trước, cùng kỳ |
| C. Danh sách quản lý | tab (nếu có) › thanh công cụ và `U.filterPanel` › bảng | Thêm mới, sửa, nhân bản qua popup; xóa có hỏi và Hoàn tác; lọc theo cột |
| D. Nhập file | xem "Khối trang nhập file" | Kéo thả file, xem trước, xác nhận, lịch sử nhập |
| E. Cài đặt | các thẻ | Lưu từng thẻ |

Biểu đồ đứng trước bảng. KPI gom thành một khối ở trên biểu đồ (có thể nhiều hàng liền nhau). Thẻ mục tiêu tháng đứng ngay sau KPI.

Trang kiểu A và C dựng bằng khung `V.page(root)` (`common/page-layout.js`, có test): `lay.filter`, `lay.alert`, `lay.kpi`, `lay.chart`, `lay.table`, `lay.note`. Gọi theo thứ tự nào khối cũng nằm đúng chỗ; không `root.append` thẳng khi vẽ trang. Class `.page` (`controls.css`) cho mọi khối cách nhau 14px, khối rỗng không chiếm chỗ. Khối gộp cả biểu đồ và bảng thì xếp vào `chart`.

### Bản đồ trang

| Trang (route) | Kiểu | File chính | Ghi chú |
|---|---|---|---|
| Tổng quan chung (`total`) | A | `view-total.js` | có tab Theo ngày; hai hàng KPI (số đang chọn, số còn lại) |
| Mục tiêu (`total-target`) | A | `total/target-page.js` | |
| Xu hướng chung (`total-trends`) | B | `total/trends.js` | |
| moments (`moments`) | A | `view-moments.js` | có tab Theo ngày; phần dùng chung ở `moments/day-extras.js` |
| moments Xu hướng (`m-trends`) | B | `view-moments-more.js` | |
| moments Nhóm hàng, Mã hàng, Biến động (`m-groups`, `m-items`, `m-movers`) | A | `view-moments-more.js` | |
| SUNDAY tổng quan (`overview`) | A | `view-overview.js` | có tab Theo ngày (tab này không vẽ thanh lọc chung, kênh và nhóm nằm trong thẻ ngày) |
| SUNDAY Xu hướng (`trends`) | B | `view-trends.js` | |
| Nhóm hàng, Mã cha & mã hàng, Kênh bán, Biến động (`groups`, `products`, `channels`, `movers`) | A | `view-catalog.js`, `view-trends.js` | |
| Báo cáo tồn kho (`stockrep`) | A | `view-stockrep.js` | |
| Tồn kho & nhập hàng (`inventory`) | A | `view-inventory.js` | thẻ tóm tắt đóng vai KPI; tham số cảnh báo ở cuối trang |
| Doanh số Online (`daily`) | A | `view-daily.js` | có tab Theo ngày |
| Online Xu hướng (`d-trends`) | B | `daily/trends.js` | |
| Đơn hàng, Sản phẩm Online (`d-orders`, `d-products`) | C | `orders/page.js`, `products/page.js` | |
| Khuyến mãi (`d-promo`) | C | `orders/promo-page.js` | tab đứng trên bộ lọc; chưa dùng `V.page` |
| Khách hàng (`d-customers`) | C | `customers/page.js` | có hàng KPI giữa bộ lọc và bảng |
| Marketing (`d-marketing`) | A | `marketing/page.js` | có tab Theo ngày (`d-marketing-day`). Theo kỳ: kết luận ở chỗ cảnh báo, số chi tiết và "Việc hôm nay" ở cuối |
| Nhập đơn hàng, Dữ liệu & Import (`d-import`, `data`) | D | `view-daily-import.js`, `view-data.js` | chưa dùng `V.page` |
| Tài khoản (`accounts`) | E | `accounts/page.js` | chưa dùng `V.page` |

## Tab Theo kỳ / Theo ngày của dashboard

- Không có trang "Theo ngày" riêng trong menu. Dashboard có ngày thì khai `dayView`, `daySub` trong `shell/routes.js`; `app.js` gọi `shell/day-tabs.js` để vẽ tab và chọn view.

| Dashboard | View tab Theo ngày | File |
|---|---|---|
| `total` | `total-days` | `total/day-page.js` |
| `moments` | `m-days` | `view-moments.js`, `moments/day-extras.js` |
| `overview` | `s-days` | `sunday/day-page.js` |
| `daily` | `daily-day` | `daily/day-page.js`, `daily/day-model.js` (có test) |

- Cả bốn tab Theo ngày: khối "bán gì" đứng ngay sau KPI, trên mọi biểu đồ và bảng từng ngày (xếp vào `lay.chart`, gọi đầu tiên).
- Đổi tab: `S.showTab(id, 'period' | 'day', ngày?)`. Link cũ `#total-days`, `#s-days` vẫn mở được.
- Tab Theo ngày mở ở **hôm nay** (`SD.dayStats.current`); hôm nay chưa có số thì ngày gần nhất có số, kèm cảnh báo `V.staleDay`. Ngày người dùng chọn nằm ở `S.dayPick[id]`, đổi trang hay đổi tab thì về hôm nay. Ngày chưa hết thì không tính phần trăm tăng giảm.
- `common/day-controls.js`: `V.viewTabs(mode, onPick)` (class `.viewtabs`), `V.dayCard({ dates, day, onDay, base, onBase, bases? }, ...hàng lọc)` (`bases`: trang có ít mốc so hơn thì truyền danh sách riêng) thẻ điều khiển duy nhất của tab (class `.daybar`: ngày và mốc cùng hàng; điện thoại chỉ còn ngày và nút bộ lọc), bên trong dùng `V.dayNav` (‹ ngày ›) và `V.baseRow` (So với), `V.staleDay(day, today, picked)`. Thanh ghim do `common/filter-pin.js` làm cho mọi thẻ lọc; thẻ ngày góp phần đầu là ‹ ngày › và ô So với (`card.pinHead`).
- `total/day-visual.js` (`SD.tday`), dùng chung bốn tab: `recent` (có `stack` khi nguồn không phải cửa hàng), `season`, `week`, `movers`, `baseName`, `weekKpis`, `levelKpi`, `levelTag(chữ mức)` (Đông xanh lá, Vắng cam đậm: `.lv-high`, `.lv-low`; dùng cho cột Mức và thẻ Ngày này), `hourGrid`. `total/day-tables.js`: `itemTable(day, rows, baseName, { title, pageSize, hide, csv })`, `soldBySource({ S, days, day, base, baseName, got, keep })` (Tổng quan chung: mỗi nguồn Online, Offline, Ký gửi, moments một bảng, doanh thu cao đứng trên; SUNDAY gộp theo mã cha, bấm + xem từng mã), `byParent(S, rows)`, `dayTable(month, rows, src, onDay, { cols, hint, csv })`, `merge`.

## Số bán theo ngày của SUNDAY

- `parse-detail.js`: đọc file "Chi tiết doanh thu theo hóa đơn và mặt hàng", trả số tháng như file theo mặt hàng, thêm `days` và `bills` (từng hóa đơn). Không lấy tên, số điện thoại, ghi chú của khách. File có cột "Tiền KM" thì mỗi dòng mã thêm 4 số ở cuối: khuyến mãi tất cả, offline, ký gửi, online. Chỗ 0–8 giữ nguyên; tháng nhập trước đó chỉ có 9 số, khuyến mãi là `null` và hiện "–".
- `sales.months[tháng].days['YYYY-MM-DD'] = { n: [hóa đơn off, ký gửi, online], rows }`, `rows` cùng dạng dòng tháng.
- `sunday/day-model.js` (có test): `SD.dayModel.list`, `sum`, `mean`, `baseDays`, `byWeekday`, `hours`, `lastImport`. Trang trống vì chưa có số theo ngày thì dùng `SD.sday.whyNoDays(sales)` (`sunday/day-visual.js`) để nói lần nhập gần nhất dùng file nào. Trang khác cần số theo ngày thì gọi ở đây.
- Giờ bán: `days[ngày].h = { 'HH': [hóa đơn off, DT off, hóa đơn ký gửi, DT ký gửi, hóa đơn online, DT online] }`. Tháng nhập trước khi có giờ thì không có `h`; nhập lại file chi tiết để thêm.
- `total/day-model.js` (có test): `SD.totalDay.build`, `pick`, `series`, `have` gộp SUNDAY và moments theo ngày, chưa VAT. Chỉ so các ngày có đủ nguồn đang chọn.
- `total/day-tables.js`: bảng "bán gì" (`NS.itemTable(day, rows, ly, opt)`, dùng ở Tổng quan chung và Doanh số Online; SUNDAY · Theo ngày dùng chung `NS.versus` và `NS.kmCol`). Không so từng món với mốc. Cột "Khuyến mãi" kèm % trên tiền hàng; dòng đầu bảng so cả bảng với đúng ngày này năm trước, ngày chưa hết thì không báo tăng giảm. moments: CukCuk ghi giảm giá ở hóa đơn nên ẩn cột, chỉ ghi số của cả ngày ở dòng đầu (`opt.bill`). Doanh số Online lấy giảm giá dòng cộng giảm giá phiếu.
- `common/day-stats.js` (có test): `SD.dayStats.rolling`, `level` (Đông/Bình thường/Vắng so 28 ngày trước), `total`, `meanHours`.
- Hóa đơn SUNDAY: `sunday/bills.js` (`SD.bills.keep`, `push`, `load`, `of`, có test) lưu mỗi tháng một file `bills-YYYY-MM.json` trên Drive, trên máy là khóa `bills:YYYY-MM`; tháng chưa đẩy nằm ở `unpushed_bills`. `sunday/bill-popup.js` (`SD.bills.open({ S, day, chans, codes, title })`) mở danh sách hóa đơn rồi từng phiếu. Doanh thu bấm được qua `itemTable` `opt.open(mã, dòng)` và `opt.openAll` (link "Xem hóa đơn"), ô tiền là `SD.tday.money`. moments không có hóa đơn chi tiết.
- `common/bill.js`: `SD.vc.bill({ sub, info, cols, rows, foot, sums, actions })` phiếu "Hóa đơn thanh toán", dùng chung cho hóa đơn SUNDAY và `orders/invoice.js`.
- `total/range.js` (`SD.totalRange`, có test): mục "Khoảng ngày" trong ô Kỳ của Tổng quan chung theo kỳ. `of(S, flt)` cắt `sales` và `mom` theo `flt.dayFrom..dayTo` (`SD.sameDays.trim` có đầu dưới) rồi để mô hình tháng cộng lại; so kỳ trước = cùng số ngày liền trước, cùng kỳ = đúng ngày đó năm ngoái, ngày chưa hết không đem so. Ở mục này ẩn bảng và cơ cấu theo tháng. SUNDAY và moments theo kỳ dùng lại `cut`, `plan`, `lastDone`, `notes` (hai dòng dưới).
- `sunday/range.js` (`SD.sundayRange`, có test): mục "Khoảng ngày" trong ô Kỳ của SUNDAY › Theo kỳ (bộ lọc ở `app.js`, `S.flt.dayFrom..dayTo`). `of(S)` trả mô hình của khoảng và của kỳ đối chiếu, cắt riêng vì có thể chung tháng; `view-overview.js`, `sunday/drill.js`, `sunday/period-tables.js` nhận các bản đã cắt. Biểu đồ theo tháng vẫn là cả tháng. Trang con SUNDAY không có mục này: giữ khoảng ngày thì hiện "Khác" theo các tháng chứa khoảng đó.
- `moments/range.js` (`SD.momRange`, có test): ô Kỳ (Theo tháng | Khoảng ngày) ở moments › Theo kỳ; khoảng ngày có thêm ô So với. `view-moments.js` (`drawMonth`) dùng chung một bộ thẻ, biểu đồ, bảng cho cả hai; khoảng ngày không có dự báo và mục tiêu.
- Mọi bản đồ nhiệt (`.tw.heat`) ghim cột đầu khi vuốt ngang (`app.css`).
- `common/vat.js` (`SD.vat`, có test): một công tắc Chưa VAT / Gồm VAT cho mọi dashboard doanh thu (route có `vat: true` trong `shell/routes.js`; chưa có ở Đơn hàng, Khách hàng, Marketing Online, tồn kho, nhập liệu), nhớ lựa chọn trên máy. `SD.vat.toggle(vẽ lại, class)` chỉ gắn ở `app.js`. Trang dùng `word()`, `alt()`, `Word()`, `Alt()` để ghi nhãn, không gõ cứng "chưa VAT". Số SUNDAY đổi ở gốc (`k()` trong `calc.js`, `sunday/day-model.js`, `total/sold-period.js`); moments dùng `pick(chưaVAT, gồmVAT)` (số thật CukCuk), `ratio()` cho tiền món (ước tính × 1,08); mục tiêu tính bằng `base()` và hiện bằng `lens(SD.u)`. Trong dữ liệu gộp, `x`/`r`/`v` chính và số còn lại theo công tắc. Doanh số Online (Tổng quan, Theo ngày, Sản phẩm, Khuyến mãi, Xu hướng) lấy dòng đơn qua `SD.daily.reportLines` thay cho `flatten`: đơn mshopkeeper và gõ tay là giá gồm VAT, KiotViet là giá chưa VAT; giá gốc ở `listPrice`; ghi chú dùng `SD.daily.vatNote()`. Danh sách đơn, phiếu hóa đơn, nhập file giữ số tiền thật.
- `common/day-heat.js`: `SD.vc.dayHeat({ rows, day, onDay, hint, vat })` bản đồ nhiệt tháng × ngày (bốn tab Theo ngày và Marketing). Số khác doanh thu thì truyền `title`, `sub`, `paint(r)`, `text(dòng)`, `tip(dòng)`, `total(dòng của tháng)`, `legend`. Hiện sẵn 12 tháng gần nhất, tháng cũ hơn bấm nút mới bung. Chip Tháng và Năm (`.heatpick`, chọn nhiều) để so giữa các năm: các dòng giữ thứ tự thời gian (mới trước), thêm cột Tổng (triệu, * là chưa đủ tháng); lựa chọn giữ khi vẽ lại, chung cả bốn tab. `SD.vc.dayHeatMonths` có test.
- `common/fold-card.js`: `SD.vc.foldCard(tiêu đề, ghi chú, đang mở, đổi, body)` thẻ khép được, nút Mở ra / Thu gọn (Marketing: Việc hôm nay, Số chi tiết).
- `common/hour-chart.js`: `SD.vc.hourChart({ title, cur, base, color })` (tab Theo ngày), `SD.vc.hourHeat` thứ × giờ (tab Theo ngày; đang ẩn bằng `SHOW_HEAT = false`, hàm trả `null`).
- `total/day-strip.js`: thẻ ngày hiện hành ở đầu tab Theo kỳ của `total`. **Đang ẩn** (đã có tab Theo ngày): không nạp trong `index.html`. Muốn hiện lại thì thêm thẻ script và gọi `SD.total.dayStrip(S)` trong `view-total.js`.

## Bộ lọc và chip

Chip nguồn và kênh chọn được nhiều (`common/pick-many.js`: `SD.pickMany`, `SD.pickList`, `SD.toggleCm`, có test). Đang "Tất cả" thì bấm một mục là xem riêng; bấm thêm để cộng gộp, bấm lại để bỏ. Áp dụng cho `SD.total.sourceRow` (thêm nhóm "Hội An" = Offline Hội An + moments), Mục tiêu, `V.channelRow` và chip Kênh của Doanh số Online. Hàng chip nguồn, kênh mới phải dùng chung cách này.


| Component | Dùng khi | Cách gọi | Biến thể, trạng thái | Class, token | Trang đang dùng |
|---|---|---|---|---|---|
| `V.filterCard` (`common/filter-sheet.js`) | Thẻ bộ lọc đầu trang | `V.filterCard(...con)` | Máy tính: hiện thẳng. Từ 1100 px trở xuống: nút "Bộ lọc" + một dòng tóm tắt, bấm thì bảng trượt từ đáy (đóng bằng Xong, ✕, nền tối, Esc, nút Back); `V.filterOpen` giữ bảng mở khi vẽ lại Cuộn khuất thẻ đầu trang thì hiện thanh ghim `.fpin` (`common/filter-pin.js`), mọi trang như nhau: máy tính mượn hàng chip và ô lọc, điện thoại hiện dòng tóm tắt và nút mở bảng lọc. `card.pinHead()` thêm phần đầu thanh (V.dayCard: ngày và mốc). | `.card.sfbar`, `.fsum`, `.sfsheet`, `.sfbody` (`css/filter-sheet.css`) | mọi trang có bộ lọc, kể cả thẻ ngày `V.dayCard` |
| `V.fields` | Lưới ô lọc | `V.fields(...ô)` | | `.sfgrid` | như `V.filterCard` |
| `V.field` | Một ô lọc có nhãn phía trên | `V.field(nhãn, control, { cls, tag })` | `cls: 'sfq'` ô tìm rộng; `tag: 'div'` khi chứa nút hoặc ô ngày | `.sf` | như `V.fields` |
| `V.chipRow` | Hàng chip hoặc nút dưới lưới | `V.chipRow(nhãn, ...con)` | `nhãn = null` thì không có nhãn | `.sfrow` | Tổng quan chung (Nguồn), Doanh số Online (Kênh), trang con moments (Bỏ lọc) |
| `V.channelRow` | Chọn kênh bán SUNDAY | `V.channelRow(cm, onPick, { count, extra })` | `count(cm)` hiện số mã; `extra` nút cuối hàng | `.sfrow`, `.chip .cnt`, `V.CH_PICKS`, `V.CH_COL` | SUNDAY in HOI AN và trang con, Tồn kho, Báo cáo tồn kho |
| `V.filterSum` | Dòng tóm tắt cuối thẻ lọc | `V.filterSum(...con)` | | `.sfsum` | Tổng quan chung, moments, Tồn kho, Báo cáo tồn kho |
| `V.chip` | Chọn một giá trị bằng một lần bấm, hoặc nhãn tĩnh | `V.chip(chữ, { on, onClick, dot, tag, title })` | `on` đang chọn; `dot` chấm màu; không `onClick` = nhãn tĩnh | `.chip`, `.chip.on`, `--brand`, `--pill` | thẻ lọc, cửa sổ sản phẩm, cửa sổ tìm kiếm |
| `V.toggle` | Ô bật/tắt | `V.toggle(chữ, on, flip, title?)` | là `label.chip` | như `V.chip` | Mã cha & mã hàng, Dữ liệu & Import |
| `V.select` | Ô chọn | `V.select([[giá trị, nhãn]], giá trị, onPick, attrs?)` | `attrs` thêm `title` | `.sel`, `--glass2`, `--pill` | mọi thẻ lọc, thanh công cụ bảng |
| `V.periodSelect` + `SD.periods` | Ô "Kỳ" | `V.periodSelect(khóa, giá trị, onPick, nhãn?)` | khóa lấy từ `V.PERIODS`: `last`, kỳ chọn nhanh `today yesterday week lastweek month lastmonth quarter lastquarter year lyear m1…m12` (`SD.periods.LIST`, tính theo ngày hôm nay), `day d7 d14 lastfull l12 all custom`; trang theo tháng chỉ đưa `SD.periods.MONTHLY` có dữ liệu (`monthsIn`) | như `V.select` | mọi trang có "Kỳ" |
| `V.dateInput` + `SD.u.datePicker` (`common/datepicker.js`) | Ô chọn ngày, lịch theo theme (không dùng lịch của trình duyệt) | `V.dateInput('YYYY-MM-DD', onPick, { min, max, clearable })`; `U.datePicker(nút, { value, min, max, clearable, onPick })` | hiện dd/mm/yy, tuần bắt đầu thứ Hai, Esc chỉ đóng lịch, gõ ngày ở ô đầu lịch (24/12/26, 241226; Enter hoặc Chọn) | `.datebox`, `.dpick` | bộ lọc, lọc cột, sửa trong ô, popup đơn, Dữ liệu, moments |
| `V.CMP` | Ba kiểu so sánh kỳ | `V.select(V.CMP, …)` | | | thẻ lọc có "So với" |
| `V.lbl` | Nhãn trước ô lọc | `V.lbl(chữ, style?)` | `style` để thêm lề | `.lbl`, `--ink3` | `V.field`, `V.chipRow`, `V.metricBar`, Dữ liệu & Import |
| `V.metricBar` | Chọn chỉ số ở trang xu hướng | `V.metricBar(METRICS, đang chọn, onPick, ghi chú)` | | `.tb`, `.chip` | Xu hướng & mùa vụ (SUNDAY, moments) |
| `V.groupBtn` | Chọn nhiều nhóm hàng | `V.groupBtn(tất cả, đã chọn, onPick, chữ?)` | `onPick(null)` = tất cả | `.btn`, popup `U.multiPicker` | SUNDAY in HOI AN và trang con, Tổng quan chung, Báo cáo tồn kho |
| `V.clearBtn` | Bỏ mọi bộ lọc | `V.clearBtn(onClick)` | chỉ hiện khi đang lọc | `.btn` | mọi thẻ lọc trừ trang moments (tổng) |

| `U.combo` (`common/combo.js`) | Ô chọn có tìm kiếm cho trường đã có dữ liệu | `U.combo({ value, options, free, onType, onChange, onPick, onEnter, label, placeholder, disabled, cls })`, `options` là mảng hoặc hàm trả `[chữ \| { value, sub }]` | `free: false` chỉ được chọn trong danh sách; tìm không dấu (`SD.combo.search`, có test); hiện tối đa 60 dòng; Esc chỉ đóng danh sách | `.combo`, `.combo-list` | popup đơn hàng, popup hàng hóa, biến thể, `U.filterPanel` |
| `U.filterPanel` (`common/filter-panel.js`) | Ô tìm nhanh (trường `text` có `quick: true`, class `fquick`) và nút "Bộ lọc" mở lưới lọc chi tiết trên bảng quản lý | `U.filterPanel({ fields, state, onChange })` trả `{ el, apply(dòng) }`; trường `multi \| range \| bool \| text` | đếm số trường đang lọc, chip bỏ từng giá trị, `V.clearBtn`; phần khớp `SD.filters` có test; danh sách trường ở `orders/filters.js`, `products/filters.js` | `.fpanel`, `.fgrid`, `.ffield`, `.frange` | Đơn hàng, Sản phẩm |

Chỗ còn riêng: ô tìm và ô số ở các trang báo cáo cũ vẫn dựng bằng `h('input', …)` ngay trong trang.

## Nguyên tắc giao diện điện thoại

Áp cho mọi trang mới hoặc sửa. `tests/ui-rules.test.mjs` giữ nguyên tắc 2 và 3.

1. **Nội dung trước.** Khi chưa mở gì, điều khiển của một trang chiếm tối đa một thẻ thấp: nút lọc (và ngày, nếu là tab Theo ngày) cùng một dòng tóm tắt đang lọc gì.
2. **Một chỗ lọc.** Bộ lọc chỉ khai qua `V.filterCard` hoặc `V.dayCard`; bảng quản lý dùng `U.filterPanel`. Trang không tự dựng thẻ, bảng hay popup lọc, không viết CSS điện thoại riêng cho bộ lọc.
3. **Vùng chạm từ 44 px** cho chip, ô chọn, nút trong bảng lọc.
4. **Lựa chọn nằm trong bảng đáy**, không xổ đẩy nội dung xuống. Chọn là áp dụng ngay; "Xong" chỉ đóng bảng.
5. **Luôn có đường ra nhìn thấy được:** "Xong" ghim đáy, thêm nền tối, Esc và nút Back.
6. **Chip xếp lưới**, không cuộn ngang trong bảng. Một nhóm quá khoảng 15 mục thì dùng `V.select` hoặc nút chọn nhiều (`V.groupBtn`).
7. **Con số bấm được:** thẻ số có chi tiết thì truyền `V.kpi({ onClick })`; thẻ tự hiện dấu `›`. Số trong popup phải đúng bằng số trên thẻ.
8. **Lớp nổi mới** mở được từ trong bảng lọc phải có `z-index` trên 65.
9. **Trước khi báo xong:** xem ở 375, 768 và 1280 px, không tràn ngang, không lỗi console, máy tính không bị đổi ngoài ý muốn.
10. **Popup là bảng trượt** (từ 900 px trở xuống): chỉ dùng `U.modal` (`common/modal-sheet.js`, `css/modal-sheet.css`): cao tối đa 92% màn hình, đầu cố định có ✕, chỉ thân cuộn, nút hành động ghim đáy (`.mfoot`), đóng được bằng ✕, nền tối, vuốt đầu bảng xuống và nút Back.
11. **Popup dài thì gập:** khối báo cáo trong popup thẻ số chỉ hiện tiêu đề, bấm mới mở (`.card.fold`, `common/drill.js`).
12. **Popup dễ đọc:** nền đặc qua token `--pop-bg`, `--pop-card`, `--pop-ink2`, `--pop-ink3`, `--pop-line` (`app.css`), chữ phụ tương phản từ 4,5:1 (có test). Popup không dùng nền kính mờ.
13. **Thứ tự cửa hàng SUNDAY:** mọi danh sách, chip, cột bảng, biểu đồ xếp theo doanh thu giảm dần của kỳ (hoặc ngày) đang xem; danh sách có số riêng (popup so sánh) xếp theo số đó. Bằng nhau thì Online, Offline, Ký gửi. Dùng `V.CH_ORDER`, `V.rank`, `SD.total.ranked()`; không lặp `[0,1,2]`.

Cơ sở: hướng dẫn bottom sheet và progressive disclosure của Nielsen Norman Group, Apple HIG (vùng chạm 44 pt), Material (chip). Các con số 15 mục và 1100 px là quyết định của dự án.

## Thẻ KPI

| Component | Dùng khi | Cách gọi | Biến thể | Class | Trang đang dùng |
|---|---|---|---|---|---|
| `V.kpiGrid` | Hàng thẻ KPI | `V.kpiGrid(style, ...thẻ)` | số cột theo số thẻ; dưới 1250 px 3–4 cột, dưới 900 px 2 cột | `.grid.kpis`, `--cols`, `--cols-s` | mọi trang có KPI, cửa sổ sản phẩm |
| `V.kpi` | Một thẻ số | `V.kpi({ title, value, unit, sub, delta, cmpText, hero, spark, invert, onClick })` | `hero` thẻ màu; `onClick` thẻ bấm được (class `click`, dùng được bằng bàn phím) | `.card.kpi` | trong `V.kpiGrid` và các hàng ba thẻ |
| `SD.drill.kpi` (`common/drill.js`, `css/drill.css`) | Thẻ số bấm xem chi tiết, dùng thay `V.kpi` trên dashboard | `SD.drill.kpi(o, () => ({ full, note, sections, actions }))`; mục dựng bằng `SD.drill.split / list / hours`; phép gộp ở `common/drill-model.js` (có test); nội dung từng dashboard ở `*/drill.js`, `*/drill-day.js` | popup theo đúng bộ lọc và mốc so sánh của trang | dùng class của `U.modal`, `U.sheet.table` | bốn dashboard, cả hai tab |
| `reports(lay)` trong `build` của `SD.drill.kpi` | Popup chép lại biểu đồ và bảng của trang, lọc theo con số; khi có thì popup chỉ giữ bảng tách đầu tiên | Trang khai hàm dựng khối báo cáo một chỗ, gọi cho cả trang và popup (`SD.vc.page(hộp)`); bấm sang ngày khác thì `SD.drill.closeAll()`; `U.destroyCharts` giữ biểu đồ trong popup đang mở | Bốn dashboard, cả hai tab |
| `SD.drill.split` | Bảng tách trong popup theo nguồn/kênh; có mốc so thì hiện thành khối so sánh | `split(tiêu đề, rows, { name, label, fmt, baseName, curName, perDay, lyName })` | Mọi popup thẻ số |
| `SD.drillCompare` (`common/drill-compare.js`, `css/drill.css`) | Mỗi nguồn một khối: % và số chênh, hai thanh ghi rõ ngày, cùng kỳ năm trước | Không gọi trực tiếp, `split` tự dùng | Mọi popup thẻ số |
| `SD.sameDays` (`common/same-days.js`) | Tháng đang xem chưa hết thì so cùng số ngày, bỏ ngày chưa hết; số trên thẻ vẫn là cả tháng | `of(S, thángXem, thángSo, { sd, mo })` trả dữ liệu đã cắt và nhãn; `null` thì so như cũ | Tổng quan chung, SUNDAY, moments |

## Bảng và popup sửa

| Tên | Dùng khi | Cách gọi | Nơi đang dùng |
|---|---|---|---|
| biến thể: cột tiền thu về | Cột số có nhãn "Doanh thu…" hoặc "Tổng thanh toán…" tự in đậm, màu chuỗi (SUNDAY xanh dương, moments cam), cả dòng tổng | không cần khai báo | mọi trang dùng `U.dataTable` (`td.rev`, `.c-sd`, `.c-mo`) |
| `U.dataTable` (`ui-table.js`) | Mọi bảng: sắp xếp, tìm, phân trang, CSV; `onRow` mở chi tiết; `state` giữ từ khóa, bộ lọc, thứ tự, trang, chỗ cuộn; chữ dài quá 30 ký tự ở ô không `wrap` tự cắt bằng `.clip`, rê chuột thấy đủ | `U.dataTable({ rows, cols, …, onRow, openKey, state, id })`; có `openKey` thì chỉ link ở cột đó mở chi tiết | mọi trang |
| biến thể: bảng báo cáo | Bảng không phải `sheet`: cuộn trong khung, quá 50 dòng mới sang trang (`pageSize` nhỏ hơn 50 bị nâng lên 50). `footer: false` khi cộng tổng vô nghĩa; cột `sum: false` thì không cộng | không cần khai báo | mọi bảng báo cáo, popup |
| biến thể: tìm và lọc cột tự động (`ui-table-quick.js`) | Bảng báo cáo từ 8 dòng, chưa khai `filter`: tự có ô "Tìm…" (mọi cột chữ, số, ngày) và nút "Lọc cột" (ô lọc mặc định hiện; bấm nút để ẩn, ẩn thì bỏ lọc). Từ khóa, ô lọc, thứ tự và chỗ cuộn được nhớ theo tên bảng (tên bỏ ngày tháng) nên đổi ngày không mất. Cột phần trăm gõ số phần trăm. Cột biểu đồ, cơ cấu không lọc | tự bật; tắt bằng `quick: false` | mọi bảng báo cáo |
| `U.columns` (`common/columns.js`) | Dời (kéo tiêu đề hoặc mũi tên), co kéo, ẩn hiện cột; nhớ theo từng bảng trên máy (`sd_cols`) | tự có trong `U.dataTable`; nút "Cột": `grid.columns(nút)` | mọi bảng `U.dataTable` |
| `U.editCell` (`common/cell-edit.js`) | Sửa ngay trong ô (chữ, danh sách, ngày); Enter/bấm ra ngoài lưu, Esc bỏ | `cols[].edit = { type, label, value, options, can, save }`; khai báo ở `orders/cells.js`, `products/cells.js` | Đơn hàng, Sản phẩm |
| Điều khiển trình duyệt (`assets/css/controls.css`) | Ô chọn, ô tích, ô tròn, ô số, ô tìm theo token theme | chỉ cần `class="sel"` cho ô chọn | mọi trang |
| biến thể: lọc theo cột | Ô lọc dưới tiêu đề cột | `cols[].filter: 'text' \| 'num' \| 'date' \| [[giá trị, nhãn]]` | Sản phẩm, Đơn hàng |
| biến thể: chọn dòng | Ô chọn từng dòng và chọn tất cả dòng đang lọc | `selected: Set`, `rowId`, `onSelect` | Sản phẩm |
| `SD.dailyEdits.apply`, `.diff`, `.lineOf` | Áp chỉnh sửa lên đơn, tính phần khác so với file (`daily-edits.js`) | `apply(orders, edits)`, `diff(đơnFile, đơnMuốnCó)` | mọi trang Doanh số Online |

## Hàng hóa và kho trên Drive

| Tên | Dùng khi | Cách gọi | Nơi đang dùng |
|---|---|---|---|
| `SD.cloudStore.store(tên)` (`cloud-store.js`) | Đọc, ghi bản ghi trên Drive; chỉ gửi bản ghi thay đổi; `inverse` để hoàn tác. Bản ghi xóa có dấu `gone:<id>` (`removal(ids, mark, now)`), đọc ra ở `doc.gone`, không nằm trong `doc.items` | `pull()`, `save({ id: bản ghi \| null }, { backup: true }?)` (backup: máy chủ giữ bản cũ trước khi ghi), `cached()` | Sản phẩm |
| `SD.live.watch` (`live.js`) | Trang cần thấy thay đổi của máy khác: 4 giây hỏi Drive một lần, hoãn khi đang gõ hoặc mở popup | `watch(tệp, khung trang, khi đổi)` | Hàng hóa, Doanh số Online |
| `SD.daily.watch`, `.syncNote` (`daily-sync.js`) | Đồng bộ đơn với Drive: sau mỗi lần lưu, khi mở trang, khi Drive đổi | `watch(khung trang, vẽ lại)` | Doanh số Online |
| `SD.products.section` (`products/page.js`) | Danh sách hàng hóa kèm số bán gộp mọi kênh (không có lọc Kênh) | `section({ host, may })` rồi `setSales(dòng đơn)`; `may`: `{ edit, export, cost }` | Doanh số Online · Sản phẩm |
| `SD.products` (`products/model.js`) | Sinh biến thể màu/size, nhân bản, kiểm tra trùng mã | `genVariants`, `duplicate`, `validate` | Sản phẩm |
| `SD.products.form` (`products/form.js`) | Popup thêm, sửa, nhân bản | `form({ title, product, items, readOnly, onSave })` | Sản phẩm |
| `U.modal` (`guard`) | Hỏi trước khi đóng popup đang sửa dở (X, Esc, bấm ra ngoài) | `U.modal(title, body, { guard })` | Popup sản phẩm |

## Khối trang nhập file

Định nghĩa trong `assets/js/ui-import.js`. Trang nhập xếp theo thứ tự: ô thả file, nút ghi (`V.applyBar`), xem trước, hướng dẫn và tình trạng, lưới tháng, nhật ký, dữ liệu trên máy. Nút ghi đứng trên bản xem trước để khỏi kéo xuống. Chọn file xong chưa ghi, phải bấm "Ghi vào hệ thống".

| Component | Dùng khi | Cách gọi | Class | Trang đang dùng |
|---|---|---|---|---|
| `V.stepsCard` | Thẻ hướng dẫn đánh số | `V.stepsCard(tiêu đề, [câu])` | `.ins` | Dữ liệu & Import, Nhập đơn hàng |
| `V.statusCard` | Thẻ tình trạng dữ liệu | `V.statusCard(chú thích, [[nhãn, giá trị]])` | `.diff` | như trên |
| `V.dropzone` | Ô kéo thả hoặc bấm chọn file | `V.dropzone(tiêu đề, chú thích, onFiles)` | `.drop`, `.drop.over` | như trên |
| `V.fileCard` | Xem trước một file, chọn ghi hay bỏ qua | `V.fileCard({ title, pill, file, include, onToggle }, ...con)` | `.card`, `.pill`, `.chip` | như trên |
| `V.diffTable` | So "đang có" với bản mới | `V.diffTable(nhãn cột mới, [[nhãn, cũ, mới, thay đổi]])` | `.diff` | như trên |
| `V.issues` | Danh sách cảnh báo của file | `V.issues([{ level, text }])` | `.iss` | như trên |
| `V.applyBar` | Nút ghi và hủy | `V.applyBar(số file, onApply, onCancel)` | `.btn.pri` | như trên |
| `V.doneBanner` | Báo đã ghi xong | `V.doneBanner([câu], thêm?)` | `.banner.ok` | như trên |
| `V.monthGrid` | Lưới tháng đã có dữ liệu | `V.monthGrid(tiêu đề, chú thích, năm, cell)` | `.mgrid`, `.mcell` | như trên |

## Hàm và hằng số dùng chung

| Tên | Dùng khi | Cách gọi | Nơi đang dùng |
|---|---|---|---|
| `V.ST_ORDER`, `V.ST_COL`, `V.NEED` | Thứ tự, màu, nhóm "cần nhập" của trạng thái tồn | hằng số; `V.NEED` là các trạng thái cần nhập | Tồn kho, Báo cáo tồn kho, cửa sổ tìm kiếm |
| `V.stTag` | Nhãn trạng thái tồn | `V.stTag(status)` | Tồn kho, Báo cáo tồn kho |
| `V.BUCKETS`, `V.bucketOf`, `V.coverTxt` | Mức "đủ bán" theo số ngày | `V.BUCKETS` là `[khóa, nhãn, màu]` | Tồn kho, Báo cáo tồn kho |
| `V.gName` | Tên nhóm hàng, có giá trị thay khi trống | `V.gName(p)` | Tồn kho, Báo cáo tồn kho |
| `V.MON`, `V.YCOL`, `V.mval` | Nhãn tháng, màu năm, lấy số theo chỉ số | | Xu hướng & mùa vụ (SUNDAY, moments) |
| `V.heatBg`, `V.heatHead`, `V.heatAgg` | Bảng nhiệt tháng × năm | `V.heatBg(max)(v)`, `V.heatHead(metric)`, `V.heatAgg(metric)(list)` | Xu hướng & mùa vụ (SUNDAY, moments) |
| `V.yearChart` | Đường so sánh các năm | `V.yearChart(datasets, mt)`, `mt` là `[tên, định dạng, định dạng trục]` | Xu hướng & mùa vụ (SUNDAY, moments) |
| `V.movers` | Chia tăng, giảm, mới bán, ngừng bán | `V.movers(list)` với `a`, `b`, `d` | Biến động (SUNDAY, moments) |
| `V.hasItems` | Ngày moments có chi tiết món | `V.hasItems(day)` | moments và trang con |
| `C.addDays`, `C.dIM` | Cộng ngày, số ngày trong tháng (`calc.js`) | `C.addDays('YYYY-MM-DD', n)`, `C.dIM('YYYY-MM')` | tính toán, moments, Tổng quan chung |
| `U.dateVN`, `U.dateS`, `U.dtVN` (`util.js`), `SD.dayWord` (`common/day-word.js`, có test) | Mọi chỗ hiện ngày: kèm "Hôm qua, Hôm nay, Ngày mai" hoặc thứ. `U.datePlain` chỉ cho ô gõ tay đọc lại và chỗ đã có cột "Thứ" | `U.dateVN(iso)` → "Thứ 5, 24/12/26"; `U.dateS(iso)` → "T5 24/12" | mọi trang |

## Bàn phím, popup, vùng chạm (`common/a11y.js`)

- `SD.press`: gắn vào phần tử có `onclick` mà không phải button, a, input (`h('div', Object.assign({...}, SD.press))`). Cho Tab tới được, Enter hoặc phím cách là bấm. Thêm `role: 'button'` và `aria-expanded`, `aria-pressed` khi đúng nghĩa; ô tiêu đề bảng không đặt role.
- `SD.dialog(mask, title)`: `U.modal` đã gọi sẵn (role, aria, nhận focus, đóng thì trả focus). Popup mới đi qua `U.modal`.
- Tab đi vòng trong popup trên cùng; Esc đóng menu trượt. Bảng lọc trên điện thoại đóng được bằng Back và Esc (`common/filter-panel.js`).
- Chữ trắng trên `--grad` có `text-shadow`; thêm chỗ mới thì thêm vào cuối `app.css`. Màn cảm ứng nới vùng chạm ở cùng chỗ.

## Đọc file Excel (`common/excel.js`)

- Thư viện nặng nên không nạp sẵn. Trang nào đọc file: `await SD.excel()` rồi mới dùng, không gọi thẳng `XLSX`.

## Ghi dữ liệu dùng chung (chống đè, chống mất)

- Popup và ô sửa trên bảng chụp `seen` (bản đang nhìn) lúc mở rồi truyền vào `commit`: chỉ ô mình đổi mới đè. Đơn: `SD.orders.actions.commit(data, changes, seen)`. Hàng hóa, khách: `{ base: SD.cloudStore.inverse(seen, changes) }`.
- Lần lưu sau xếp hàng chờ lần trước; lưu lỗi thì mở lại popup với nội dung đã gõ (`C.form({ draft })`, `M.form`).
- Doanh thu, tồn kho: `cloud.js` (`SD.cloud`); nhập mà chưa đẩy được thì giữ cờ `unpushed` và tự đẩy lại.
- Đăng xuất, đổi người, mã hết hiệu lực: `SD.session.pending()` hỏi trước khi bỏ đơn chưa gửi; `SD.session.expire()` dọn bản lưu.
- CSV: `U.toCsv` thêm `'` trước chữ mở đầu `= + - @` để Excel không chạy như công thức.

## Chưa ghi

`V.card`, `V.banner`, `U.dataTable`, `U.chart`, `U.modal`, `U.toast`, `U.multiPicker` đã dùng chung từ trước, sẽ ghi khi làm đến họ tương ứng.

## Bảng quản lý kiểu mshopkeeper (Sản phẩm, Đơn hàng)

| Component | Dùng khi | Cách gọi | Trang dùng |
|---|---|---|---|
| `U.toolbar` (`ui-sheet.js`) | Thanh công cụ trên bảng; nút theo ngữ cảnh (chưa chọn: Thêm mới, Xóa, Nạp, Nhập khẩu, Xuất khẩu; chọn 1: thêm Nhân bản, Sửa). Xóa luôn hiện, chưa tích dòng thì nhắc. "Nhập khẩu" chỉ hiện khi truyền `import` | `U.toolbar({ readOnly, add, copy, edit, remove, reload, import, export })` rồi `set(số dòng chọn)` | Sản phẩm, Đơn hàng |
| `U.dataTable` với `sheet: true` | Bảng kẻ ô, lọc từng cột (`filter: 'text' \| 'num' \| 'date' \| [[giá trị, nhãn]]`), phân trang đủ nút | `exportCsv()` cho nút Xuất khẩu | Sản phẩm, Đơn hàng |
| `U.formRow` | Dòng nhập "nhãn bên trái" trong popup | `U.formRow(nhãn, ô, bắt buộc)` | popup sản phẩm, popup đơn hàng |
| `SD.products.variantEditor` | Ô Màu sắc, Size và bảng biến thể | `variantEditor({ p, readOnly, touch })` | popup sản phẩm |
| `SD.products.importDialog` | Nhập khẩu hàng hóa từ Excel (nút trên thanh công cụ, ẩn với vai chỉ xem); hàng đã xóa trên web không được dựng lại trừ khi tích "Nhập lại" | `importDialog({ items(), commit(changes, câu báo) })` | Sản phẩm |
| `SD.products.openXlsx`, `SD.products.readSheet` | Mở file Excel mã hóa bằng khóa mặc định (mshopkeeper xuất kiểu này); file đặt mật khẩu riêng trả `null` | `openXlsx(XLSX, bytes)`, `readSheet(XLSX, file)` trả các dòng của sheet đầu | popup Nhập khẩu hàng hóa, khách hàng |
| `SD.products.importer` | Nhận cột, gộp mã biến thể, trộn với danh sách (có test) | `guess`, `readRows`, `group` (`import-model.js`); `plan(items, hàng, lúc, choices)` (`import-merge.js`): ô sửa trên web không bị đè, mốc file ở `product.file`, trả thêm `conflicts` | Sản phẩm |
| `SD.orders.section` | Danh sách đơn hàng | `section({ may, redraw })` rồi `setKeys(Set khóa đơn)`; `may`: `{ add, edit, remove, export, import, pii }` | Doanh số Online · Đơn hàng |
| `SD.orders.tags` (`orders/tags-model.js`, `orders/tags.js`) | Tag theo dõi đơn: ô trong bảng, popup gắn, tạo, sửa chữ và màu, xóa (có test) | `cell(tags, mở)`, `popup({ row, edits, write, noun, title })`, `chip(tag)`; dữ liệu ở `store.edits` khóa `tag:` và `tags:`; class `.otag`, `.otags`, `.swatch` | Đơn hàng; khách hàng (tag riêng trong `customers.json`) |
| `SD.orders.discount` (`orders/discount.js`), `SD.orders.lineDiscount` / `voucherDiscount` (`orders/form-discount.js`) | Phân loại giảm giá: Giảm %, Giảm tiền, Mua nhiều ưu đãi, Tặng kèm, Giảm phí giao; đơn từ file thì đoán (có test) | `names(đơn)`, `lineKind(dòng)`, `voucherKind(đơn)`; lưu `dk` (dòng), `vk`, `shipOff` (đơn); `shipOff` chỉ ghi nhận, không trừ vào tổng | popup, phiếu, cột và bộ lọc Đơn hàng |
| `SD.orders.tags.popup` | Gắn, tạo, sửa, xóa tag; cùng một popup cho cột Tag, phiếu hóa đơn và popup sửa đơn (`draft`: chỉ ghi khi lưu đơn) | `T.popup({ row, edits, write, draft })`, ô hiển thị `T.cell(tags, onOpen)` | Đơn hàng |
| `SD.orders.customer` + `SD.orders.customerField` | Phân loại khách theo SĐT (Khách mới, Khách cũ, Khách Shopee); ô chọn tay + nút Kiểm tra | `classifier(rows)(đơn)`, `check(rows, đơn)`; lưu tay ở `ck` | Đơn hàng: cột, lọc, phiếu, popup sửa, popup danh sách |
| `SD.orders.invoice` | Phiếu "Chi tiết hóa đơn" | `invoice(dòng, { canExport, onEdit, onCopy, onRemove, onRevert })`, nút chỉ hiện khi truyền hàm | Đơn hàng, popup danh sách đơn |
| `SD.orders.reimport` (`orders/reimport.js`) | Nhập lại file đơn: phần sửa bám đúng dòng, liệt kê ô đã sửa mà file ghi khác (tiền, số lượng, trạng thái mặc định theo file; người nhận, ghi chú giữ web), báo dòng mất và đơn trùng; `masterEdits(trước, sau)` cho câu nhắc khi sửa đơn (có test) | `reconcile(đơn cũ, đơn mới, edits, choices)` → `{ edits, conflicts, lost, dups }` | Nhập đơn hàng |
| `SD.orders.reimportNotes` (`orders/reimport-card.js`) | Cảnh báo và bảng lệch dưới màn xem trước đơn | `reimportNotes(kết quả, take, trạng thái bảng)` → danh sách nút | Nhập đơn hàng |
| `SD.orders.warnMaster` (`orders/reimport-card.js`) | Toast nhắc khi sửa trên web ô của phần mềm bán hàng | `warnMaster(store, khóa, đơn trước, đơn sau)` | Đơn hàng (sửa trong ô, popup sửa) |
| `SD.conflictCard` (`common/conflicts.js`) | Bảng "đã sửa trên web, file ghi khác", mặc định giữ web, chỗ có `def` thì mặc định lấy file | `conflictCard({ list, take, state, label })`; không có gì thì `null` | Nhập đơn hàng, nhập khẩu hàng hóa, nhập khẩu khách hàng |
| `SD.orders.form` | Thêm, sửa, nhân bản đơn | `form({ title, order, catalog, sold, channels, statuses, warn, onSave })`, `warn` thêm vào câu xác nhận | Đơn hàng |
| `SD.orders.listPopup` (`orders/list-popup.js`) | Bấm một dòng báo cáo, xem các đơn trong dòng đó (chỉ xem) | `listPopup({ title, rows, may })` | mọi bảng trên Doanh số Online · Tổng quan |
| `SD.orders.analysis` (`orders/analysis.js`) | Số liệu gom nhóm: số đơn, SL, giảm giá, % giảm giá, % khách mới/cũ (có test) | `measure(dòng, kindOf)`, `group(dòng, keyFn, kindOf)`, `top`, `byWeekday` | Doanh số Online · Tổng quan |
| `SD.orders.analysis.cards` (`orders/analysis-cards.js`) | Bảng theo ngày, kênh, phân loại khách, thứ, top khách, top sản phẩm, khuyến mại; vai không được xem người nhận thì ẩn phần khách | `cards({ list, may, csv, open, gap })` | Doanh số Online · Tổng quan |
| `SD.customers` (`customers/model.js`) | Hồ sơ khách và chỉ số tính từ đơn, khóa là số điện thoại (có test). Chỉ lưu thứ nhập tay vào `customers.json` | `build(đơn, bản ghi, hôm nay)`, `metrics`, `topGoods`, `record`, `validate` | Khách hàng |
| `C.readImport`, `C.importPlan` (`customers/import.js`), `C.importDialog` (`customers/import-dialog.js`) | Nhập file danh mục khách: chỉ khách đã có đơn, không đè chỗ sửa tay (`profile.file`), ghép địa chỉ với phường, quận, tỉnh (có test); hồ sơ đã xóa trên web không được dựng lại trừ khi tích "Nhập lại" | `importDialog({ plan(parsed, choices), commit })`; chỉ vai xóa được hồ sơ có nút "Nhập khẩu" | Khách hàng |
| `C.savedAddresses(sđt)` (`customers/page.js`) | Địa chỉ trong hồ sơ khách, dùng khi đơn không ghi địa chỉ | trả `Promise<string[]>` | phiếu "Chi tiết hóa đơn" |
| `SD.views['d-customers']` (`customers/page.js`) | Danh sách khách | route `d-customers`; quyền `SD.perms.customersOf` | Doanh số Online · Khách hàng |
| `SD.customers.detail` (`customers/detail.js`) | Popup 360°: hồ sơ, KPI, tab đơn hàng, hàng hay mua, ghi chú, nhật ký (giai đoạn 2); class `.c360`, `.cinfo`, `.cmain` | `detail(khách, { canExport, onEdit, onRemove })` | Khách hàng |
| `SD.customers.form` (`customers/form.js`) | Thêm, sửa hồ sơ khách; địa chỉ và trường tự thêm bỏ được, có Hoàn tác; class `.clist`, `.crow`, `.cnote` | `form({ customer, taken, sources, labels, tags, onSave })` | Khách hàng |
| `SD.orders.options` (`orders/options.js`) | Gợi ý khách, số điện thoại, mã hàng từ dữ liệu đã có (có test) | `distinct`, `skuMap`, `customers`, `phones` | popup đơn hàng |
| `SD.daily.orderRows` | Gộp đơn đã áp chỉnh sửa thành mỗi đơn một dòng | `orderRows(đơn)` | Đơn hàng |
| `V.dateInput` (`views-common.js`) | Mọi ô ngày, luôn hiện dd/mm/yy; `attrs.clearable` cho xóa ngày | `V.dateInput(giá trị, onPick, attrs)` | bộ lọc chung, lọc cột bảng, popup đơn hàng, Dữ liệu, moments |
| `U.btn` | Nút `.btn` có icon trong popup | `U.btn(icon, nhãn, onclick, 'pri' \| 'danger')` | popup hàng hóa, popup đơn, hóa đơn |
| `U.editModal` | Popup nhập liệu, hỏi trước khi bỏ nội dung đang sửa | `const m = U.editModal(tiêu đề)`; `m.touch()`, `m.open(body)`, `m.close()`, `m.leave` | popup hàng hóa, popup đơn |
| `U.saveFoot` | Chân popup: Lưu, Lưu và nhân bản, Lưu và thêm mới, Hủy bỏ | `U.saveFoot({ readOnly, single, save(kiểu), leave })`; `single`: chỉ Lưu và Hủy bỏ | popup hàng hóa, popup đơn, popup tài khoản |
| `U.sheet.table` | Bảng kẻ ô tĩnh hoặc có ô nhập (biến thể `vt`) | `U.sheet.table([[nhãn, là số]], hàng, hàng tổng, class)` | hóa đơn, popup đơn, biến thể |
| `U.numOr` | Đọc ô số, bỏ trống là chưa hợp lệ | `U.numOr(chuỗi)` | popup hàng hóa, popup đơn |
| `U.undoStack` (`ui-sheet.js`) | Hoàn tác thứ vừa bỏ trong popup chưa lưu (dòng hàng, màu, size, biến thể) | `U.undoStack()` → `{ el, push(câu, lấyLại), clear() }` | Popup đơn hàng, hàng hóa |
| `V.undoBanner` | Báo việc vừa làm kèm Hoàn tác | `V.undoBanner([câu], onUndo)` | Sản phẩm, Đơn hàng, Nhập đơn hàng |
| `SD.barValues` (`common/bar-values.js`) | Số nhỏ trên đỉnh cột; cột chồng ghi tổng, cột ngang ghi đầu thanh; hẹp thì xoay dọc hoặc ẩn; số xoay dọc thì tự chừa thêm lề trên | `U.chart` tự gắn; tắt: `options.plugins.barValues = false` | màu theo `--ink2` | mọi biểu đồ cột |
| `SD.compare` (`common/compare.js`) | So với kỳ trước: chọn kỳ (`prevRange`), ngày cuối đem so (`fullEnd`: bỏ hôm nay và ngày nhập file cuối, Doanh số Online dùng), dãy theo ngày (`series`), cột bảng Δ, thanh chia phần, biểu đồ nhỏ | `deltaCol(k, nhãn, dòng → %)`, `sparkCol(nhãn, dòng → dãy)`, `mixCol(nhãn, dòng → phần)`, `mixBar([{ name, value, color }])`; ô KPI dùng `V.kpi({ delta, cmpText, spark })` | `.dl`, `.bar`, `.spark` | Doanh số Online, Marketing, Khách hàng, moments; `V.chBar` gọi `mixBar` |
| Quy tắc biểu đồ nhỏ | `% so kỳ` đặt ở mọi ô có kỳ để so. Biểu đồ nhỏ chỉ khi: không trùng biểu đồ lớn trên trang, đường giúp đánh giá được, các dòng trong bảng khác hình nhau | `V.kpi({ spark })` để trống nếu không đạt | | | mọi trang |
| `V.sparkCol(S, dòng → mã cha, over)` (`views-common.js`) | Cột doanh thu 12 tháng theo mã cha trong bảng tồn kho, biến động, tìm kiếm | `over` ghi đè bộ lọc của `V.sparkMap` (`{ cm, groups }`) | cột `nosort`, không xuất CSV | `.spark` | Tồn kho, Báo cáo tồn kho, Biến động, Nhóm hàng, Tìm sản phẩm |
| `SD.momentsTrend(j, dayOf)` (`moments/trend.js`) | Biểu đồ nhỏ trên ô và cột so kỳ của bảng moments | `spark(ngày, ngày → số, màu)`, `days(cuối, n)`, `itemCols(cuối, món kỳ trước)`, `dayCols()` | dùng `SD.compare` | `.dl`, `.spark` | moments |
| `SD.customers.kpis`, `trendCols` (`customers/kpis.js`) | Bốn ô đầu trang Khách hàng so tháng trước; cột chi 90 ngày và 12 tháng | `kpis(data, orders, items, today)`, `trendCols(today)` | dùng `SD.compare`, `C.buildAt`, `C.trend` | `.kpi`, `.spark` | Khách hàng |
| `SD.orders.actions` | Dữ liệu đổi thế nào ở từng hành động đơn (có test) | `saveChanges`, `removeChanges`, `commit` | Đơn hàng |
| `SD.invoiceList` (`orders/invoice-list.js`, `invoice-card.js`) | Bảng kê hóa đơn mshopkeeper: điền phí giao vào "Thu khác" và ngày hóa đơn (có test) | `read`, `plan`, `apply`, `card` | Nhập đơn hàng |

## Tài khoản và khung trang

| Component | Dùng khi | Cách gọi | Nơi đang dùng |
|---|---|---|---|
| `SD.perms` (`accounts/perms.js`) | Quyền theo vai (web chỉ ẩn; máy chủ `apps-script/Rules.gs` mới chặn) | `of(vai, quyền máy chủ gửi)`, `canSee`, `menu`, `home` | toàn web |
| `SD.accounts` (`accounts/api.js`) | Đăng nhập bằng ID, danh sách và lưu tài khoản (có test) | `login`, `loginCode`, `list`, `save` | màn đăng nhập, trang Tài khoản |
| `SD.session` (`accounts/session.js`) | Vào, ra, đổi người thì xóa bản lưu trên máy (có test) | `signIn`, `signOut`, `apply` | màn đăng nhập, menu, `app.js` |
| `SD.views.gate` (`accounts/gate.js`) | Màn đăng nhập: ID và mật khẩu, hoặc mã Authenticator | `gate(S)` | khi chưa đăng nhập |
| `SD.views.accounts`, `SD.accounts.form` (`accounts/page.js`, `form.js`) | Thêm, sửa, khóa tài khoản (không xóa) | route `accounts`, `form({ account, onSave })`; một tài khoản chọn nhiều vai (`V.toggle`, `SD.perms.toggleRole`), quyền gộp lại | Quản lý |
| Cột ghim (`ui-table.js`, class `.stick`) | Mọi `U.dataTable`: cột `openKey`, không có thì cột chữ đầu tiên (bỏ qua #, hạng, tình trạng, mức), đứng lại ở mép trái khi kéo ngang; chỉ đổi nền khi `.tw` có `.scx` | tự động, không cần khai báo | `.stick`, `.tw.scx` | mọi trang có bảng |
| `SD.momAuto` (`moments/auto.js`, có test) | Đang xem trang có số moments thì 5 phút đọc lại file Drive, có số mới thì vẽ lại giữ chỗ cuộn | tự chạy từ `app.js` | không có giao diện | Tổng quan chung, moments |
| `SD.freshness.badge` (`shell/freshness.js`, có test) | Nhãn "nguồn đến ngày nào · cập nhật lúc nào" trên thanh tiêu đề, theo nguồn số của trang; tự vẽ lại khi nội dung trang đổi | `badge(S, route.id)` trả `{ el, watch(content) }`; thêm trang mới dùng nguồn khác thì sửa `sources` | `.fresh` | mọi trang trừ Tài khoản |
| `SD.sideToggle`, `SD.sideGrip`, `SD.sideFit` (`shell/side-size.js`, có test) | Máy tính trên 1100 px: kéo tay nắm mép phải menu để đổi rộng (210–380 px, bấm đúp về 248), nút « » thu thành cột biểu tượng 72 px; nhớ theo máy (`bcn_side`) | trong `sidebar` và `app.js`; token `--side-w`, class `.side-mini` | mọi trang |
| `SD.sidebar`, `SD.sidebarPlain` (`shell/sidebar.js`) | Menu trái theo quyền, tên người đăng nhập, Đăng xuất; bấm lại mục đang mở thì tải lại trang (bộ lọc về mặc định), còn `.undo-btn` hoặc `.applybar` thì phải bấm hai lần | `sidebar(S)` | mọi trang |
| `SD.ROUTES`, `SD.icon` (`shell/routes.js`), `SD.checkVersion` (`shell/version.js`) | Danh sách trang, icon menu, báo có bản mới | | `app.js`, menu |

Popup chồng nhau: Esc chỉ đóng popup trên cùng (`U.modal`). Nút trên `U.toolbar` chỉ hiện khi truyền hàm xử lý.

Token mới (`assets/css/manage.css`): `--bar`, `--bar-ink`, `--bar-hover`, `--radius-xs`.

Test: `node --test tests/*.test.mjs` (dữ liệu giả).

Xác nhận trong popup: việc xóa hoặc xuất từ popup phải hỏi. Thêm dòng, gõ ô trong bản nháp thì không hỏi; "Hủy bỏ" lấy lại bản đã lưu.


## Marketing (Doanh số Online)

| Tên | Dùng khi | Cách gọi | Nơi đang dùng |
|---|---|---|---|
| `SD.views['d-marketing']`, `['d-marketing-day']` (`marketing/page.js`) | Tải số, bộ lọc, chọn tab. Theo kỳ: ô Kỳ (tháng), So với (tháng trước, cùng kỳ năm trước), Khối; Theo ngày dùng `V.dayCard` | route `d-marketing` (`dayView`); quyền: Quản lý, Marketing, Chỉ xem | Doanh số Online · Marketing |
| `SD.marketing.monthView` (`marketing/month.js`) | Theo kỳ: kết luận, bốn số (bán được, tiền quảng cáo, quảng cáo trên 100đ bán, giá một tin nhắn), biểu đồ, số chi tiết khép | gọi từ `page.js` | Marketing |
| `SD.marketing.charts` (`marketing/month-charts.js`) | Doanh thu cộng dồn so mục tiêu; hai chỉ số quảng cáo theo tuần; lịch nhiệt giá tin nhắn; 12 tháng so cùng kỳ. Mỗi biểu đồ một trục | `cumulative`, `weekly`, `priceHeat`, `year`; class `.mkt-two`, `.mkt-legend` (`marketing.css`) | Marketing |
| `SD.marketing.monthTables` (`marketing/month-tables.js`) | Biểu đồ doanh thu và chi theo ngày, bảng chỉ số theo ngày, bảng chiến dịch | `monthTables({doc, view, month, block, before, range, vs})` | Marketing |
| `SD.marketing.insight` (`marketing/insight.js`, có test) | Ngày đủ số, chấm giá tin nhắn (ngưỡng `PRICE`), gộp ngày và tuần, doanh thu cộng dồn, câu kết luận. Giá tin nhắn không tính chiến dịch Shopee. Không chấm một ngày theo doanh thu (đơn Facebook ghi theo ngày nhập) | `fullDay`, `daily`, `weeks`, `cumulative`, `verdict`, `priceState`; class `.mkt-verdict` | Marketing |
| `SD.marketing` (`marketing/model.js`) | Gộp quảng cáo với đơn theo ngày, khối, chiến dịch (có test) | `build`, `campaigns`, `months` | Marketing |
| `SD.marketing.api` (`marketing/api.js`) | Đọc `marketing.json`, gọi kéo mới từ Meta; ghép số theo ngày của agency cũ (`history[tháng].days`) vào `days`, ngày đã có số Meta thì giữ (có test) | `cached`, `pull`, `sync`, `withOld` | Marketing |
| biến thể: bảng chỉ số × ngày | Bảng tĩnh cuộn ngang, ghim cột đầu | `U.sheet.table(cột, hàng, null, 'matrix')` | Marketing |
| `SD.marketing.monthly`, `historyCard` (`marketing/history.js`) | Lịch sử quảng cáo theo tháng: số cũ từ file báo cáo nối với số Meta, bảng so sánh doanh thu, chi phí, CIR (có test) | `monthly({history, days, lines, block, orderKeys, campBlock})`, `historyCard(rows)` | Marketing, Executive Ads Hub (tạm ẩn) |
| `SD.hub.report`, `months`, `endOf`, `light` (`hub/model.js`) | Doanh thu thuần, chi, MER, CIR theo tháng, so kỳ, đèn theo mục tiêu (có test) | `report({days, history, lines, targets, m, mode, noDouble, fee, orderKeys, campBlock})` | Marketing, Executive Ads Hub |
| `SD.hub.form` (`hub/form.js`) | Popup mục tiêu tháng: doanh thu, ngân sách, CIR trần, Shopee Ads, % thuế phí | `form({month, value, onSave})`; `onSave` trả `false` (lưu lỗi) thì popup mở lại, giữ số đã gõ | Executive Ads Hub |
| `SD.hub.kpis`, `channelCard`, `notes` (`hub/cards.js`) | Hàng thẻ Doanh thu, Chi, MER, CIR; bảng Theo kênh; lời nhắc thiếu số | `kpis(report, {mode, style})`, `channelCard(report)`, `notes(report, {problem, noDouble, mayEdit})` | Marketing (chỉ bảng Theo kênh), Executive Ads Hub (tạm ẩn) |
| `SD.hub.goals` (`hub/goals.js`) | Đọc, lưu kèm Hoàn tác mục tiêu tháng; nút Mục tiêu tháng | `goals.button(month, redraw)`, `goals.items()`, `goals.pull()`, `goals.save({ tháng: { khóa: giá trị \| null } }, câu, redraw)` (giữ khóa khác; `off`, `kg`, `onl`, `mo` là mục tiêu doanh thu chưa VAT của từng cửa hàng và moments; đủ 3 cửa hàng thì `sd` tự bằng tổng), `goals.log()` (mỗi lần lưu, sửa, bỏ, hoàn tác ghi một bản `log:<mã>`) | Marketing, Executive Ads Hub, thẻ và trang Mục tiêu |
| `U.tip(chữ, nhận xét)` (`common/tip.js`) | Chữ xanh, vàng, đỏ; rê chuột, chạm hoặc Tab tới thì hiện nhận xét và việc nên làm | `tip(chữ, {level, title, why, todo, rows, head, more, notes}, onOpen)`; `tipOn`, `tipAt`, `tipHide` cho phần tử và biểu đồ có sẵn; level `good`, `warn`, `bad`, `info`; có `onOpen` thì bấm mở popup; class `.tip`, `.tipbox` | Marketing (mọi bảng), bảng Theo kênh và Lịch sử |
| `SD.marketing.advice` (`marketing/advice.js`) | Luật nhận xét quảng cáo (không đụng DOM), ngưỡng ở hằng `T` | `ad`, `adCell`, `product`, `cir`, `price` | Marketing |
| `SD.vc.trendReport` (`common/trends.js`) | Xu hướng & mùa vụ: bản đồ nhiệt, so sánh năm, lũy kế, mùa vụ, thứ trong tuần, bảng từng tháng | `trendReport(root, {days hoặc months, metric, onMetric, note, count, countShort, perCount, gross, csv, extraCols, metrics, noteOf, guide})`. Có `days` thì thêm biểu đồ thứ trong tuần và xem từng ngày | Tổng quan chung, SUNDAY, moments, Doanh số Online |
| `SD.vc.monthHeat` (`common/month-heat.js`) | Bản đồ nhiệt tháng × năm, cột Cả năm và So với năm trước, dòng Tổng cộng | `monthHeat(ser, {metric, H, label, guide})` (`r` theo công tắc VAT, `gross` là số còn lại) với `H = V.trendHover(ser, …)`; dữ liệu Tổng quan chung lấy bằng `SD.total.monthSeries(S, {src, groups})` | Gọi từ `trendReport`; Tổng quan chung theo kỳ (dưới Cơ cấu theo nguồn) |
| `SD.vc.trendHover`, `trendGuide` (`common/trend-hover.js`), `SD.trendNotes` (`common/trend-notes.js`, có test) | Hộp rê chuột hoặc chạm trên ô nhiệt và đường theo tháng: so tháng trước, cùng kỳ, lũy kế, bình quân 12 tháng, lưu ý. Nút ⓘ Cách đọc trên từng thẻ | `trendHover(ser, {metric, noteOf, gross}).cell(ô, tháng)` hoặc `.chart('line' | 'cum')`; `trendGuide([câu])`; dùng hộp `.tipbox` | Gọi từ `trendReport` |
| `SD.total` (`total/model.js`) | Gộp doanh thu SUNDAY + moments theo tháng, so kỳ giữa hai nhóm tháng | `monthRow(S, m, {src, groups})`, `sumRows(rows)`, `daily(t, k, f)`, `change(cur, prev, k, f)` | Tổng quan chung và trang Xu hướng & mùa vụ của nó |
| `SD.sundayTables.cards` (`sunday/period-tables.js`, có test) | Hai bảng cuối trang SUNDAY › Theo kỳ, cùng kiểu moments: chi tiết mặt hàng theo mã cha (bung ra mã con), doanh thu từng ngày (bung ra mã cha rồi mã con) | `cards({ S, sales, f, cf, same, cmpText })` | | SUNDAY › Theo kỳ, popup chi tiết |
| `SD.soldPeriod.card` (`total/sold-period.js`, có test) | Bảng "Bán gì trong kỳ" ngay dưới bản đồ nhiệt: một bảng gộp mọi nguồn đang chọn, cột Chuỗi, SUNDAY gộp mã cha; lọc cửa hàng bằng ô Nguồn | `card(ctx)`, `dayChart(ctx)` (cột chồng theo ngày, đứng ngay trên bảng từng ngày, vẽ bằng `SD.tday.periodBars` ở `total/day-visual.js`, dùng chung cột với biểu đồ 30 ngày) và `dayCard(ctx)` (bảng bán hàng từng ngày ngay dưới, bung ra bằng `SD.tday.soldList`: mã cha rồi mã con), `ctx = { S, months, src, groups, label, total, delta, cmpText }`, vẽ bằng `SD.tday.itemTable` (`opt.head`, `opt.sub`) | | Tổng quan chung › Theo kỳ |
| `SD.total.shareCard` (`total/share-card.js`) | Thẻ tỷ trọng doanh thu kỳ đang chọn, mỗi chi nhánh một thanh, xếp từ lớn đến nhỏ; điện thoại thì thanh xuống dòng | `shareCard(tiêu đề, [{ name, value, color }])` | `.share`, `.share-row`, `.share-track`, `.share-val` (`app.css`) | Tổng quan chung (không hiện trong popup chi tiết) |
| `SD.total.sourceRow`, `sourceName`, `hasChan` (`total/filter.js`) | Hàng chip Nguồn và nút Nhóm hàng của Tổng quan chung | `sourceRow(S, { src, groups }, redraw, nútCuối)` | Tổng quan chung, Xu hướng & mùa vụ chung |
| `SD.target.suggest`, `pace`, `weekday` (`common/target-model.js`, có test) | Đề xuất mục tiêu tháng từ lịch sử (thử ngược 12 tháng), nhịp tháng, so cùng thứ; ngưỡng cảnh báo ở `LIMITS` | `suggest({"YYYY-MM": chưaVAT}, tháng)` | Thẻ và popup mục tiêu |
| `SD.target.series`, `progress`, `latest`, `momChecks` (`total/target-data.js`) | Lấy số cho mục tiêu từ SUNDAY và moments | `series(S, "sd" \| "off" \| "kg" \| "onl" \| "mo")` | Thẻ và popup mục tiêu |
| `SD.target.card` (`total/target-card.js`) | Thẻ Mục tiêu tháng và cảnh báo; ẩn nếu không có quyền trang `d-hub`, chỉ `manageData` được đặt | `card(S, [khóa nguồn], kế hoạch?)` (kế hoạch = `{name, value(nguồn, tháng)}` cho tháng chưa lưu) | Trang Mục tiêu (năm hiện tại), moments (tháng mới nhất) |
| `SD.total.goalLine`, `loadGoals` (`total/board.js`, class `.kgoal`, `.kbar`; `goalOf`, `goalBar` dùng cho cả bảng) | Tiến độ mục tiêu trong thẻ chỉ số (qua `extra` của `V.kpi`): thanh đã đạt, vạch nhịp, dự phóng, cần mỗi ngày | `goalLine(S, flt, tháng)(khóa 'all'/'sd'/'mo')`; chỉ khi xem một tháng, không lọc nhóm hàng, có quyền `d-hub` | Tổng quan chung › Theo kỳ, hàng thẻ chưa VAT |
| `SD.total.moreCols` (`total/compare-cols.js`) | Cột So cùng kỳ và Tiến độ mục tiêu của bảng Doanh thu theo kỳ, cùng số với thẻ chỉ số (`SD.total.goalOf`); có trong CSV | `moreCols({ S, flt, unit, rows, periodRow, monthsOf })` → `{ cols, head, csv }` | Tổng quan chung › Theo kỳ, popup chi tiết |
| `SD.target.form`, `explain` (`total/target-form.js`, `target-explain.js`) | Popup đặt mục tiêu có giải thích công thức và thử ngược | gọi từ thẻ; lưu lỗi (`onSave` trả `false`) thì mở lại, giữ số đã gõ | Thẻ mục tiêu |
| `SD.target.yearPlan`, `summary`, `grade`, `deriveSd`, `changeLog` (`common/target-year.js`, có test) | Đề xuất mục tiêu cả năm (nền 12 tháng, không thấp hơn nền; mỗi tháng tăng ít nhất nửa mức chung; 3 mức), đánh giá tiến độ, dòng nhật ký | `yearPlan(chuỗi, năm)`, `summary(12 tháng)`; hệ số ít nhất +0% · +10% · +20% (`FLOOR`), đà cao hơn thì theo đà, trần `CAP` | Trang Mục tiêu, `hub/goals.js` |
| Trang Mục tiêu (`total/target-page.js`, `target-year-view.js`, `target-report.js`, `target-visual.js`; route `total-target`) | Tổng quan chung › Mục tiêu: theo cửa hàng và moments, theo tháng và năm, lưu đề xuất, cách tính, nhật ký | `SD.target.yearView(…)`, `SD.target.report({ year, every, merge, log })`, `SD.target.visual({ year, parts, rows })` (so cùng tháng các năm trước, biểu đồ tròn, cột theo cửa hàng và quý, lũy kế, bản đồ nhiệt); `every[].ser` là chuỗi tháng thật, dùng cho bảng và biểu đồ so các năm | Route `total-target` |
| `.dl.near` (`manage.css`) | Đèn vàng, cùng họ với `.dl.up`, `.dl.down`, `.dl.flat` | | Executive Ads Hub |
| `SD.marketing.day.report`, `match`, `productName` (`marketing/day-model.js`) | Ghép bài quảng cáo với sản phẩm bán được theo 1, 3, 7 ngày (có test). Không gắn được đơn với bài | `report({ads, lines, day, len, block, orderKeys, tags, today, base})` (`base`: `avg7`, `prev`, `week`); `tags` là sản phẩm gắn tay, chi chia theo tỷ trọng; `needsTag(bài)` là bài cần gắn (bài mới hoặc chưa có sản phẩm) | Marketing › Theo ngày |
| `SD.marketing.tags` (`marketing/tags.js`) | Sản phẩm gắn tay cho bài quảng cáo kèm tỷ trọng: kho bản ghi `adtags`, Hoàn tác (phần tính có test) | `save(adId, parts, name, redraw)`, `items()`, `options(names)`, `problem(parts)`, `spread(parts)` | Popup bài quảng cáo |
| `SD.marketing.adPopup` (`marketing/ad-popup.js`) | Popup một bài: chỉ số, đề xuất, sản phẩm trong bài kèm tỷ trọng và số từng sản phẩm; không có quyền sửa thì chỉ xem | `adPopup({ad, advice, options, stats, when, redraw})`; class `.adstats`, `.adnote`, `.adprod`, `.adprod-bar` | Marketing › Theo ngày, bấm tên bài |
| `SD.marketing.dayView` (`marketing/day.js`) | Màn Theo ngày: mở ở ngày gần nhất đã đủ số; giá tin nhắn, chi, tin nhắn; lịch nhiệt | `dayView({S, doc, lines, block, blockRow, redraw, goals, lay, full, ordersAt, today})` | Marketing |
| `SD.marketing.dayTables` (`marketing/day-tables.js`) | Bài cần xem (đắt, rẻ), bảng theo bài, bài cần gắn sản phẩm, theo sản phẩm, hai biểu đồ nhỏ | trả `{ watch, list }` | Marketing |
| `SD.marketing.todayCard` (`marketing/today.js`) | Việc hôm nay: ngày gần nhất so với tuần, gợi ý tắt, tăng, giảm, làm content, copy tin nhắn agency. Mặc định khép (còn số việc chờ và cảnh báo), nút Mở ra / Thu gọn | `todayCard(doc, redraw)` | Marketing |
| `SD.marketing.suggest`, `pulse` (`marketing/rules.js`) | Luật gợi ý theo số từng bài, ngưỡng ở `LIMITS` (có test) | `suggest(doc.ads, today)` | Việc hôm nay |
| `SD.marketing.runState`, `RUN` (`marketing/rules.js`, có test) | Trạng thái bài lúc cập nhật gần nhất: Đang chạy, Ngừng tiêu (còn bật mà không tiêu), Đã tắt. Bài không còn chạy thì `advice` không đề nghị gì | `runState(doc.ads, today)(adId)` → `on`, `idle`, `off` | Việc hôm nay, Theo bài, Theo sản phẩm, popup bài, Theo chiến dịch |
| `M.adName`, `adThumb`, `adCard`, `adTip` (`marketing/ad-view.js`) | Xem bài quảng cáo: ảnh nhỏ cạnh tên; rê chuột hiện ảnh, chữ, nút kêu gọi và nhận xét; popup và dòng Việc hôm nay đang mở có thêm đường dẫn xem bản thật. Chưa có ảnh thì chỉ hiện tên | `adName(ad, advice, onOpen)`; `adCard(info.view, full)`; class `.adname`, `.adthumb`, `.adcard`, `.tipbox.ad` | Theo bài, Bài cần gắn sản phẩm, popup bài, Việc hôm nay |
| `NS.sales` (`orders/sale-model.js`, `orders/sale-report.js`, có test; `orders/sale.js`; popup `orders/sale-form.js`; trang `orders/promo-page.js`, tab chương trình `orders/promo-programs.js`) | Kỳ sale và chương trình khuyến mãi của đơn online. Lưu trong `store.edits` như tag (`sale:`, `promo:`, `saleof:`) | `sales.columns(…)`, `sales.pick(…)`, `sales.addSales(…)` (nhiều kỳ một lượt, bảng gõ kiểu Excel `.salegrid`: ô ngày có lịch, nhân bản và xóa dòng), `sales.editSale(…)`, `sales.promoPicker(…)`, `sales.promoField(…)`, `sales.programList(…)`, `sales.chips(…)`, `sales.card(…)` (báo cáo theo kỳ), `sales.programCard(…)` (báo cáo theo chương trình), `sales.warnDate(…)` (cảnh báo gắn đơn ngoài ngày của kỳ); kỳ trùng tên hiện `label` kèm ngày; class `.promochips` | Trang Khuyến mãi, Đơn hàng (cột, bộ lọc, popup thêm sửa, phiếu, popup danh sách), Tổng quan Online |
| Chương trình khuyến mại (`orders/promo-model.js`, có test; popup `orders/promo-form.js`, `orders/promo-fields.js`; chọn cho kỳ `orders/promo-pick.js`) | Khai chương trình theo 5 hình thức. Các trường mới nằm trong `promo:<mã>`; kỳ sale chỉ tích chọn. Web không tự giảm tiền trên đơn | `sales.newPromo(nút, …)` (menu hình thức), `sales.editPromo({ promo, copy, type })`, `sales.promoPicker(…)`, `sales.promoField(…)`, `sales.typeName(p)`, `sales.radios(…)`; class `.fradios`, `.fcheck`, `.pgroup` | Trang Khuyến mãi, popup chọn chương trình, Đơn hàng |
| Thẻ voucher (`orders/promo-voucher.js`) | Danh sách và popup voucher, lưu `voucher:<mã>` | `sales.voucherList(…)`, `sales.editVoucher(…)` | Trang Khuyến mãi |
| `sales.lineTable`, `sales.goodsCols`, `sales.goods` (`orders/promo-lines.js`) | Bảng nhập dòng trong popup: hàng hóa (mã, tên tự điền) và mức giảm; bỏ dòng có hỏi và Hoàn tác | `lineTable({ rows, cols, blank, copy, touch, addLabel })`; class `.pl`, `.plines-add` | Popup chương trình |
| `U.menu` (`common/menu.js`) | Menu nhỏ xổ từ một nút | `U.menu(nút, [[nhãn, hàm]])`; class `.pmenu` | Nút "Thêm mới" và "Tạo chương trình" |
| `.todo-*` | Việc hôm nay: dòng số ngày, chip lọc theo nhóm, mỗi việc một dòng mở ra được, mục Đã xử lý | `manage.css` | Việc hôm nay |
