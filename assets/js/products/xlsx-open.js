/* File Excel mã hóa bằng khóa mặc định (phần mềm bán hàng hay xuất kiểu này; Excel mở thẳng, không hỏi mật khẩu).
   Chỉ thử đúng khóa mặc định công khai của Office. File do người dùng tự đặt mật khẩu thì trả null, không dò.
   Theo MS-OFFCRYPTO "Standard Encryption" (AES + SHA-1). */
(function (root) {
  'use strict';
  const SD = root.SD || (root.SD = {});
  const M = SD.products || (SD.products = {});
  const DEFAULT_KEY = 'VelvetSweatshop';
  const SPIN = 50000;
  const LOCKED = 'File đang đặt mật khẩu nên không đọc được. Mở bằng Excel: File → Info → Protect Workbook → Encrypt with Password → xóa trống → OK → lưu, rồi chọn lại.';

  const join = (...parts) => {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  };
  const le32 = (n) => Uint8Array.of(n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255);
  const rol = (x, n) => (x << n) | (x >>> (32 - n));

  /* SHA-1 chạy đồng bộ: khóa cần băm 50.000 lần, dùng bản bất đồng bộ của trình duyệt sẽ rất chậm */
  function sha1(msg) {
    const size = ((msg.length + 8) >> 6) + 1;
    const words = new Int32Array(size * 16);
    for (let i = 0; i < msg.length; i++) words[i >> 2] |= msg[i] << (24 - (i % 4) * 8);
    words[msg.length >> 2] |= 0x80 << (24 - (msg.length % 4) * 8);
    words[words.length - 1] = msg.length * 8;
    const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
    const w = new Int32Array(80);
    for (let at = 0; at < words.length; at += 16) {
      let [a, b, c, d, e] = h;
      for (let i = 0; i < 80; i++) {
        w[i] = i < 16 ? words[at + i] : rol(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
        const f = i < 20 ? ((b & c) | (~b & d)) + 0x5a827999 : i < 40 ? (b ^ c ^ d) + 0x6ed9eba1
          : i < 60 ? ((b & c) | (b & d) | (c & d)) - 0x70e44324 : (b ^ c ^ d) - 0x359d3e2a;
        const t = (rol(a, 5) + f + e + w[i]) | 0;
        e = d; d = c; c = rol(b, 30); b = a; a = t;
      }
      [a, b, c, d, e].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
    }
    return join(...h.map((v) => le32(v).reverse()));
  }

  function deriveKey(salt, keyBytes) {
    const pass = new Uint8Array(DEFAULT_KEY.length * 2);
    for (let i = 0; i < DEFAULT_KEY.length; i++) pass[i * 2] = DEFAULT_KEY.charCodeAt(i);
    let hash = sha1(join(salt, pass));
    for (let i = 0; i < SPIN; i++) hash = sha1(join(le32(i), hash));
    hash = sha1(join(hash, le32(0)));
    const pad = (byte) => { const b = new Uint8Array(64).fill(byte); hash.forEach((v, i) => { b[i] ^= v; }); return sha1(b); };
    return join(pad(0x36), pad(0x5c)).subarray(0, keyBytes);
  }

  /* AES-ECB bằng Web Crypto (chỉ có CBC): giải CBC rồi XOR lại khối trước; thêm một khối đệm hợp lệ ở cuối */
  async function ecbDecrypt(rawKey, data) {
    const subtle = root.crypto.subtle;
    const key = await subtle.importKey('raw', rawKey, 'AES-CBC', false, ['encrypt', 'decrypt']);
    const pad = new Uint8Array(await subtle.encrypt({ name: 'AES-CBC', iv: data.subarray(data.length - 16) }, key, new Uint8Array(0)));
    const out = new Uint8Array(await subtle.decrypt({ name: 'AES-CBC', iv: new Uint8Array(16) }, key, join(data, pad)));
    for (let i = 16; i < out.length; i++) out[i] ^= data[i - 16];
    return out;
  }

  /* info, pack: hai luồng EncryptionInfo và EncryptedPackage. Trả nội dung .xlsx, hoặc null nếu không phải khóa mặc định */
  M.decryptDefault = async (info, pack) => {
    const view = new DataView(info.buffer, info.byteOffset, info.byteLength);
    const major = view.getUint16(0, true);
    if (view.getUint16(2, true) !== 2 || major < 2 || major > 4) return null; // kiểu mã hóa khác
    const header = view.getUint32(8, true);
    const keyBytes = view.getUint32(12 + 16, true) / 8;
    const at = 12 + header;
    const salt = info.subarray(at + 4, at + 20);
    const key = deriveKey(salt, keyBytes);
    const check = await ecbDecrypt(key, join(info.subarray(at + 20, at + 36), info.subarray(at + 40, at + 72)));
    const expect = sha1(check.subarray(0, 16));
    if (!expect.every((v, i) => v === check[16 + i])) return null;
    const size = new DataView(pack.buffer, pack.byteOffset, 8).getUint32(0, true);
    return (await ecbDecrypt(key, pack.subarray(8, 8 + Math.ceil(size / 16) * 16))).subarray(0, size);
  };

  /* bytes của file người dùng chọn → bytes đọc được, hoặc null nếu file thật sự khóa bằng mật khẩu riêng */
  M.openXlsx = async (XLSX, bytes) => {
    if (bytes[0] !== 0xd0 || bytes[1] !== 0xcf) return bytes; // .xlsx thường hoặc CSV
    const box = XLSX.CFB.read(bytes, { type: 'array' });
    const info = XLSX.CFB.find(box, '/EncryptionInfo');
    const pack = XLSX.CFB.find(box, '/EncryptedPackage');
    if (!info || !pack) return bytes; // .xls đời cũ
    return M.decryptDefault(Uint8Array.from(info.content), Uint8Array.from(pack.content));
  };

  /* file người dùng chọn → mảng dòng của sheet đầu; lỗi thì ném câu nói được cho người dùng */
  M.readSheet = async (XLSX, file) => {
    let wb;
    try {
      const bytes = await M.openXlsx(XLSX, new Uint8Array(await file.arrayBuffer()));
      if (!bytes) throw new Error('password');
      wb = XLSX.read(bytes, { type: 'array' });
    } catch (e) { throw new Error(/password|encrypt/i.test(e.message) ? LOCKED : 'Không đọc được file: ' + e.message); }
    return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: null, blankrows: false });
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof window !== 'undefined' ? window : globalThis);
