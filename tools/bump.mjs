/* Đổi số phiên bản: chạy trước mỗi lần đẩy GitHub để điện thoại/trình duyệt tự lấy bản mới.
   node tools/bump.mjs */
import fs from 'node:fs';
const v = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let h = fs.readFileSync('index.html', 'utf8');
h = h.replace(/(assets\/(?:js|css)\/[\w./-]+\.(?:js|css))(\?v=\w+)?/g, `$1?v=${v}`)
     .replace(/(<meta name="app-version" content=")[^"]*(")/, `$1${v}$2`);
fs.writeFileSync('index.html', h);
fs.writeFileSync('version.json', JSON.stringify({ v }) + '\n');
console.log('version', v);
