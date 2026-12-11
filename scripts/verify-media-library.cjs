const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function verify(root){
 const base=path.join(root,'web/media-library'),manifest=JSON.parse(fs.readFileSync(path.join(base,'manifest.json'))),allowed=new Map();
 for(const [kind,rows] of [['assets',manifest.assets],['music',manifest.music]])for(const row of rows){
  if(!['CC0-1.0','AGPL-3.0-only'].includes(row.license)||!row.source||!row.creator||!row.licenseURL||!row.changes)throw Error('Incomplete media rights record '+row.file);
  const file=path.resolve(base,kind==='assets'?'assets':'',row.file);if(!file.startsWith(base+path.sep))throw Error('Unsafe media path');
  const bytes=fs.readFileSync(file);if(crypto.createHash('sha256').update(bytes).digest('hex')!==row.sha256)throw Error('Media checksum mismatch '+row.file);
  if(kind==='assets'){if(crypto.createHash('md5').update(bytes).digest('hex')!==row.file.split('.')[0])throw Error('Media identifier mismatch');allowed.set(row.file,row);}
 }
 const files=fs.readdirSync(path.join(base,'assets'));if(files.length!==allowed.size||files.some(f=>!allowed.has(f)))throw Error('Unreviewed library asset found');
 for(const kind of ['sprites','costumes','sounds','backdrops']){const data=JSON.parse(fs.readFileSync(path.join(base,kind+'.json')));function visit(v){if(!v||typeof v!=='object')return;if(v.md5ext&&!allowed.has(v.md5ext))throw Error('Unreviewed catalog reference '+v.md5ext);Object.values(v).forEach(visit);}visit(data);}
 const removed=JSON.parse(fs.readFileSync(path.join(base,'removed-audio.json')));const blockedHashes=new Set(removed.assets.map(a=>a.sha256));for(const row of manifest.assets)if(blockedHashes.has(row.sha256)||blockedHashes.has(row.originalSHA256))throw Error('Removed audio content reintroduced: '+row.file);for(const row of removed.assets)if(fs.existsSync(path.join(root,row.path)))throw Error('Removed bundled audio reintroduced: '+row.path);
 const old=JSON.parse(fs.readFileSync(path.join(base,'replaced-scratch-assets.json')));for(const r of old.assets)if(allowed.has(r.file))throw Error('Unreviewed Scratch asset reintroduced '+r.file);
 return manifest;
}
module.exports={verify};if(require.main===module){const m=verify(path.resolve(__dirname,'..'));console.log('Verified rights and checksums for '+m.assets.length+' library assets and '+m.music.length+' music samples.');}
