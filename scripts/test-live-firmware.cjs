const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {mockArduino,mockMega}=require('./mock-arduino.cjs');
const {mockESP}=require('./mock-esp.cjs');
const md5=data=>crypto.createHash('md5').update(data).digest('hex');
const read=url=>new Uint8Array(fs.readFileSync(path.resolve(__dirname,'../web'+url)));
const usb={firmware:true,confirm:true};
let tamper=false;
globalThis.fetch=async url=>{
 assert.match(url,/^\/boards\/(esp|live)\/[a-z0-9-]+\.bin$/);
 const data=read(url);
 if(tamper)data[32]^=1;
 return new Response(data);
};

for(const model of ['uno','nano','nanoOld','mega'])test('Install StandardFirmata over USB on '+model,async()=>{
 const {uploadArduino}=await import('../web/boards/avr-serial.mjs');
 const port=model==='mega'?mockMega():mockArduino();
 await uploadArduino({...usb,model,port});
 const image=read('/boards/live/'+(model==='nanoOld'?'nano':model)+'.bin');
 assert.deepEqual(port.flash.slice(0,image.length),image);
 assert(port.flash.slice(image.length).every(b=>b===255));
 assert.equal(port.reads,image.length/(model==='mega'?256:128));
 assert.equal(port.writes,port.reads);
 assert(port.closed);
});
for(const [model,file] of [['esp32','esp32'],['c3','esp32c3'],['s3','esp32s3']])
 test('Standalone to live and back on '+model,async()=>{
  const {uploadESP}=await import('../web/boards/esp-serial.mjs');
  const standalone=mockESP(model,md5);
  const project={model,steps:[['digitalWrite',2,1]],confirm:true};
  await uploadESP({...project,port:standalone});
  const old=standalone.flash.get(0x90000).slice();
  const port=mockESP(model,md5,'',standalone.flash);
  await uploadESP({...usb,model,port});
  assert.deepEqual(port.writes,[0x10000]);
  assert.deepEqual(port.flash.get(0x10000),read('/boards/esp/'+file+'-live.bin'));
  assert.deepEqual(port.flash.get(0x90000),old);
  assert(port.closed);
  const again=mockESP(model,md5,'',port.flash);
  await uploadESP({...usb,model,port:again});
  assert.deepEqual(again.writes,[]);
  const back=mockESP(model,md5,'',again.flash);
  await uploadESP({...project,port:back});
  assert.deepEqual(back.flash.get(0x10000),read('/boards/esp/'+file+'.bin'));
 });
test('Reject invalid firmware uploads before opening USB',async()=>{
 const {uploadArduino}=await import('../web/boards/avr-serial.mjs');
 const {uploadESP}=await import('../web/boards/esp-serial.mjs');
 for(const [upload,model,port] of [[uploadArduino,'uno',mockArduino()],[uploadESP,'s3',mockESP('s3',md5)]]){
  port.open=()=>assert.fail('Must not open');
  await assert.rejects(upload({...usb,model,port,confirm:false}),/Confirm/);
  await assert.rejects(upload({...usb,model:'other',port}),/Choose/);
  tamper=true;
  try{await assert.rejects(upload({...usb,model,port}),/integrity check/);}
  finally{tamper=false;}
 }
});
test('Report failed verification and release USB on both families',async()=>{
 const {uploadArduino}=await import('../web/boards/avr-serial.mjs');
 const {uploadESP}=await import('../web/boards/esp-serial.mjs');
 for(const [upload,model,port] of [[uploadArduino,'mega',mockMega('corrupt')],[uploadESP,'c3',mockESP('c3',md5,'corrupt')]]){
  await assert.rejects(upload({...usb,model,port}),/incomplete/);
  assert(port.closed);
 }
});
