// Release tests use temporary browsers and generated capture streams only.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const deny=file=>{const s=String(file).replace(/\\/g,'/').toLowerCase();if(/\/\.cache\/ml-[^/]+/.test(s)||/\/\.cache\/[^/]*(?:live|retrained|recordings)[^/]*/.test(s))throw Error('Release check cannot read saved personal ML test data: '+file);};
for(const name of ['readFileSync','readFile','createReadStream','openSync','open']){const old=fs[name];fs[name]=function(file,...args){deny(file);return old.call(this,file,...args);};}
for(const name of ['readFile','open']){const old=fs.promises[name];fs.promises[name]=function(file,...args){deny(file);return old.call(this,file,...args);};}
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
const launch=chromium.launch.bind(chromium);
chromium.launch=options=>launch({...options,headless:true,args:[...(options?.args||[]),'--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
chromium.launchPersistentContext=()=>{throw Error('Persistent user browser profiles are excluded from this release check.');};
