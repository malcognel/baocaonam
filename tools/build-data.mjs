// Dựng lại data/sales.js và data/inventory.js từ các file xlsx trong thư mục Drive.
// Chạy:  node tools/build-data.mjs            (dùng đường dẫn mặc định)
//        node tools/build-data.mjs --sales "<thư mục doanh thu>" --inv "<thư mục tồn kho>"
// Dùng cùng bộ đọc file (assets/js/parse.js) với web app nên kết quả giống hệt khi import trên web.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const XLSX = require(path.join(root, 'vendor/xlsx.full.min.js'));
require(path.join(root, 'assets/js/parse.js'));
require(path.join(root, 'assets/js/data.js'));
const { parse, data } = globalThis.SD;

const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const salesDir = arg('sales', path.resolve(root, '..', 'Báo cáo doanh thu theo mặt hàng'));
const invDir = arg('inv', path.resolve(root, '..', 'Báo cáo tồn kho'));
const today = arg('today', new Date().toISOString().slice(0, 10));
const now = new Date().toISOString();

const sales = data.emptySales();
const files = fs.readdirSync(salesDir).filter((f) => /\.xlsx$/i.test(f) && !f.startsWith('~$')).sort();
let nOk = 0;
for (const f of files) {
  try {
    const buf = fs.readFileSync(path.join(salesDir, f));
    const p = parse.detectAndParse(XLSX, new Uint8Array(buf), f, { today });
    if (p.kind !== 'sales') throw new Error('không phải file doanh thu');
    for (const w of p.warnings) console.warn(`  ! ${f}: ${w}`);
    data.applySales(sales, p, now);
    nOk++;
  } catch (e) {
    console.error(`LỖI ${f}: ${e.message}`);
    process.exitCode = 1;
  }
}
sales.log = []; // lịch sử import chỉ có ý nghĩa với thao tác trên web
sales.updatedAt = now;

// tồn kho: lấy file mới nhất (theo ngày trong tên file)
const inv = data.emptyInv();
if (fs.existsSync(invDir)) {
  const invFiles = fs.readdirSync(invDir).filter((f) => /\.xlsx$/i.test(f) && !f.startsWith('~$'));
  const parsed = [];
  for (const f of invFiles) {
    try {
      const p = parse.detectAndParse(XLSX, new Uint8Array(fs.readFileSync(path.join(invDir, f))), f, { today });
      if (p.kind === 'inventory' && p.asOf) parsed.push(p);
    } catch (e) {
      console.error(`LỖI ${f}: ${e.message}`);
    }
  }
  parsed.sort((a, b) => (a.asOf < b.asOf ? -1 : 1));
  for (const p of parsed) {
    for (const w of p.warnings) console.warn(`  ! ${p.fileName}: ${w}`);
    data.applyInventory(inv, p, now);
  }
}

const out = path.join(root, 'data');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'sales.js'), 'window.__SALES__=' + JSON.stringify(sales) + ';\n');
fs.writeFileSync(path.join(out, 'inventory.js'), 'window.__INVENTORY__=' + JSON.stringify(inv) + ';\n');

const months = Object.keys(sales.months).sort();
const last = months[months.length - 1];
console.log(`Doanh thu: ${nOk}/${files.length} file, ${months.length} tháng (${months[0]} → ${last}), đến ngày ${sales.months[last].cover.to}`);
console.log(`Tồn kho : ${inv.rows.length} dòng, ngày ${inv.asOf}`);
