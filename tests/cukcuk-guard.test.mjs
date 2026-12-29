/* CukCuk.gs: không ghi số tệ hơn đè số đang có, không coi file hỏng là trống */
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const src = fs.readFileSync(path.join(import.meta.dirname, '..', 'apps-script', 'CukCuk.gs'), 'utf8');
const files = {}, props = {};
const file = (name) => ({ getBlob: () => ({ getDataAsString: () => files[name] || '' }), setContent: (t) => { files[name] = t; } });
const stubs = {
  file_: (name) => file(name),
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  Utilities: { formatDate: () => '2026-12-29' },
};
const gs = new Function(...Object.keys(stubs), src + '\nreturn { momPut_, momLoad_ };')(...Object.values(stubs));
const day = (n, err) => ({ n, b: { A: { n, tot: n * 10, it: {}, ...(err ? { err } : {}) } } });
const saved = () => JSON.parse(files['moments-sales.json']).days['2026-12-29'];

test('số mới ít hơn hẳn hoặc thiếu món thì giữ số cũ, và có bản lùi', () => {
  files['moments-sales.json'] = JSON.stringify({ days: { '2026-12-29': day(100) } });
  assert.notEqual(gs.momPut_('2026-12-29', day(0)), '');
  assert.notEqual(gs.momPut_('2026-12-29', day(101, 3)), '');
  assert.equal(saved().n, 100);
  assert.equal(gs.momPut_('2026-12-29', day(120)), '');
  assert.equal(saved().n, 120);
  assert.equal(JSON.parse(files['moments-sales.prev.json']).days['2026-12-29'].n, 100);
});

test('file hỏng thì ném lỗi, không ghi đè', () => {
  files['moments-sales.json'] = '{"days":{"2026-';
  assert.throws(() => gs.momPut_('2026-12-29', day(5)), /không ghi đè/);
  assert.equal(files['moments-sales.json'], '{"days":{"2026-');
});
