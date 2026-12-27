import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { page } = require('../assets/js/common/page-layout.js');

const fake = () => {
  const el = { children: [], classes: [], classList: { add: (c) => el.classes.push(c) } };
  el.insertBefore = (node, next) => el.children.splice(next ? el.children.indexOf(next) : el.children.length, 0, node);
  return el;
};
const node = (id) => ({ id, dataset: {} });

test('khối luôn theo thứ tự lọc, cảnh báo, KPI, biểu đồ, bảng, ghi chú', () => {
  const el = fake();
  const lay = page(el);
  lay.table(node('bảng 1'));
  lay.note(node('ghi chú'));
  lay.chart(node('đồ'), '', null, false);
  lay.kpi(node('kpi 1'), [node('kpi 2')]);
  lay.filter(node('lọc'));
  lay.table(node('bảng 2'));
  lay.alert(node('báo'));
  assert.deepEqual(el.children.map((c) => c.id), ['lọc', 'báo', 'kpi 1', 'kpi 2', 'đồ', 'bảng 1', 'bảng 2', 'ghi chú']);
  assert.deepEqual(el.classes, ['page']);
});
