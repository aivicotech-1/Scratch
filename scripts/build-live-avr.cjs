// Developer build only. All browser installations use the checked-in, hashed images.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),cache=path.join(root,'.cache/orbit-cli');
const output=path.join(root,'web/boards/live'),libraries=path.join(cache,'user/libraries');
const sdk=path.join(cache,'data/packages/arduino/hardware/avr/1.8.8');
const sketch=path.join(libraries,'Firmata/examples/StandardFirmata');
const JSZip=require(path.join(root,'scratch-editor/node_modules/jszip'));
const archive=new JSZip();
const models={uno:'uno',nano:'nano:cpu=atmega328',mega:'mega:cpu=atmega2560'};
async function build(){
 const {cli}=await import('./board-upload-helper.mjs');
 fs.mkdirSync(output,{recursive:true});
 const images={};
 for(const [model,target] of Object.entries(models)){
  const out=path.join(cache,'orbit-live-'+model);
  const log=await cli(['compile','--fqbn','arduino:avr:'+target,'--jobs','2','--output-dir',out,sketch]);
  console.log(model,log.trim().slice(-230));
  const image=Buffer.alloc(model==='mega'?253952:30720,255);
  let top=0,base=0,end=false;
  for(const line of fs.readFileSync(path.join(out,'StandardFirmata.ino.hex'),'utf8').trim().split(/\r?\n/)){
   const b=Buffer.from(line.slice(1),'hex');
   if(end||b.length!==b[0]+5||b.reduce((s,v)=>s+v,0)%256)throw Error('Invalid AVR hex');
   if(b[3]===4)base=b.readUInt16BE(4)*65536;
   else if(b[3]===2)base=b.readUInt16BE(4)*16;
   else if(b[3]===1)end=true;
   else if(b[3]===0){
    const offset=base+b.readUInt16BE(1);top=Math.max(top,offset+b[0]);
    if(top>image.length)throw Error('Image exceeds the application area');
    b.copy(image,offset,4,4+b[0]);
   }else throw Error('Unexpected HEX record');
  }
  if(!end||top<1000)throw Error('Incomplete AVR hex');
  const page=model==='mega'?256:128;
  const data=image.subarray(0,Math.ceil(top/page)*page);
  fs.writeFileSync(path.join(output,model+'.bin'),data);
  images[model]=crypto.createHash('sha256').update(data).digest('hex');
 }
 fs.writeFileSync(path.join(output,'images.mjs'),'export const images='+JSON.stringify(images,null,2)+';\n');
 function add(dir,prefix){
  for(const item of fs.readdirSync(dir,{withFileTypes:true})){
   const file=path.join(dir,item.name),name=prefix+'/'+item.name;
   if(item.isDirectory())add(file,name);
   else if(item.isFile()&&/\.(ino|c|cpp|S|h|hpp|txt|md|properties)$|LICENSE$/i.test(name))archive.file(name,fs.readFileSync(file));
  }
 }
 for(const key of ['Firmata','Servo'])add(path.join(libraries,key),'libraries/'+key);
 for(const dir of ['cores/arduino','libraries/Wire','variants/standard','variants/eightanaloginputs','variants/mega'])add(path.join(sdk,dir),'arduino-avr/'+dir);
 for(const item of ['boards.txt','platform.txt'])archive.file('arduino-avr/'+item,fs.readFileSync(path.join(sdk,item)));
 archive.file('build-live-avr.cjs',fs.readFileSync(__filename));
 archive.file('README.txt','StandardFirmata 2.5.9, Firmata developers, LGPL 2.1 or later. See libraries/Firmata/LICENSE.txt. Includes Servo 1.3.0, Wire and Arduino AVR 1.8.8 with their original notices.\nTo rebuild, use Arduino CLI 1.3.1 with the arduino:avr 1.8.8 platform. Place libraries in your sketchbook and compile libraries/Firmata/examples/StandardFirmata with arduino-cli compile --fqbn arduino:avr:uno --export-binaries. For Nano or Mega substitute nano:cpu=atmega328 or mega:cpu=atmega2560. Nano old bootloader changes the upload speed only. The HEX conversion code and full source are included.\n');
 fs.writeFileSync(path.join(output,'arduino-source.zip'),await archive.generateAsync({type:'nodebuffer',compression:'DEFLATE'}));
}
build().catch(e=>{console.error(e);process.exitCode=1;});
