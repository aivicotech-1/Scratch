const {test}=require('node:test'),assert=require('node:assert/strict');
const {CPU,avrInstruction,AVRIOPort,portBConfig}=require('../.cache/avr-emulator/node_modules/avr8js');
async function simulate(steps,cycles,model='uno'){
 const {compileAVR}=await import('../web/boards/avr-program.mjs');
 const image=compileAVR(steps,model);
 const cpu=new CPU(new Uint16Array(image.buffer),model==='mega'?8448:2048);
 const gpio=new AVRIOPort(cpu,portBConfig),transitions=[];
 gpio.addListener((now,old)=>{const mask=model==='mega'?128:32;if((now^old)&mask)transitions.push([now&mask,cpu.cycles]);});
 while(cpu.cycles<cycles){
  assert.ok(cpu.pc<image.length/2);
  avrInstruction(cpu);cpu.tick();
 }
 return {cpu,transitions};
}
test('16 MHz ATmega328P runs the Junior one-second blink program',async()=>{
 const {fromJunior}=await import('../web/boards/upload-program.mjs');
 const steps=fromJunior([{blocks:[{op:'flag'},{op:'forever'},{op:'h_write',v:'13,1'},{op:'wait',v:1},{op:'h_write',v:'13,0'},{op:'wait',v:1},{op:'end'}]}]);
 const {transitions}=await simulate(steps,33000000);
 console.log('Pin 13 transitions in ms',transitions.map(([level,t])=>[level?'ON':'OFF',t/16000]));
 assert.deepEqual(transitions.map(a=>a[0]),[32,0,32]);
 assert.ok(Math.abs(transitions[1][1]-16000000)<100);
 assert.ok(Math.abs(transitions[2][1]-32016000)<150);
});
test('nested loops preserve counters and end on a steady output',async()=>{
 const {transitions,cpu}=await simulate([['repeat',3,[['repeat',4,[['digitalWrite',13,1],['digitalWrite',13,0]]]]],['digitalWrite',7,1],['digitalWrite',19,1]],10000);
 assert.equal(transitions.length,24);assert.equal(cpu.SP,0x8ff);
 assert.equal(cpu.data[0x2b],128);assert.equal(cpu.data[0x28],32);
});
test('PWM and servo configure the correct registers',async()=>{
 const {cpu}=await simulate([['pwmWrite',3,80],['pwmWrite',5,110],['pwmWrite',6,150],['pwmWrite',11,200],['servoWrite',9,90]],1000);
 assert.equal(cpu.data[0xb4],80);assert.equal(cpu.data[0x48],110);
 assert.equal(cpu.data[0x47],150);assert.equal(cpu.data[0xb3],200);
 assert.equal(cpu.data[0x80],0x82);assert.equal(cpu.data[0x81],0x1a);
 assert.equal(cpu.dataView.getUint16(0x86,true),39999);
 assert.equal(cpu.dataView.getUint16(0x88,true),2944);
});
test('Mega uses PB7 for pin 13, extended I/O, timer 5 and the larger stack',async()=>{
 const {cpu,transitions}=await simulate([['digitalWrite',69,1],['pwmWrite',44,80],['servoWrite',11,90],['repeat',2,[['digitalWrite',13,1],['wait',1],['digitalWrite',13,0]]]],50000,'mega');
 assert.equal(cpu.SP,0x21ff);assert.equal(cpu.data[0x108]&128,128);
 assert.equal(cpu.data[0x10a]&32,32);assert.equal(cpu.data[0x12c],80);
 assert.equal(cpu.dataView.getUint16(0x88,true),2944);
 assert.deepEqual(transitions.map(t=>t[0]),[128,0,128,0]);
 assert(Math.abs(transitions[1][1]-transitions[0][1]-16000)<50);
});
