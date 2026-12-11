const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {verify} = require('./verify-ml-licenses.cjs');
const root = path.resolve(__dirname, '..');
const inventoryPath = path.join(root, 'web/ml-licenses/inventory.json');
const originalRead = fs.readFileSync;

function withInventory(edit, run) {
  fs.readFileSync = function (file, ...args) {
    if (String(file) !== inventoryPath) return originalRead.call(this, file, ...args);
    const value = JSON.parse(originalRead(file));
    edit(value);
    return Buffer.from(JSON.stringify(value));
  };
  try { run(); } finally { fs.readFileSync = originalRead; }
}

test('all inventoried files retain their notices and hashes', () => {
  const result = verify(root);
  assert.ok(result.components >= 24);
  assert.ok(result.files >= 108);
  assert.equal(result.audioFiles, 28);
  assert.equal(result.removedAudioFiles, 0);
});

test('missing publisher evidence stops verification', () => {
  withInventory(value => { value.evidence = []; }, () => {
    assert.throws(() => verify(root), /Missing evidence reference/);
  });
});

test('missing license records stop verification', () => {
  withInventory(value => { value.licenses = []; }, () => {
    assert.throws(() => verify(root), /Missing license reference/);
  });
});

test('changed model bytes stop verification', () => {
  withInventory(value => { value.files.find(f => f.component === 'hand-weights').sha256 = '0'.repeat(64); }, () => {
    assert.throws(() => verify(root), /Model\/runtime checksum mismatch/);
  });
});

test('new unreviewed files stop verification', () => {
  const originalList = fs.readdirSync;
  fs.readdirSync = function (dir, ...args) {
    const entries = originalList.call(this, dir, ...args);
    return String(dir) === path.join(root, 'web/creative/vendor/ml')
      ? [...entries, {name:'unreviewed.task', isDirectory:() => false}] : entries;
  };
  try { assert.throws(() => verify(root), /Unreviewed ML model\/runtime file/); }
  finally { fs.readdirSync = originalList; }
});
