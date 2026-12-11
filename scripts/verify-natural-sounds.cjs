const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
function verify(root, distribution = false) {
  const base = path.join(root, distribution ? 'web/dist' : 'web');
  const read = name => fs.readFileSync(path.join(base, name));
  const sources = JSON.parse(read('media-library/natural-sources.json')).files;
  const sounds = JSON.parse(read('media-library/sounds.json'));
  const media = JSON.parse(read('media-library/manifest.json'));
  const removed = JSON.parse(read('media-library/removed-audio.json')).assets;
  const blocked = new Set(removed.map(r => r.sha256));
  if (sources.length !== sounds.length || sounds.length !== 28 || media.counts.sounds !== sounds.length) throw Error('Incomplete sound catalog');
  const names = new Set(), hashes = new Set();
  let totalBytes = 0;
  for (const sound of sounds) {
    const record = sources.find(r => r.file === sound.md5ext);
    if (!record || !record.originalSHA256 || !record.sourceEvidenceSHA256 || record.title !== sound.name || record.license !== 'CC0-1.0' || !record.source.startsWith('https://bigsoundbank.com/') || !record.sourceFile.startsWith('https://bigsoundbank.com/UPLOAD/ogg/')) throw Error('Unverified recording ' + sound.name);
    if (blocked.has(record.sha256) || blocked.has(record.originalSHA256)) throw Error('Removed sound content ' + sound.name);
    if (!media.assets.some(a => a.file === record.file && a.sha256 === record.sha256)) throw Error('Missing sound credit');
    const bytes = read('media-library/assets/' + record.file), sha = crypto.createHash('sha256').update(bytes).digest('hex');
    if (sha !== record.sha256 || crypto.createHash('md5').update(bytes).digest('hex') + '.wav' !== sound.md5ext) throw Error('Sound checksum mismatch');
    if (names.has(sound.name) || hashes.has(sha)) throw Error('Duplicate sound name or recording');
    names.add(sound.name); hashes.add(sha);
    if (bytes.toString('ascii',0,4) !== 'RIFF' || bytes.toString('ascii',8,12) !== 'WAVE' || bytes.readUInt16LE(20) !== 1 || bytes.readUInt16LE(22) !== 1 || bytes.readUInt32LE(24) !== 44100 || bytes.readUInt16LE(34) !== 16) throw Error('Unsupported sound encoding');
    const count = (bytes.length - 44) / 2, duration = count / 44100;
    if (count !== sound.sampleCount || Math.abs(duration - sound.duration) > .001 || duration < .2 || duration > 15.01) throw Error('Invalid sound duration');
    let sum = 0, peak = 0;
    for (let at = 44; at < bytes.length; at += 2) { const v = bytes.readInt16LE(at) / 32768; sum += v*v; peak = Math.max(peak,Math.abs(v)); }
    if (peak < .001 || peak > .851 || Math.sqrt(sum/count) < .0005) throw Error('Silent or clipped audio');
    if (distribution) {
      const published = read('library-assets/' + record.file);
      if (!published.equals(bytes)) throw Error('Published sound differs from reviewed asset');
    }
    totalBytes += bytes.length;
  }
  return {sounds:sounds.length,categories:[...new Set(sounds.map(s=>s.category))],totalBytes,removedAudioUsed:false,mlRecordingsUsed:false};
}
module.exports = {verify};
if (require.main === module) console.log(JSON.stringify(verify(path.resolve(__dirname,'..'),process.argv.includes('--dist'))));
