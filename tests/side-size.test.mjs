/* kéo đổi độ rộng menu trái */
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const window = { SD: {} };
new Function('window', fs.readFileSync(path.join(import.meta.dirname, '..', 'assets', 'js', 'shell', 'side-size.js'), 'utf8'))(window);
const { sideFit } = window.SD;

test('kéo trong khoảng cho phép thì theo tay, quá thì chặn', () => {
  assert.deepStrictEqual(sideFit(300.4, 248), { w: 300, mini: false });
  assert.deepStrictEqual(sideFit(900, 248), { w: 380, mini: false });
  assert.deepStrictEqual(sideFit(180, 248), { w: 210, mini: false });
});

test('kéo hẹp quá thì thu thành cột biểu tượng, nhớ bề rộng cũ', () => {
  assert.deepStrictEqual(sideFit(100, 300), { w: 300, mini: true });
});
