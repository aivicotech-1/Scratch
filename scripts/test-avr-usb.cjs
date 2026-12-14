const {test}=require('node:test'),assert=require('node:assert/strict');
const {mockArduino}=require('./mock-arduino.cjs');
const serial=import('../web/boards/avr-serial.mjs'),generator=import('../web/boards/avr-program.mjs');
const steps=[['forever',0,Array.from({length:30},(_,i)=>['digitalWrite',13,i%2])]];
test('browser USB uploads a multi-page program with readback for every supported bootloader',async()=>{
 const {uploadArduino,pickArduino}=await serial;
 for(const model of ['uno','nano','nanoOld']){
  const port=await pickArduino({requestPort:async opts=>{
   assert(opts.filters.every(f=>f.usbVendorId&&f.usbProductId));
   return mockArduino();
  }});
  await uploadArduino({port,steps,model,confirm:true});
  assert.equal(port.baudRate,model==='nanoOld'?57600:115200);
  assert(port.closed&&port.writes>1);assert.equal(port.reads,port.writes);
 }
});
test('browser USB rejects cancellation, wrong board, unplug, missing confirmation and verify failure',async()=>{
 const {uploadArduino,pickArduino}=await serial;
 await assert.rejects(pickArduino({requestPort:async()=>{throw new DOMException('Cancelled','NotFoundError');}}),/Cancelled/);
 await assert.rejects(pickArduino({requestPort:async()=>mockArduino('wrongUSB')}),/Select an Arduino/);
 const port=mockArduino();
 await assert.rejects(uploadArduino({steps,model:'uno',port}),/Confirm/);
 assert.equal(port.baudRate,undefined);
 for(const [failure,error] of [['wrongChip',/ATmega328P/],['unplug',/disconnected/],['corrupt',/different data/]]){
  const port=mockArduino(failure);
  await assert.rejects(uploadArduino({steps,model:'uno',port,confirm:true}),error);
  assert(port.closed);assert.equal(port.writes,failure==='corrupt'?1:0);
 }
});
test('program generator rejects incompatible pins, chips and timers',async()=>{
 const {compileAVR}=await generator;
 assert.throws(()=>compileAVR(steps,'unknown'),/Uno/);
 assert.throws(()=>compileAVR([['servoWrite',8,90]],'uno'),/pin 9/);
 assert.throws(()=>compileAVR([['servoWrite',9,90],['pwmWrite',10,50]],'uno'),/share/);
 assert.throws(()=>compileAVR([['digitalWrite',20,1]],'uno'),/Pin/);
});
test('Mega validates STK500v2 frames, chip and every 256-byte page',async()=>{
 const {mockMega}=require('./mock-arduino.cjs');
 const {uploadArduino,pickArduino}=await serial;
 for(const [failure,error] of [['',null],['wrongChip',/ATmega2560/],['checksum',/checksum/],['corrupt',/different data/]]){
  const port=await pickArduino({requestPort:async()=>mockMega(failure)});
  const task=uploadArduino({steps,model:'mega',port,confirm:true});
  if(error)await assert.rejects(task,error);else await task;
  assert(port.closed);
  if(!failure)assert(port.writes>1&&port.writes===port.reads);
  else assert.equal(port.writes,failure==='corrupt'?1:0);
 }
});
