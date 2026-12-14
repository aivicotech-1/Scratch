// Local Arduino CLI companion. Only a fixed set of board profiles and typed
// program steps may cross the browser boundary. No browser-provided commands,
// filesystem paths, raw sketches or compiler options are accepted.
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify,parseArgs} from 'node:util';
import {generate} from '../web/boards/upload-program.mjs';

const execute=promisify(execFile);
const root=fileURLToPath(new URL('../',import.meta.url));
const cache=path.join(root,'.cache','orbit-cli');
const local=path.join(cache,process.platform==='win32'?'arduino-cli.exe':'arduino-cli');
const profiles={
 uno:'arduino:avr:uno',mega:'arduino:avr:mega:cpu=atmega2560',
 nano:'arduino:avr:nano:cpu=atmega328',nanoOld:'arduino:avr:nano:cpu=atmega328old',
 esp32:'esp32:esp32:esp32',c3:'esp32:esp32:esp32c3',s3:'esp32:esp32:esp32s3'
};
const key=()=>randomBytes(32).toString('base64url');
const environment=existsSync(local)?{
 ...process.env,ARDUINO_DIRECTORIES_DATA:path.join(cache,'data'),
 ARDUINO_DIRECTORIES_USER:path.join(cache,'user'),ARDUINO_DIRECTORIES_DOWNLOADS:path.join(cache,'downloads'),
 ARDUINO_BUILD_CACHE_PATH:path.join(cache,'build-cache')
}:process.env;

export async function cli(args){
 try{
  const {stdout}=await execute(existsSync(local)?local:'arduino-cli',args,{
   shell:false,windowsHide:true,env:environment,timeout:300000,maxBuffer:4*1024*1024
  });
  return stdout;
 }catch(e){
  if(e.code==='ENOENT')throw Error('Install Arduino CLI and the board core, then restart the helper.');
  const reason=(e.stderr||e.stdout||e.message).trim().slice(-1500);
  throw Error('Arduino CLI: '+reason);
 }
}
function usbPorts(json,fqbn){
 const rows=JSON.parse(json).detected_ports||[];
 return rows.flatMap(({port,matching_boards:matches=[]})=>{
  const {address,protocol,properties:meta}=port||{};
  if(protocol!=='serial'||!meta?.vid||!meta?.pid||!(/^(COM[1-9]\d*|\/dev\/(?:tty(?:USB|ACM)\d+|cu\.usb[\w.-]+))$/i.test(address)))return [];
  if(matches?.length&&!matches.some(b=>b.fqbn&&(fqbn===b.fqbn||fqbn.startsWith(b.fqbn+':'))))return [];
  return [{address,label:address+' · '+(matches?.[0]?.name||'USB '+meta.vid+':'+meta.pid),
   identity:JSON.stringify([meta.vid,meta.pid,meta.serialNumber,meta.serial_number,meta.location])}];
 });
}

export function createHelper({origin='http://localhost:8601',firmware,target:firmwareTarget,run=cli}={}){
 const site=new URL(origin);
 if(site.origin!==origin||!(site.protocol==='https:'||(site.protocol==='http:'&&['localhost','127.0.0.1'].includes(site.hostname))))
  throw Error('Use the exact HTTPS site origin or local development origin, without a path.');
 if(firmware&&(!Object.hasOwn(profiles,firmwareTarget)||path.basename(firmware)!==path.basename(path.dirname(path.resolve(firmware)))+'.ino'||!existsSync(firmware)))
  throw Error('Use --firmware with a trusted main .ino named after its folder and specify its exact --target profile.');
 const secret=key();
 let job,locked=false,ports=[],expiry;
 async function discard(){
  clearTimeout(expiry);
  const dir=job?.dir;job=null;
  if(dir)await fs.rm(dir,{recursive:true,force:true});
 }
 async function list(fqbn){return usbPorts(await run(['board','list','--format','json']),fqbn);}
 async function handle(input){
  const {action,target}=input;
  if(typeof target!=='string'||!Object.hasOwn(profiles,target))throw Error('Unknown board model.');
  const fqbn=profiles[target],board=fqbn.startsWith('arduino:')?'arduino':'esp32';
  if(action==='ports'){
   ports=(await list(fqbn)).map(p=>({...p,target}));
   return {ports:ports.map(({address,label})=>({address,label}))};
  }
  if(action==='compile'){
   await discard();
   let sketch,source;
   if(input.firmware===true){
    if(firmware&&target===firmwareTarget)sketch=path.resolve(firmware);
    else if(board==='arduino'){
     const user=environment.ARDUINO_DIRECTORIES_USER||JSON.parse(await run(['config','dump','--format','json'])).directories?.user;
     if(user)sketch=path.join(user,'libraries','Firmata','examples','StandardFirmata','StandardFirmata.ino');
    }
    if(!sketch||!existsSync(sketch))throw Error(board==='arduino'?'Install Firmata and Servo or pass --firmware and --target to the helper.':'Start the helper with --firmware and --target for your ESP32.');
   }else{
    source=generate(board,input.steps,target);
   }
   await fs.mkdir(cache,{recursive:true});
   const dir=await fs.mkdtemp(path.join(cache,'job-'));
   job={dir,target,buildId:key(),output:path.join(dir,'out')};
   try{
    if(source){
     sketch=path.join(dir,'Orbit','Orbit.ino');
     await fs.mkdir(path.dirname(sketch));await fs.writeFile(sketch,source);
    }
    job.sketch=path.dirname(sketch);
    await run(['compile','--fqbn',fqbn,'--jobs','2','--output-dir',job.output,job.sketch]);
    job.expires=Date.now()+600000;
    expiry=setTimeout(()=>{if(!locked)discard().catch(console.error);},600000);
    expiry.unref();
    return {buildId:job.buildId};
   }catch(e){await discard();throw e;}
  }
  if(action!=='upload'||input.confirm!==true||!job||job.target!==target||
     job.buildId!==input.buildId||Date.now()>=job.expires)throw Error('Compile again and confirm the upload.');
  const selected=ports.find(p=>p.target===target&&p.address===input.port);
  if(!selected)throw Error('Choose a listed USB board first.');
  const current=(await list(fqbn)).find(p=>p.address===selected.address);
  if(!current||current.identity!==selected.identity)throw Error('The USB device changed. Find ports again.');
  clearTimeout(expiry);
  try{
   await run(['upload','--fqbn',fqbn,'--port',selected.address,'--verify','--input-dir',job.output,job.sketch]);
   return {uploaded:true};
  }finally{await discard();}
 }
 const server=http.createServer(async(req,res)=>{
  const respond=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
  if(req.headers.host!=='127.0.0.1:'+server.address()?.port||req.headers.origin!==origin||req.url!=='/upload')
   return respond(403,{error:'Origin or address rejected.'});
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Private-Network','true');
  if(req.method==='OPTIONS'){res.writeHead(204);res.end();return;}
  const expected=Buffer.from('Bearer '+secret),actual=Buffer.from(req.headers.authorization||'');
  if(req.method!=='POST'||req.headers['content-type']!=='application/json'||actual.length!==expected.length||!timingSafeEqual(actual,expected))
   return respond(403,{error:'Connection rejected. Paste the current helper URL.'});
  if(locked)return respond(409,{error:'Helper busy. Wait for the current operation.'});
  locked=true;
  try{
   let body='';
   for await(const chunk of req){body+=chunk;if(body.length>48000)throw Error('Program too large.');}
   const result=await handle(JSON.parse(body));respond(200,result);
  }catch(e){respond(400,{error:e.message});}
  finally{locked=false;}
 });
 return {
  listen:()=>new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>resolve('http://127.0.0.1:'+server.address().port+'/#'+secret));}),
  close:async()=>{await new Promise(resolve=>server.close(resolve));await discard();}
 };
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const {values}=parseArgs({options:{origin:{type:'string'},firmware:{type:'string'},target:{type:'string'}}});
 const helper=createHelper(values);
 console.log('Blocks Orbit USB helper for '+(values.origin||'http://localhost:8601'));
 console.log('Paste this private URL in the board panel. Do not share it.\n'+await helper.listen());
 process.once('SIGINT',async()=>{await helper.close();});
}
