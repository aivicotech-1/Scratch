// Only the explicit Upload mode uses this writer. Live controls never store a program.
import {MicrobitUSB} from './microbit-usb.js';
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);

async function readFile(device,name){
 const bytes=[];
 await device.command("_bo_f=open('"+name+"','rb')");
 try{
  while(bytes.length<=32*1024){
   const chunk=JSON.parse(await device.command("print(list(_bo_f.read(64)))"));
   if(!Array.isArray(chunk)||chunk.some(n=>!Number.isInteger(n)||n<0||n>255))throw Error('Invalid file response.');
   bytes.push(...chunk);
   if(chunk.length<64)return Uint8Array.from(bytes);
  }
  throw Error('The current program is too large to back up.');
 }finally{await device.command('_bo_f.close()');}
}

async function writeFile(device,name,bytes){
 await device.command("_bo_f=open('"+name+"','wb')");
 try{
  for(let i=0;i<bytes.length;i+=48){
   const part=bytes.subarray(i,i+48);
   await device.command('_bo_f.write(bytes(['+part.join(',')+']))');
  }
 }finally{await device.command('_bo_f.close()');}
 if(!equal(bytes,await readFile(device,name)))throw Error('The file read back from the board did not match.');
}

export async function installPython(source,progress,backup,device=new MicrobitUSB(navigator)){
 const bytes=new TextEncoder().encode(source);
 if(!source.trim()||bytes.length>16384||source.includes('\0'))throw Error('Choose a nonempty MicroPython program up to 16 KiB.');
 progress('Select your micro:bit USB port.');
 try{
  await device.connect({filters:[{usbVendorId:0x0d28,usbProductId:0x0204}]});
  progress('Checking MicroPython and backing up main.py…');
  const check=await device.command("import os\nprint(int('main.py' in os.listdir())+2*int('orbit.tmp' in os.listdir()))");
  if(!['0','1'].includes(check))throw Error('Check the file system for an existing orbit.tmp. No program was overwritten.');
  const original=check==='1'?await readFile(device,'main.py'):null;
  if(original)backup(original);
  progress('Writing and verifying a temporary copy…');
  try{await writeFile(device,'orbit.tmp',bytes);}
  finally{await device.command("if 'orbit.tmp' in os.listdir(): os.remove('orbit.tmp')");}
  progress('Saving main.py and verifying every byte…');
  try{await writeFile(device,'main.py',bytes);}
  catch(error){
   if(original){
    try{await writeFile(device,'main.py',original);}
    catch{throw Error('Upload failed. Restore your downloaded backup before resetting the board.');}
    throw Error('Upload failed. The previous main.py was restored.');
   }
   throw error;
  }
 }finally{await device.close();}
}

// Verify Intel HEX structure and checksums before writing a user-supplied
// micro:bit application image. Never write a DAPLink interface update.
export function validateHex(text){
 const lines=text.trim().split(/\r?\n/);
 let payload=false;
 if(lines.length<2||lines.at(-1).toUpperCase()!==':00000001FF')throw Error('Choose a complete micro:bit application HEX file.');
 for(const [i,line] of lines.entries()){
  if(!/^:(?:[0-9a-f]{2}){5,260}$/i.test(line))throw Error('Invalid HEX record on line '+(i+1)+'.');
  const bytes=line.slice(1).match(/../g).map(pair=>parseInt(pair,16));
  if(bytes.length!==bytes[0]+5||bytes.reduce((a,b)=>a+b,0)%256||
    (bytes[3]===1&&i!==lines.length-1))throw Error('HEX length or checksum error on line '+(i+1)+'.');
  if([0,13].includes(bytes[3])&&bytes[0])payload=true;
 }
 if(!payload)throw Error('No application data in this HEX file.');
}

export async function installHex(file,chooseDirectory){
 if(!file||!file.name.toLowerCase().endsWith('.hex')||file.size>8*1024*1024)
  throw Error('Select a trusted micro:bit application .hex file first.');
 const directory=await chooseDirectory({mode:'readwrite'});
 if(directory.name.toUpperCase()!=='MICROBIT')throw Error('Select the MICROBIT drive. Do not use MAINTENANCE.');
 const info=await (await (await directory.getFileHandle('DETAILS.TXT')).getFile()).text();
 if(!/Unique ID:\s*99[0-9a-f]{2}/i.test(info))throw Error('Could not identify the MICROBIT drive.');
 validateHex(await file.text());
 const dest=await directory.getFileHandle('ORBIT.HEX',{create:true});
 const stream=await dest.createWritable();
 try{await stream.write(file);await stream.close();}
 catch(e){await stream.abort().catch(()=>{});throw e;}
}
