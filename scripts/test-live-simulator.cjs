// Optional developer simulation using the existing avr8js test installation.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {CPU,AVRIOPort,AVRUSART,AVRTimer,portBConfig,usart0Config,timer0Config,avrInstruction}=require('../.cache/avr-emulator/node_modules/avr8js');
const root=path.resolve(__dirname,'..');
function simulator(bytes,mega=false){
 const flash=new Uint8Array(mega?262144:32768).fill(255);
 flash.set(bytes);
 const cpu=new CPU(new Uint16Array(flash.buffer),mega?8448:2048);
 const run=cycles=>{
  const end=cpu.cycles+cycles;
  while(cpu.cycles<end){avrInstruction(cpu);cpu.tick();}
 };
 return {cpu,run};
}
const query=[249,240,107,247,240,105,247];
for(const model of ['uno','nano','mega'])test('Execute packaged '+model+' firmware and control pin 13 over virtual UART',async()=>{
 const {Firmata}=await import('../web/boards/firmata.js');
 const mega=model==='mega',led=mega?128:32;
 const {cpu,run}=simulator(fs.readFileSync(path.join(root,'web/boards/live/'+model+'.bin')),mega);
 const client=new Firmata({});
 new AVRIOPort(cpu,portBConfig);
 // avr8js defaults to ATmega328P. ATmega2560 vectors use different word
 // offsets (see avr/iomxx0_1.h, TIMER0 and USART0 vector numbers).
 const timer=mega?{...timer0Config,compAInterrupt:42,compBInterrupt:44,ovfInterrupt:46}:timer0Config;
 const serial=mega?{...usart0Config,rxCompleteInterrupt:50,dataRegisterEmptyInterrupt:52,txCompleteInterrupt:54}:usart0Config;
 new AVRTimer(cpu,timer);
 const uart=new AVRUSART(cpu,serial,16000000);
 uart.onByteTransmit=b=>client.feed([b]);
 run(44000000);
 assert(Math.abs(uart.baudRate-57600)<2000);
 client.writer={write(bytes){
  for(const b of bytes){assert(uart.writeByte(b));run(uart.cyclesPerChar+50);}
  run(3200000);
 }};
 await client.verify(client.epoch,10000,'No firmware response');
 assert.equal(client.version?.[0],2);
 assert.equal(client.mapping?.[mega?54:14],0);
 assert.equal(client.capabilities?.[13]?.[1],1);
 await client.digitalWrite(13,1);
 assert.equal(cpu.data[0x25]&led,led);
 await client.digitalWrite(13,0);
 assert.equal(cpu.data[0x25]&led,0);
 // The user may press Stop during the ON half of a blink cycle.
 await client.digitalWrite(13,1);
 assert.equal(cpu.data[0x25]&led,led);
 await client.stop();
 assert.equal(cpu.data[0x25]&led,0,'Stop must turn off the built-in LED');
 await client.digitalWrite(13,1);
 assert.equal(cpu.data[0x25]&led,led,'The board must still work after Stop');
 await client.stop();
 assert.equal(cpu.data[0x25]&led,0);
});

// Execute the same portable C parser on a simulated CPU. Only the GPIO, ADC
// and timer hardware are replaced with deterministic inputs and tracing.
for(const chip of ['ESP32','ESP32C3','ESP32S3'])test('Live protocol for '+chip,async()=>{
 const {Firmata}=await import('../web/boards/firmata.js');
 const client=new Firmata({});
 const sdk=path.join(root,'.cache/orbit-cli/data/packages/arduino/tools/avr-gcc/7.3.0-atmel3.6.1-arduino7/bin/avr-');
 const prefix=path.join(root,'.cache/temp/live-'+chip);
 execFileSync(sdk+'gcc.exe',['-Os','-mmcu=atmega328p','-DCONFIG_IDF_TARGET_'+chip+'=1',path.join(__dirname,'test-live-io.c'),'-o',prefix+'.elf']);
 execFileSync(sdk+'objcopy.exe',['-O','binary','-R','.eeprom',prefix+'.elf',prefix+'.bin']);
 const {cpu,run}=simulator(fs.readFileSync(prefix+'.bin'));
 cpu.writeHooks[0x4b]=b=>{client.feed([b]);return true;};
 run(5000);
 client.writer={write(bytes){
  for(const b of bytes){
   cpu.data[0x4a]=b;cpu.data[0x3e]=1;
   run(25000);
   assert.equal(cpu.data[0x3e],0);
  }
 }};
 await client.send(query);
 assert.deepEqual(client.version,[2,5]);
 const adcPin={ESP32:36,ESP32C3:0,ESP32S3:1}[chip];
 assert.equal(client.mapping.indexOf(0),adcPin);
 assert.equal(client.capabilities[adcPin][2],12);
 for(const pin of {ESP32:[1,3,6,11,17],ESP32C3:[18,19,20,21],ESP32S3:[19,20,33,43,44]}[chip])
  assert.deepEqual(client.capabilities[pin],{});
 if(chip==='ESP32')await assert.rejects(client.digitalWrite(36,1),/does not support/);
 await client.send([240,111,127,127,127,247,244,127,1,240,111,2,1,2,3,4,247]);
 await client.digitalWrite(2,1);
 assert.deepEqual(Array.from(cpu.data.slice(0x40,0x43)),[2,1,1]);
 await client.analogWrite(2,255);
 assert.deepEqual(Array.from(cpu.data.slice(0x40,0x43)),[2,3,255]);
 await client.analogWrite(2,150,true);
 assert.deepEqual(Array.from(cpu.data.slice(0x40,0x43)),[2,4,150]);
 assert.equal(await client.read(2),1);
 assert.equal(await client.read(0,true),3456);
 await client.stop();
 await client.send([145,0,0]);
 assert.equal(client.analog.size+client.digital.size,0);
});
