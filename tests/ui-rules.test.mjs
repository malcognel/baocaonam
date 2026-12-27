/* giữ các nguyên tắc giao diện điện thoại ở COMPONENTS.md: trang mới làm sai thì test báo */
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..', 'assets');
const files = (dir, ext) => fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(ext)).map((f) => ({ name: f.replace(/\\/g, '/'), text: fs.readFileSync(path.join(dir, f), 'utf8') }));
const js = files(path.join(root, 'js'), '.js');

test('popup nền đặc, chữ phụ đủ tương phản (sáng và tối, từ 4,5:1)', () => {
  const css = fs.readFileSync(path.join(root, 'css', 'app.css'), 'utf8');
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
  const all = (name) => [...css.matchAll(new RegExp(name + ':(#[0-9a-f]{3,6})', 'g'))]
    .map((m) => (m[1].length === 4 ? '#' + [...m[1].slice(1)].map((c) => c + c).join('') : m[1]));
  const [bg, card, ink3] = [all('--pop-bg'), all('--pop-card'), all('--pop-ink3')];
  assert.equal(ink3.length, 2);
  ink3.forEach((ink, i) => [bg[i], card[i]].forEach((back) => {
    const [hi, lo] = [lum(ink), lum(back)].sort((a, b) => b - a);
    assert.ok((hi + 0.05) / (lo + 0.05) >= 4.5, ink + ' trên ' + back);
  }));
});

test('cửa hàng SUNDAY luôn xếp Online, Offline, Ký gửi', () => {
  const read = (f) => fs.readFileSync(path.join(root, 'js', f), 'utf8');
  assert.match(read('parse.js'), /ORDER = \[2, 0, 1\]/);
  const chan = read('total/model.js').match(/const CHAN = \[([\s\S]*?)\];/)[1];
  assert.deepEqual([...chan.matchAll(/k: '(\w+)'/g)].map((m) => m[1]), ['onl', 'off', 'kg']);
  ['total/target-page.js', 'total/target-report.js'].forEach((f) => assert.match(read(f), /'onl', 'off', 'kg'/, f));
});

test('popup trên điện thoại là bảng trượt: cao có hạn, đầu cố định, thân cuộn', () => {
  const css = fs.readFileSync(path.join(root, 'css', 'modal-sheet.css'), 'utf8');
  for (const rule of ['max-height:92dvh', '.modal .mb{flex:1;min-height:0;overflow-y:auto', 'width:44px;height:44px']) assert.ok(css.includes(rule), rule);
});

test('thẻ lọc chỉ dựng trong common/filter-sheet.js', () => {
  const bad = js.filter((f) => f.name !== 'common/filter-sheet.js' && /['"`][^'"`\n]*\b(sfbar|sfsheet|ftoggle)\b[^'"`\n]*['"`]/.test(f.text.replace(/querySelector(All)?\([^)]*\)/g, ''))).map((f) => f.name);
  assert.deepStrictEqual(bad, []);
});

test('nút và ô trong bảng lọc cao ít nhất 44px', () => {
  const css = fs.readFileSync(path.join(root, 'css', 'filter-sheet.css'), 'utf8');
  assert.match(css, /\.sfsheet \.chip,\.sfsheet \.sel,\.sfsheet \.inp,\.sfsheet \.sfbody \.btn\{min-height:44px\}/);
  assert.match(css, /\.sfbar \.ftoggle\{[^}]*min-height:44px/);
});
