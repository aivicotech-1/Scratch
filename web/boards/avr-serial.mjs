// Web Serial for STK500v1 and Mega STK500v2.
import {programMega} from './mega-serial.mjs';
// USB IDs are a chooser filter, not a substitute for the signature check.
import {images} from './live/images.mjs';
import {compileAVR,directModels} from './avr-program.mjs';
const adapters=[
 [0x2341,0x0010],[0x2341,0x0042],[0x2341,0x0210],[0x2341,0x0242],[0x2a03,0x0010],[0x2a03,0x0042],
 [0x2341,0x0043],[0x2341,0x0001],[0x2341,0x0243],[0x2341,0x006a],
 [0x2a03,0x0043],[0x0403,0x6001],[0x1a86,0x7523],[0x1a86,0x5523],
 [0x1a86,0x55d4],[0x10c4,0xea60]
].map(([usbVendorId,usbProductId])=>({usbVendorId,usbProductId}));
function checkPort(port){
 const info=port.getInfo();
 if(!adapters.some(a=>info.usbVendorId===a.usbVendorId&&info.usbProductId===a.usbProductId))
  throw Error('Select an Arduino USB board.');
}
export async function pickArduino(serial=navigator.serial){
 if(!serial)throw Error('Use desktop Chrome or Edge for USB uploads.');
 const port=await serial.requestPort({filters:adapters});
 checkPort(port);
 return port;
}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function liveImage(model){
 if(!directModels.includes(model))throw Error('Choose the Arduino model printed on your board.');
 const name=model==='nanoOld'?'nano':model;
 const response=await fetch('/boards/live/'+name+'.bin');
 if(!response.ok)throw Error('Could not load Arduino firmware. Refresh and try again.');
 const bytes=new Uint8Array(await response.arrayBuffer());
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 const mega=model==='mega';
 if(!bytes.length||bytes.length%(mega?256:128)||bytes.length>(mega?253952:30720)||
    Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')!==images[name])
  throw Error('Arduino firmware failed its integrity check. Refresh and try again.');
 return bytes;
}
export async function uploadArduino({steps,firmware=false,model,port,confirm,progress=()=>{}}){
 if(confirm!==true)throw Error('Confirm before replacing the board program.');
 const image=firmware===true?await liveImage(model):compileAVR(steps,model);
 checkPort(port);
 let reader,writer,receiving,lost=false,buffer=[],wake,writing=false;
 const notice=()=>{if(wake)wake();};
 const wait=ms=>new Promise(resolve=>{
  const timer=setTimeout(done,ms);
  function done(){clearTimeout(timer);wake=null;resolve();}
  wake=done;
 });
 async function exchange(packet,parse,timeout){
  if(lost)throw Error('USB disconnected.');
  buffer=[];
  await writer.write(packet);
  const end=Date.now()+timeout;
  while(!lost&&Date.now()<end){
   const response=parse(buffer);
   if(response)return response;
   await wait(Math.max(1,end-Date.now()));
  }
  throw Error(lost?'USB disconnected.':'Arduino did not respond.');
 }
 function command(bytes,length=0,timeout=1200){
  return exchange(Uint8Array.of(...bytes,0x20),buffer=>{
   const index=buffer.indexOf(0x14);
   if(index!==-1&&buffer.length>=index+length+2){
    if(buffer[index+length+1]!==0x10)throw Error('Unexpected Arduino reply.');
    return buffer.slice(index+1,index+1+length);
   }
  },timeout);
 }
 const address=offset=>command([0x55,(offset>>1)&255,offset>>9]);
 progress('Checking the board…');
 try{await port.open({baudRate:model==='nanoOld'?57600:115200});}
 catch{throw Error('Cannot open the USB port. Close other apps using the board and try again.');}
 try{
  reader=port.readable.getReader();writer=port.writable.getWriter();
  receiving=(async()=>{
   try{
    while(true){
     const {value,done}=await reader.read();
     if(done)break;
     if(buffer.length+value.length>2048)buffer=[];
     if(value.length<=2048)buffer.push(...value);
     notice();
    }
   }catch{/* A lost port is reported by the active command. */}
   finally{lost=true;notice();}
  })();
  await port.setSignals({dataTerminalReady:false,requestToSend:false});
  await pause(60);
  await port.setSignals({dataTerminalReady:true,requestToSend:true});
  await pause(100);
  if(model==='mega'){
   await programMega(image,exchange,progress,()=>{writing=true;});
   return;
  }
  for(let i=0;;i++){
   try{await command([0x30],0,100);break;}
   catch(e){
    if(lost)throw e;
    if(i>=14)throw Error('No Arduino bootloader reply. Check the board model, cable and Nano bootloader setting.');
   }
  }
  await command([0x50]);
  const signature=await command([0x75],3);
  if(signature.join(',')!=='30,149,15')throw Error('This chip is not an ATmega328P. No pages were written.');
  for(let offset=0;offset<image.length;offset+=128){
   const page=image.subarray(offset,offset+128);
   progress('Uploading and checking page '+(offset/128+1)+' of '+image.length/128+'…');
   await address(offset);
   writing=true;
   await command([0x64,0,128,0x46,...page]);
   await address(offset);
   const read=await command([0x74,0,128,0x46],128);
   if(!page.every((byte,i)=>read[i]===byte))throw Error('The board returned different data.');
  }
  await command([0x51]);
 }catch(error){
  if(writing)throw Error('Upload incomplete. The old program may have changed. Reconnect and try again. '+error.message);
  throw error;
 }finally{
  if(reader){await reader.cancel().catch(()=>{});await receiving;reader.releaseLock();}
  if(writer)writer.releaseLock();
  await port.close();
 }
}
