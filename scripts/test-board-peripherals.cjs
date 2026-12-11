const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..'),mod=name=>import(pathToFileURL(path.join(root,'web/boards',name+'.js')));
async function firmata(){const {Firmata}=await mod('firmata');const f=new Firmata({});f.capabilities=Array.from({length:24},()=>({1:1,6:1,12:1}));f.writes=[];f.writer={write:async bytes=>{f.writes.push([...bytes]);if(f.respond)f.respond([...bytes]);}};return f;}
test('I²C and SPI preserve high bits, match replies, and serialize concurrent transfers',async()=>{
 const f=await firmata();await f.peripherals.i2cWrite(60,[0,255,128]);assert.deepEqual(f.writes,[[240,120,0,0,247],[240,118,60,0,0,0,127,1,0,1,247]]);
 f.respond=b=>{if(b[1]===118&&b[3]===8){f.feed([240,119,61,0,0,0,1,0,2,0,247]);f.feed([240,119,60,0,0]);f.feed([0,127,1,0,1,247]);}if(b[1]===104&&b[2]===2){f.feed([240,104,5,0,(b[4]+1)%128,2,1,0,2,0,247]);f.feed([240,104,5,0,b[4],2,0,1,127,1,247]);}};
 assert.deepEqual(await f.peripherals.i2cRead(60,0,2),[255,128]);
 const result=await Promise.all([f.peripherals.spiTransfer(10,[255,128],1000000,3),f.peripherals.spiTransfer(10,[0,1])]);assert.deepEqual(result,[[128,255],[128,255]]);
 assert.deepEqual(f.writes.find(b=>b[1]===104&&b[2]===1),[240,104,1,0,7,64,4,61,0,0,8,1,10,247]);
 assert.equal(f.writes.filter(b=>b[1]===104&&b[2]===2)[1][4],1);
});
test('peripherals reject invalid pins, addresses, lengths and unsupported firmware before writing',async()=>{
 const f=await firmata();for(const fn of [()=>f.peripherals.i2cWrite(0,[1]),()=>f.peripherals.i2cWrite(60,[256]),()=>f.peripherals.i2cWrite(60,' '),()=>f.peripherals.i2cRead(60,0,25),()=>f.peripherals.spiTransfer(10,[1],1,4)])assert.throws(fn);
 f.capabilities=[{1:1}];assert.throws(()=>f.peripherals.i2cRead(60,0,1),/advertise/);assert.throws(()=>f.peripherals.spiTransfer(0,[1]),/advertise/);assert.equal(f.writes.length,0);
});
test('timeout rejects stale replies until reconnect; Stop cancels pending peripheral reads',async()=>{
 const f=await firmata();f.peripherals.timeout=20;await assert.rejects(f.peripherals.i2cRead(60,0,1),/No peripheral reply/);await assert.rejects(f.peripherals.i2cRead(60,0,1),/Reconnect/);
 const g=await firmata();const reading=g.peripherals.i2cRead(60,0,1);const rejected=assert.rejects(reading,/cancelled/);await new Promise(r=>setTimeout(r,10));await g.stop();await rejected;assert.deepEqual(g.writes.at(-1),[255]);
 const h=await firmata();let release;h.writer.write=b=>{h.writes.push([...b]);if(h.writes.length===1)return new Promise(r=>release=r);};const transfer=h.peripherals.spiTransfer(10,[1]);const rejection=assert.rejects(transfer,/cancelled/);await new Promise(r=>setImmediate(r));const stopped=h.stop();release();await Promise.all([stopped,rejection]);assert.deepEqual(h.writes,[[240,104,0,0,247],[255]]);
});
function microPlatform({valid=true}={}){let controller;const writes=[];const p={async open(opts){this.options=opts;this.readable=new ReadableStream({start(c){controller=c;}});this.writable=new WritableStream({write(bytes){const text=new TextDecoder().decode(bytes);writes.push(text);if(text.includes('\x01'))controller.enqueue(new TextEncoder().encode('raw REPL; CTRL-B to exit\r\n>'));else if(text.endsWith('\x04')){let out='';let err='';if(text.includes('ORBIT_MICROBIT')){if(valid)out='ORBIT_MICROBIT\r\n';else err='ImportError: no module named microbit';}else if(text.includes('button_'))out='1\r\n';else if(text.includes('get_x'))out='-1024\r\n';else if(text.includes('temperature()'))out='26\r\n';controller.enqueue(new TextEncoder().encode('O'));controller.enqueue(new TextEncoder().encode('K'+out+'\x04'+err+'\x04>'));}}});},async close(){this.closed=true;}};return {serial:{requestPort:async()=>p},port:p,writes};}
test('micro:bit USB verifies interpreter and runs live display/sensor commands without file writes',async()=>{
 const {MicrobitUSB}=await mod('microbit-usb'),p=microPlatform(),m=new MicrobitUSB(p);await m.connect();assert.equal(p.port.options.baudRate,115200);await m.text('Orbit');await m.matrix('1000001000001000001000001');assert(p.writes.some(s=>s.includes("Image('90000:09000:00900:00090:00009')")));assert.equal(await m.button('A'),true);assert.equal(await m.acceleration('x'),-1024);assert.equal(await m.temperature(),26);await m.stop();assert(p.writes.at(-1).includes('display.clear()'));assert(!p.writes.some(s=>s.includes('open(')||s.includes('flash')));await m.close();assert(p.port.closed);await assert.rejects(m.temperature(),/cancelled/);
});
test('micro:bit USB rejects incompatible firmware and cancelled choosers',async()=>{
 const {MicrobitUSB}=await mod('microbit-usb'),p=microPlatform({valid:false}),m=new MicrobitUSB(p);await assert.rejects(m.connect(),/microbit/);assert(p.port.closed);let select,opened=false;const n=new MicrobitUSB({serial:{requestPort:()=>new Promise(r=>select=r)}});const connecting=n.connect();await n.close();select({open(){opened=true;}});await assert.rejects(connecting,/cancelled/);assert.equal(opened,false);
});
test('micro:bit USB Stop interrupts a pending response and prevents queued commands',async()=>{
 const {MicrobitUSB}=await mod('microbit-usb'),p=microPlatform(),m=new MicrobitUSB(p);await m.connect();const original=m.raw.bind(m);let pending=true;m.raw=async(code,token)=>{if(pending){pending=false;await m.until(()=>false,token);}return original(code,token);};const running=m.temperature(),queued=m.text('must not run');const checks=[assert.rejects(running,/cancelled/),assert.rejects(queued,/cancelled/)];await new Promise(r=>setTimeout(r,10));await m.stop();await Promise.all(checks);assert(!p.writes.some(s=>s.includes('must not run')));await m.close();
});
