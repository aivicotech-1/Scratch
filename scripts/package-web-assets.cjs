const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),output=path.join(root,'web/dist');
const manifest=require('./verify-media-library.cjs').verify(root);
if(!fs.existsSync(path.join(output,'index.html')))throw Error('Build the editor before packaging assets');
const dest=path.join(output,'library-assets');fs.mkdirSync(dest,{recursive:true});
// Only this generated distribution directory is pruned. Original downloads/user projects are untouched.
const approved=new Set(manifest.assets.map(a=>a.file));
for(const name of fs.readdirSync(dest)){const file=path.resolve(dest,name);if(!file.startsWith(dest+path.sep)||!fs.statSync(file).isFile())throw Error('Unexpected library output');if(!approved.has(name))fs.unlinkSync(file);}
for(const row of manifest.assets)fs.copyFileSync(path.join(root,'web/media-library/assets',row.file),path.join(dest,row.file));
for(const name of ['LICENSE','TRADEMARK','THIRD_PARTY_NOTICES.md'])fs.copyFileSync(path.join(root,name),path.join(output,name));
fs.copyFileSync(path.join(root,'LICENSE'),path.join(output,'media-library/licenses/AGPL-3.0-only.txt'));
fs.writeFileSync(path.join(output,'SOURCE.txt'),'Website source and build instructions: https://github.com/aivicotech-1/Scratch\nIncludes the pinned Scratch editor submodule. Clone with --recurse-submodules.\nSource license: AGPL-3.0-only. Media rights: /credits.html and /media-library/manifest.json.\n');
require('./verify-ml-licenses.cjs').verify(root,{distribution:true});
require('./verify-natural-sounds.cjs').verify(root,true);
console.log('Packaged '+manifest.assets.length+' reviewed media assets and credits.');
