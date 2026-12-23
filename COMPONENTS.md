# Component dùng chung

Định nghĩa trong `assets/js/views-common.js` (`SD.vc`, viết tắt `V`). CSS trong `assets/css/app.css`. Trang chỉ gọi, không chép markup.

## Bộ lọc và chip

| Component | Dùng khi | Cách gọi | Biến thể, trạng thái | Class, token | Trang đang dùng |
|---|---|---|---|---|---|
| `V.lbl` | Nhãn trước ô lọc | `V.lbl(chữ, style?)` | `style` để thêm lề | `.lbl`, `--ink3` | Thanh trên cùng SUNDAY, Tổng quan chung, moments con, Doanh số Online, Dữ liệu & Import |
| `V.chip` | Chọn một giá trị bằng một lần bấm, hoặc nhãn tĩnh | `V.chip(chữ, { on, onClick, dot, tag, title })` | `on` đang chọn; `dot` chấm màu kênh; không `onClick` = nhãn tĩnh | `.chip`, `.chip.on`, `--brand`, `--pill` | Thanh trên cùng, Tổng quan chung, Doanh số Online, Tồn kho, cửa sổ sản phẩm, cửa sổ tìm kiếm |
| `V.toggle` | Ô bật/tắt | `V.toggle(chữ, on, flip, title?)` | là `label.chip` | như `V.chip` | Mã cha & mã hàng, Dữ liệu & Import |
| `V.select` | Ô chọn | `V.select([[giá trị, nhãn]], giá trị, onPick, attrs?)` | `attrs` thêm `title` | `.sel`, `--glass2`, `--pill` | mọi thanh lọc, thanh công cụ bảng |
| `V.CMP` | Ba kiểu so sánh kỳ | `V.select(V.CMP, …)` | | | Thanh trên cùng, Tổng quan chung, moments con |
| `V.range` | Cặp ô "từ → đến" | `...V.range(ôTừ, ôĐến)` | | `.mute` | Thanh trên cùng, moments con, Doanh số Online |
| `V.filterCard` | Thẻ bộ lọc đầu trang | `V.filterCard(...con)` | | `.card.sfbar` | Tổng quan chung, moments, Tồn kho, Báo cáo tồn kho, Doanh số Online |
| `V.fields` | Lưới ô lọc trong thẻ | `V.fields(...ô)` | | `.sfgrid` | Tổng quan chung, moments, Tồn kho, Báo cáo tồn kho |
| `V.field` | Một ô lọc có nhãn phía trên | `V.field(nhãn, control, { cls, tag })` | `cls: 'sfq'` ô tìm rộng; `tag: 'div'` khi chứa nút | `.sf` | như `V.fields` |
| `V.filterSum` | Dòng tóm tắt cuối thẻ lọc | `V.filterSum(...con)` | | `.sfsum` | như `V.fields` |
| `V.filterRow` | Dòng lọc nằm trong nội dung, hiện cả trên điện thoại | `V.filterRow(style, ...con)` | `style` chỉnh lề | `.filters` | moments con, Doanh số Online |
| `V.metricBar` | Chọn chỉ số ở trang xu hướng | `V.metricBar(METRICS, đang chọn, onPick, ghi chú)` | | `.tb`, `.chip` | Xu hướng & mùa vụ (SUNDAY, moments) |
| `V.chTabs` | Tab kênh bán | `V.chTabs([[cm, nhãn]], đang chọn, onPick, { count, style })` | `count` hiện số mã | `.tabs`, `.tab`, `V.CH_COL` | Tồn kho, Báo cáo tồn kho |
| `V.groupBtn` | Chọn nhiều nhóm hàng | `V.groupBtn(tất cả, đã chọn, onPick, chữ?)` | `onPick(null)` = tất cả | `.btn`, popup `U.multiPicker` | Thanh trên cùng, Tổng quan chung, Báo cáo tồn kho |
| `V.clearBtn` | Bỏ mọi bộ lọc | `V.clearBtn(onClick)` | chỉ hiện khi đang lọc | `.btn` | Thanh trên cùng, Tổng quan chung, Tồn kho |

Chỗ còn riêng: ô ngày và ô tìm kiếm vẫn dựng bằng `h('input', …)` ngay trong trang; dãy chip "Nguồn" ở Tổng quan chung có khung dòng riêng.

## Chưa ghi

`V.card`, `V.kpi`, `V.banner`, `U.dataTable`, `U.chart`, `U.modal`, `U.toast`, `U.multiPicker` đã dùng chung từ trước, sẽ ghi khi làm đến họ tương ứng.
