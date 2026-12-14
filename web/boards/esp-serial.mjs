// Browser-only firmware and program upload for USB development modules with SPI flash.
import {generate} from './upload-program.mjs';
import {images} from './esp/images.mjs';

const models={
 esp32:{chip:'ESP32',file:'esp32',id:0,boot:4096,channels:8},
 c3:{chip:'ESP32-C3',file:'esp32c3',id:5,boot:0,channels:6},
 s3:{chip:'ESP32-S3',file:'esp32s3',id:9,boot:0,channels:8}
};
export const espModels=Object.keys(models);
const adapters=[
 [0x303a,0x1001],[0x303a,0x0002],[0x10c4,0xea60],[0x10c4,0xea70],
 [0x1a86,0x7523],[0x1a86,0x55d4],[0x1a86,0x55d3],[0x1a86,0x55d5],
 [0x0403,0x6001],[0x0403,0x6010],[0x0403,0x6011],[0x0403,0x6014]
].map(([usbVendorId,usbProductId])=>({usbVendorId,usbProductId}));
function checkPort(port){
 const info=port.getInfo();
 if(!adapters.some(a=>info.usbVendorId===a.usbVendorId&&info.usbProductId===a.usbProductId))
  throw Error('Choose an ESP32 USB port.');
}
export async function pickESP(serial=navigator.serial){
 if(!serial)throw Error('Use desktop Chrome or Edge for USB uploads.');
 const port=await serial.requestPort({filters:adapters});
 checkPort(port);
 return port;
}

// Format consumed by scripts/esp-orbit.c: magic, step count, FNV-1a, then
// fixed-size instructions. An invalid or interrupted program is never run.
export function compileESP(steps,model){
 if(!espModels.includes(model))throw Error('Choose the ESP32 model printed on the board.');
 generate('esp32',steps,model);
 const bytes=new Uint8Array(4096).fill(255),view=new DataView(bytes.buffer);
 let count=0;
 const pwm=new Set();
 function emit(op,pin,value){
  if(count>=512)throw Error('This program has too many steps.');
  const i=12+6*count++;
  bytes[i]=op;bytes[i+1]=pin;view.setUint32(i+2,value,true);
 }
 function encode(rows){
  for(const [op,a,b] of rows){
   if(op==='repeat'||op==='forever'){
    emit(4,0,op==='forever'?0:Number(a));encode(b);emit(5,0,0);
   }else if(op==='wait')emit(3,0,Number(a));
   else{
    const pin=Number(a);
    if(!Number.isInteger(pin))throw Error('Enter the GPIO number printed on your board.');
    if((model==='c3'&&[18,19].includes(pin))||(model==='s3'&&[19,20].includes(pin)))
     throw Error('These pins are used for USB. Choose another GPIO.');
    if(op==='pwmWrite')pwm.add(pin);
    if(pwm.size>models[model].channels)throw Error('Too many different PWM pins for this ESP32.');
    emit(op==='digitalWrite'?1:2,pin,Number(b));
   }
  }
 }
 encode(steps);
 let hash=2166136261;
 for(const byte of bytes.subarray(12,12+count*6))hash=Math.imul(hash^byte,16777619);
 view.setUint32(0,0x314f4242,true);view.setUint32(4,count,true);view.setUint32(8,hash,true);
 return bytes;
}
async function getImage(file){
 const response=await fetch('/boards/esp/'+file);
 if(!response.ok)throw Error('Could not load the ESP32 files. Refresh and try again.');
 const data=new Uint8Array(await response.arrayBuffer());
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
 if(Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')!==images[file])
  throw Error('The ESP32 files failed their integrity check. Refresh and try again.');
 return data;
}
async function verifyDevice(loader,model){
 const expected=models[model].chip;
 if(loader.chip?.CHIP_NAME!==expected)
  throw Error('Selected '+expected+' but found '+(loader.chip?.CHIP_NAME||'an unknown chip')+'. Check the model.');
 const protectedBoard='This board is protected. Choose a development board without secure boot or flash encryption.';
 if(loader.secureDownloadMode)throw Error(protectedBoard);
 if(model==='esp32'){
  // Original ESP32 ROM has no GET_SECURITY_INFO. Read the two status words only.
  const crypt=await loader.readReg(0x3ff5a000),boot=await loader.readReg(0x3ff5a018);
  if(!Number.isInteger(crypt)||!Number.isInteger(boot)||(crypt&0x07f00000)||(boot&0x30))throw Error(protectedBoard);
 }else{
  const status=await loader.getSecurityInfo();
  if(status.chipId!==models[model].id||status.flashCryptCnt!==0||status.parsedFlags.SECURE_BOOT_EN!==false||
     status.parsedFlags.SECURE_DOWNLOAD_ENABLE!==false)throw Error(protectedBoard);
 }
}

// The driver is kept separate so the same upload sequence can be tested against
// a simulated serial board, including chip and flash validation before writing.
export async function uploadESP({steps,firmware=false,model,port,confirm,progress=()=>{}}){
 if(confirm!==true)throw Error('Confirm before replacing the ESP32 program.');
 if(!espModels.includes(model))throw Error('Choose the ESP32 model printed on the board.');
 const program=firmware===true?null:compileESP(steps,model);
 checkPort(port);
 const target=models[model];
 progress('Preparing '+target.chip+'…');
 const [{ESPLoader,Transport,flashDigest},app,partitions,boot]=await Promise.all([
  import('./esp/esptool.mjs'),getImage(target.file+(firmware===true?'-live.bin':'.bin')),getImage('partitions.bin'),getImage(target.file+'-boot.bin')
 ]);
 for(const image of [app,boot]){
  if(image[0]!==0xe9||image[12]!==target.id||image[13]!==0)throw Error('Unexpected ESP32 firmware model.');
 }
 if(app.length>0x80000||target.boot+boot.length>0x8000||partitions.length>4096)
  throw Error('The ESP32 files do not fit the flash layout.');
 // The upstream 0.7.1 writer releases its lock only on success. An unplug
 // must release it too, otherwise disconnect waits forever for the writer.
 class UploadTransport extends Transport {
  async connect(...args){await super.connect(...args);this.opened=true;}
  async write(bytes){
   if(!port.writable)throw Error('USB disconnected.');
   const writer=port.writable.getWriter();
   try{await writer.write(this.slipWriter(bytes));}
   finally{writer.releaseLock();}
  }
  async disconnect(){
   if(this.opened){this.opened=false;await super.disconnect();}
  }
 }
 const transport=new UploadTransport(port,false);
 const loader=new ESPLoader({transport,baudrate:115200,terminal:{clean(){},write(){},writeLine(){}}});
 let writing=false;
 try{
  progress('Checking '+target.chip+'…');
  await loader.detectChip('default_reset',3);
  await verifyDevice(loader,model);
  await loader.chip.postConnect?.(loader);
  await loader.runStub();
  if(!loader.IS_STUB)throw Error('Could not start the ESP32 transfer.');
  const size=await loader.detectFlashSize();
  if(!size||loader.flashSizeBytes(size)<4194304)throw Error('Choose a board with at least 4 MB of SPI flash.');
  // Install the runtime only when needed. Subsequent projects normally write
  // just one 4 KiB data sector. Do not erase the entire device.
  const regions=[
   {address:0x10000,data:app},...(program?[{address:0x90000,data:program}]:[]),
   {address:0x8000,data:partitions},{address:target.boot,data:boot}
  ];
  const files=[];
  for(const region of regions){
   if(await loader.flashMd5sum(region.address,region.data.length)!==flashDigest(region.data))files.push(region);
  }
  if(files.length){
   writing=true;
   await loader.writeFlash({fileArray:files,flashMode:'keep',flashFreq:'keep',flashSize:'keep',
    eraseAll:false,compress:true,calculateMD5Hash:flashDigest,
    reportProgress:(i,n,total)=>progress('Sending part '+(i+1)+' of '+files.length+' · '+Math.min(100,Math.round(100*n/total))+'%')});
   progress('Checking the program on the board…');
   for(const {address,data} of files){
    if(await loader.flashMd5sum(address,data.length)!==flashDigest(data))throw Error('Readback verification failed.');
   }
  }
  await loader.after('hard_reset');
 }catch(error){
  const hint=writing?'Upload incomplete. The old program may have changed. Reconnect and try again. ':
   'No flash written. Check the cable and model. If needed, hold BOOT while connecting. ';
  throw Error(hint+error.message);
 }finally{
  await transport.disconnect();
 }
}
