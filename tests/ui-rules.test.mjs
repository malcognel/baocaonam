/* giữ các nguyên tắc giao diện điện thoại ở COMPONENTS.md: trang mới làm sai thì test báo */
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..', 'assets');
const files = (dir, ext) => fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(ext)).map((f) => ({ name: f.replace(/\\/g, '/'), text: fs.readFileSync(path.join(dir, f), 'utf8') }));
const js = files(path.join(root, 'js'), '.js');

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
