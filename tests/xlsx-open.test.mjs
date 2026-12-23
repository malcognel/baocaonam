// Chạy: node --test tests/*.test.mjs   (file giả, mã hóa ngay trong test)
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const XLSX = require('../vendor/xlsx.full.min.js');
globalThis.SD = globalThis.SD || {};
const M = require('../assets/js/products/xlsx-open.js');

const sha1 = (...p) => crypto.createHash('sha1').update(Buffer.concat(p)).digest();
const le32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };

/* dựng file mã hóa kiểu Standard Encryption với mật khẩu cho trước */
function lock(plain, password) {
  const salt = crypto.randomBytes(16);
  let h = sha1(salt, Buffer.from(password, 'utf16le'));
  for (let i = 0; i < 50000; i++) h = sha1(le32(i), h);
  h = sha1(h, le32(0));
  const pad = (byte) => { const b = Buffer.alloc(64, byte); h.forEach((v, i) => { b[i] ^= v; }); return sha1(b); };
  const key = Buffer.concat([pad(0x36), pad(0x5c)]).subarray(0, 16);
  const enc = (data) => { const c = crypto.createCipheriv('aes-128-ecb', key, null); c.setAutoPadding(false); return Buffer.concat([c.update(data), c.final()]); };
  const to16 = (b) => Buffer.concat([b, Buffer.alloc((16 - (b.length % 16)) % 16)]);
  const verifier = crypto.randomBytes(16);
  const header = Buffer.concat([0x24, 0, 0x660e, 0x8004, 128, 24, 0, 0].map(le32));
  const info = Buffer.concat([Buffer.from([3, 0, 2, 0]), le32(0x24), le32(header.length), header, le32(16), salt, enc(verifier), le32(20), enc(to16(sha1(verifier)))]);
  const pack = Buffer.concat([le32(plain.length), le32(0), enc(to16(plain))]);
  const cfb = XLSX.CFB.utils.cfb_new();
  XLSX.CFB.utils.cfb_add(cfb, '/EncryptionInfo', info);
  XLSX.CFB.utils.cfb_add(cfb, '/EncryptedPackage', pack);
  return new Uint8Array(XLSX.CFB.write(cfb, { type: 'array' }));
}
const sample = () => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Mã SKU', 'Tên'], ...Array.from({ length: 300 }, (_, i) => ['A' + i, 'Món ' + i])]), 'DS');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
};

test('mở được file khóa bằng khóa mặc định, nội dung y nguyên', async () => {
  const plain = sample();
  const out = await M.openXlsx(XLSX, lock(plain, 'VelvetSweatshop'));
  assert.ok(Buffer.from(out).equals(plain));
});

test('file đặt mật khẩu riêng thì không mở', async () => {
  assert.equal(await M.openXlsx(XLSX, lock(sample(), 'mat-khau-rieng')), null);
});

test('file thường giữ nguyên', async () => {
  const plain = new Uint8Array(sample());
  assert.equal(await M.openXlsx(XLSX, plain), plain);
});
