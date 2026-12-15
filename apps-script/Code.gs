/**
 * SUNDAY · Báo cáo điều hành — kho dữ liệu trên Google Drive.
 *
 * Web app này chỉ làm 3 việc: báo ngày cập nhật (meta), trả dữ liệu (get), ghi dữ liệu (put).
 * Dữ liệu nằm trong thư mục Drive "SUNDAY-BaoCao-Data" (hoặc thư mục có ID đặt ở FOLDER_ID).
 *
 * CÀI ĐẶT (làm một lần, bằng tài khoản Google sở hữu Drive):
 *  1. script.google.com → Dự án mới → dán toàn bộ file này vào Code.gs.
 *  2. Cài đặt dự án (bánh răng) → Thuộc tính tập lệnh → thêm:
 *       API_KEY   = một chuỗi bí mật dài, tự đặt (ví dụ 32 ký tự ngẫu nhiên): mã GHI, chỉ chủ dùng
 *       VIEW_KEY  = (tùy chọn) mã XEM, chỉ đọc, đưa cho người xem qua link .../#k=MÃ_XEM
 *       FOLDER_ID = (tùy chọn) ID thư mục Drive muốn lưu; bỏ trống để tự tạo
 *  3. Triển khai → Triển khai mới → Loại: Ứng dụng web
 *       Thực thi với tư cách: Tôi
 *       Ai có quyền truy cập: Bất kỳ ai   (dữ liệu vẫn được bảo vệ bằng API_KEY)
 *     Cho phép các quyền Drive khi được hỏi. Copy "URL ứng dụng web" (kết thúc bằng /exec).
 *  4. Trong web báo cáo → Dữ liệu & Import → Đồng bộ Google Drive → dán URL + API_KEY.
 *
 * Sửa file này xong phải "Triển khai → Quản lý triển khai → Sửa → Phiên bản mới" thì mới có hiệu lực.
 */

const FILES = { sales: 'sales.json', inv: 'inventory.json' };

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function prop_(k) {
  return PropertiesService.getScriptProperties().getProperty(k);
}
function folder_() {
  const id = prop_('FOLDER_ID');
  if (id) return DriveApp.getFolderById(id);
  const it = DriveApp.getFoldersByName('SUNDAY-BaoCao-Data');
  return it.hasNext() ? it.next() : DriveApp.createFolder('SUNDAY-BaoCao-Data');
}
function file_(name, create) {
  const f = folder_();
  const it = f.getFilesByName(name);
  if (it.hasNext()) return it.next();
  return create ? f.createFile(name, '{}', MimeType.PLAIN_TEXT) : null;
}

function role_(k) {
  if (!k || typeof k !== 'string') return null;
  const w = prop_('API_KEY');
  if (w && k === w) return 'write';
  const v = prop_('VIEW_KEY');
  if (v && k === v) return 'view';
  return null;
}

function doGet() {
  return ContentService.createTextOutput('SUNDAY báo cáo — API đang chạy. Dùng POST kèm mã bí mật.');
}

function doPost(e) {
  let req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return out_({ ok: false, error: 'Dữ liệu gửi lên không hợp lệ' });
  }
  // API_KEY = mã ghi (đọc + ghi). VIEW_KEY = mã xem (chỉ đọc), tùy chọn.
  const role = role_(req.key);
  if (!role) return out_({ ok: false, error: 'Sai mã bí mật' });
  if (req.action === 'put' && role !== 'write') return out_({ ok: false, error: 'Mã xem không có quyền ghi' });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const p = req.payload || {};
    if (req.action === 'meta') {
      return out_({
        ok: true,
        role: role,
        sales: { updatedAt: prop_('UPDATED_sales') || null },
        inv: { updatedAt: prop_('UPDATED_inv') || null },
      });
    }
    if (!FILES[p.what] && req.action !== 'meta') return out_({ ok: false, error: 'Thiếu "what"' });
    if (req.action === 'get') {
      const f = file_(FILES[p.what], false);
      if (!f) return out_({ ok: true, data: null });
      return out_({ ok: true, data: JSON.parse(f.getBlob().getDataAsString('UTF-8')) });
    }
    if (req.action === 'put') {
      if (!p.data || typeof p.data !== 'object') return out_({ ok: false, error: 'Thiếu dữ liệu' });
      const f = file_(FILES[p.what], true);
      // giữ lại một bản trước đó để lỡ ghi nhầm còn lùi được
      const prevName = FILES[p.what].replace('.json', '.prev.json');
      const old = f.getBlob().getDataAsString('UTF-8');
      if (old && old !== '{}') {
        const pf = file_(prevName, true);
        pf.setContent(old);
      }
      f.setContent(JSON.stringify(p.data));
      PropertiesService.getScriptProperties().setProperty('UPDATED_' + p.what, p.data.updatedAt || new Date().toISOString());
      return out_({ ok: true });
    }
    return out_({ ok: false, error: 'Hành động không hỗ trợ' });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
