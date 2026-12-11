const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const inventoryPath = 'web/ml-licenses/inventory.json';

function verify(root, {distribution = false} = {}) {
  const actualRoot = distribution ? path.join(root, 'web/dist') : root;
  const locate = name => {
    if (!/^web\/[A-Za-z0-9_./+@-]+$/.test(name) || name.split('/').includes('..')) {
      throw Error('Unsafe ML inventory path: ' + name);
    }
    return path.join(actualRoot, distribution ? name.slice(4) : name);
  };
  const inventory = JSON.parse(fs.readFileSync(locate(inventoryPath)));
  if (inventory.version !== 1 || !inventory.scope || !inventory.limitations?.length) {
    throw Error('Missing ML audit scope or inventory version');
  }
  const uniqueMap = (rows, key, label) => {
    const result = new Map();
    for (const row of rows) {
      if (!row[key] || result.has(row[key])) throw Error('Duplicate/missing ' + label + ': ' + row[key]);
      result.set(row[key], row);
    }
    return result;
  };
  const components = uniqueMap(inventory.components, 'id', 'component');
  const evidence = uniqueMap(inventory.evidence, 'id', 'evidence');
  const licenses = uniqueMap(inventory.licenses, 'path', 'license');
  const files = uniqueMap(inventory.files, 'path', 'file');
  for (const item of evidence.values()) {
    if (!/^https:\/\//.test(item.source) || !item.summary) throw Error('Missing publisher evidence: ' + item.id);
  }
  const usedLicenses = new Set();
  for (const item of components.values()) {
    if (!item.name || !item.license || !item.creator || !item.version || !item.kind ||
        !item.licenseFiles?.length || !item.evidence?.length) throw Error('Incomplete component: ' + item.id);
    for (const name of item.licenseFiles) {
      if (!licenses.has(name)) throw Error('Missing license reference: ' + name);
      usedLicenses.add(name);
    }
    for (const id of item.evidence) if (!evidence.has(id)) throw Error('Missing evidence reference: ' + id);
  }
  for (const item of licenses.values()) {
    if (!usedLicenses.has(item.path) || !item.source) throw Error('Unreferenced license: ' + item.path);
    if (digest(fs.readFileSync(locate(item.path))) !== item.sha256) throw Error('License checksum mismatch: ' + item.path);
  }
  for (const item of files.values()) {
    if (!components.has(item.component) || !/^https:\/\//.test(item.source) || !item.changes) {
      throw Error('Missing model/runtime provenance: ' + item.path);
    }
    const bytes = fs.readFileSync(locate(item.path));
    if (bytes.length !== item.bytes || digest(bytes) !== item.sha256) throw Error('Model/runtime checksum mismatch: ' + item.path);
  }
  // Include unknown new files in the check, rather than silently omitting them.
  const walk = dir => fs.readdirSync(locate(dir), {withFileTypes: true}).flatMap(entry =>
    entry.isDirectory() ? walk(dir + '/' + entry.name) : [dir + '/' + entry.name]);
  const isNotice = name => /(?:^|\/)(?:LICENSE[^/]*|[^/]*LICENSE[^/]*|NOTICE[^/]*|PROVENANCE\.md|README\.md|SOURCES\.json|INTEGRITY\.json)$/i.test(name);
  const covered = new Set();
  for (const dir of ['web/creative/vendor/ml', 'web/junior/vendor/hands',
    'web/junior/vendor/face-api', 'web/py-editor/vendor/vision-models', 'web/creative/vendor/python']) {
    for (const name of walk(dir)) if (!isNotice(name)) covered.add(name);
  }
  for (const name of ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) {
    covered.add('web/py-editor/vendor/pyodide/' + name);
  }
  for (const name of covered) if (!files.has(name)) throw Error('Unreviewed ML model/runtime file: ' + name);
  for (const name of files.keys()) if (!covered.has(name)) throw Error('File outside ML audit coverage: ' + name);

  const legacyBase = 'web/creative/vendor/ml/';
  const original = JSON.parse(fs.readFileSync(locate(legacyBase + 'INTEGRITY.json')));
  for (const [name, expected] of Object.entries(original)) {
    const bytes = fs.readFileSync(locate(legacyBase + name));
    if (digest(bytes) !== expected.sha256 || bytes.length !== expected.bytes) {
      throw Error('Upstream ML integrity mismatch: ' + name);
    }
  }
  const lock = JSON.parse(fs.readFileSync(locate('web/py-editor/vendor/pyodide/pyodide-lock.json')));
  const numpy = files.get('web/creative/vendor/python/' + lock.packages.numpy.file_name);
  if (!numpy || numpy.sha256 !== lock.packages.numpy.sha256) throw Error('NumPy package differs from Pyodide lock');

  const media = JSON.parse(fs.readFileSync(locate('web/media-library/manifest.json')));
  const removed = JSON.parse(fs.readFileSync(locate('web/media-library/removed-audio.json')));
  if (media.music.length) throw Error('Removed instrument samples must remain excluded');
  const approved = JSON.parse(fs.readFileSync(locate('web/media-library/natural-sources.json')));
  const soundFiles = media.assets.filter(item => /\.(wav|mp3|ogg|flac|m4a)$/i.test(item.file));
  const blocked = new Set(removed.assets.map(item => item.sha256));
  for (const item of soundFiles) {
    const entry = approved.files.find(row => row.file === item.file);
    if (!entry || entry.sha256 !== item.sha256 || blocked.has(item.sha256) || blocked.has(item.originalSHA256) || digest(fs.readFileSync(locate('web/media-library/assets/' + item.file))) !== item.sha256) throw Error('Unreviewed or removed audio: ' + item.file);
  }
  for (const item of removed.assets) if (fs.existsSync(locate(item.path))) throw Error('Removed audio restored: ' + item.path);
  return {components: components.size, files: files.size, notices: licenses.size, audioFiles: soundFiles.length, removedAudioFiles: 0};
}

module.exports = {verify};
if (require.main === module) {
  console.log(JSON.stringify(verify(path.resolve(__dirname, '..'), {distribution: process.argv.includes('--dist')})));
}
