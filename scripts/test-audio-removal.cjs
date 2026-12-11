// The empty-library assertions from the removal phase are superseded by the
// owner's new natural-sound collection. The removed files stay prohibited.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const media = require('./verify-media-library.cjs').verify(root);
const removed = require('../web/media-library/removed-audio.json');
const blocked = new Set(removed.assets.map(item => item.sha256));
assert.equal(media.music.length, 0);
assert.deepEqual(require('../web/media-library/music-manifest.cjs'), {});
for (const item of removed.assets) {
  assert(!fs.existsSync(path.join(root, item.path)), 'Removed source: ' + item.path);
  assert(!fs.existsSync(path.join(root, 'web/dist', item.path.slice(4))), 'Removed distribution file: ' + item.path);
  if (item.path.includes('/assets/')) assert(!fs.existsSync(path.join(root, 'web/dist/library-assets', item.file)));
}
for (const item of media.assets) {
  assert(!blocked.has(item.sha256) && !blocked.has(item.originalSHA256), 'Removed content: ' + item.file);
}
assert(!fs.existsSync(path.join(root, 'web/dist/py-editor/starter-sound.js')));
console.log('PASS: all ' + removed.assets.length + ' removed files remain excluded; the new collection uses separate sources.');
