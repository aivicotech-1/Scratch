// Arduino Mega 2560's Wiring bootloader speaks STK500v2. Each reply must
// match the sequence, command, payload length, status and XOR checksum.
export async function programMega(image,exchange,progress,startWrite){
 let sequence=0;
 async function request(payload,length,timeout=1400){
  sequence=(sequence+1)&255;
  const bytes=[0x1b,sequence,payload.length>>8,payload.length&255,0x0e,...payload];
  bytes.push(bytes.reduce((sum,b)=>sum^b,0));
  const reply=await exchange(Uint8Array.from(bytes),buffer=>{
   while(buffer.length>=2&&(buffer[0]!==0x1b||buffer[1]!==sequence))buffer.shift();
   if(buffer.length<5)return;
   const size=buffer[2]*256+buffer[3];
   if(size!==length||buffer[4]!==14)throw Error('Unexpected Mega response length.');
   if(buffer.length<size+6)return;
   if(buffer.slice(0,size+6).reduce((sum,b)=>sum^b,0)!==0)throw Error('Mega USB checksum failed.');
   if(buffer[5]!==payload[0]||buffer[6]!==0)throw Error('Mega rejected the command.');
   return buffer.slice(5,5+size);
  },timeout);
  return reply;
 }
 for(let attempt=0;;attempt++){
  try{
   const sign=await request([1],11,240);
   if(sign[2]!==8||String.fromCharCode(...sign.slice(3))!=='AVRISP_2')throw Error('Unexpected bootloader.');
   break;
  }catch(e){
   if(attempt>=5||e.message.includes('disconnected'))throw Error('No Mega 2560 bootloader reply. Check the cable and board model.');
  }
 }
 await request([0x10,200,100,25,32,0,0x53,3,0xac,0x53,0,0],2);
 for(const [i,expected] of [0x1e,0x98,0x01].entries()){
  const reply=await request([0x1b,4,0x30,0,i,0],4);
  if(reply[2]!==expected||reply[3]!==0)throw Error('This chip is not an ATmega2560. No pages were written.');
 }
 const address=offset=>request([6,0,offset>>17,(offset>>9)&255,(offset>>1)&255],2);
 for(let offset=0;offset<image.length;offset+=256){
  const page=image.subarray(offset,offset+256);
  progress('Uploading and checking page '+(offset/256+1)+' of '+image.length/256+'…');
  await address(offset);
  startWrite();
  await request([0x13,1,0,0xc1,10,0x40,0x4c,0x20,0xff,0xff,...page],2);
  await address(offset);
  const reply=await request([0x14,1,0,0x20],259);
  if(reply[258]!==0||!page.every((b,i)=>reply[i+2]===b))throw Error('The Mega returned different data.');
 }
 await request([0x11,1,1],2);
}
