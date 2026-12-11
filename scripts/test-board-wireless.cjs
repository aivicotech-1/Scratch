const test=require('node:test'),assert=require('node:assert/strict'),net=require('node:net'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..'),mod=name=>import(pathToFileURL(path.join(root,'web/boards',name+'.js'))),fixture=require('./microbit-service-mocks.cjs'),{createBridge,privateIPv4}=require('./board-wifi-bridge.cjs');
const WebSocket=require(require.resolve('ws',{paths:[path.join(root,'scratch-editor')]}));
const uuid=s=>`e95d${s}-251d-470a-a062-fa1922dfa9a8`,uartTX='6e400002-b5a3-f393-e0a9-e50e24dcca9e',uartRX='6e400003-b5a3-f393-e0a9-e50e24dcca9e';
const tick=()=>new Promise(r=>setTimeout(r,10));
async function micro(){const {Microbit}=await mod('microbit'),f=fixture(),m=new Microbit(f.platform);await m.connect();return {m,f};}
test('BLE GPIO preserves other pin modes, returns 8-bit ADC, and encodes PWM/Stop',async()=>{
 const {m,f}=await micro();await m.pinWrite(1,1);assert.deepEqual(f.writes.filter(w=>w.id===uuid('5899')).at(-1).bytes,[8,0,0,0]);assert.deepEqual(f.writes.at(-1).bytes,[1,1]);
 // Reading snapshots does not require or consume notifications.
 f.chars.get(uuid('8d00')).readValue=async()=>new DataView(Uint8Array.from([0,200,1,1]).buffer);
 assert.equal(await m.pinRead(0,true),200);assert.deepEqual(f.writes.filter(w=>w.id===uuid('5899')).at(-1).bytes,[9,0,0,0]);assert.equal(await m.pinRead(1),1);
 await m.pinPWM(2,512,20000);assert.deepEqual(f.writes.at(-1).bytes,[2,0,2,32,78,0,0]);await m.pinPWM(1,128);await assert.rejects(m.pinPWM(0,100),/two PWM/);await m.stop();assert(f.writes.some(w=>w.id===uuid('d822')&&w.bytes[0]===2&&w.bytes[1]===0&&w.bytes[2]===0));assert.deepEqual(f.writes.at(-1).bytes,[0,0,0,0,0]);m.close();
});
test('BLE compass, calibration notifications, sensor settings and information',async()=>{
 const {m,f}=await micro();assert.equal(await m.magneticField('x'),-100);assert.equal(await m.magneticField('z'),-300);assert.equal(await m.heading(),270);await m.calibrate();assert.equal(m.calibrationStatus(),'Calibrating');f.emit(uuid('b358'),[2]);assert.equal(m.calibrationStatus(),'Calibrated');await m.sensorPeriod('magnetometer',160);assert.deepEqual(f.writes.at(-1).bytes,[160,0]);await m.scrollDelay(300);assert.deepEqual(f.writes.at(-1).bytes,[44,1]);assert.match(await m.deviceInfo('model'),/V2/);assert.throws(()=>m.sensorPeriod('acceleration',3),/period/);assert.throws(()=>m.pinPWM(0,1024),/PWM value/);assert.throws(()=>m.pinRead(5,true),/Analog inputs/);m.close();
});
test('BLE UART reassembles split UTF-8, chunks outgoing data, handles overflow and removes listeners',async()=>{
 const {m,f}=await micro();await m.uartListen();const bytes=new TextEncoder().encode('Orbit 🌍\n');f.emit(uartTX,bytes.slice(0,8));f.emit(uartTX,bytes.slice(8));assert.equal(await m.uartRead(),'Orbit 🌍\n');assert.equal(await m.uartRead(),'');await m.uartSend('x'.repeat(45));assert.deepEqual(f.writes.filter(w=>w.id===uartRX).map(w=>w.bytes.length),[20,20,5]);for(let i=0;i<210;i++)f.emit(uartTX,new Uint8Array(20).fill(65));await assert.rejects(m.uartRead(),/overflow/);m.close();assert.equal(f.chars.get(uartTX).listeners.size,0);assert.equal(m.uartBuffer,'');
});
test('BLE events preserve little endian values, filters, and queues',async()=>{
 const {m,f}=await micro();await m.listenEvents(1000,2);assert.deepEqual(f.writes.at(-1).bytes,[232,3,2,0]);f.emit(uuid('9775'),[232,3,2,0,1,0,255,0]);assert.deepEqual(m.readEvents(),[[1000,2],[1,255]]);assert.deepEqual(m.readEvents(),[]);await m.sendEvent(1000,513);assert.deepEqual(f.writes.at(-1).bytes,[232,3,1,2]);assert.deepEqual(await m.eventRequirements(),[[1000,1]]);m.close();assert.equal(f.chars.get(uuid('9775')).listeners.size,0);
});
test('BLE missing optional characteristics do not hide siblings; unsupported commands fail clearly',async()=>{
 const {Microbit}=await mod('microbit'),f=fixture();f.missing.add(uuid('fb11'));f.missing.add('6e400001-b5a3-f393-e0a9-e50e24dcca9e');const m=new Microbit(f.platform);await m.connect();assert.equal(await m.heading(),270);await assert.rejects(m.magneticField('x'),/Enable.*magnetometer/);await assert.rejects(m.uartRead(),/Enable.*uart/);m.close();
});
test('BLE Stop cancels a partly configured pin command before output write; hanging operations disconnect',async()=>{
 const {m,f}=await micro();let release;f.delay=id=>id===uuid('5899')?new Promise(r=>release=r):Promise.resolve();const command=m.pinWrite(0,1),reject=assert.rejects(command,/cancelled/);await tick();const stop=m.stop();release();await Promise.all([reject,stop]);assert(!f.writes.some(w=>w.id===uuid('8d00')));m.close();
 const {m:n,f:g}=await micro();n.timeout=20;g.delay=()=>new Promise(()=>{});await assert.rejects(n.text('Timeout'),/timed out/);assert.equal(g.device.gatt.connected,false);
});
async function fakeTCP(){const writes=[],sockets=new Set();const server=net.createServer(socket=>{sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.on('data',data=>{writes.push([...data]);if(data.includes(249)){const caps=Array.from({length:24},()=>[0,1,1,1,2,10,6,1,12,1,127]).flat(),map=Array.from({length:24},(_,i)=>i===14?0:127);socket.write(Buffer.from([249,2]));socket.write(Buffer.from([8,240,108,...caps,247,240,106,...map,247]));}if(data.includes(192))socket.write(Buffer.from([224,5,4]));});});await new Promise(r=>server.listen(0,'127.0.0.1',r));return {server,writes,sockets,port:server.address().port,close:async()=>{for(const s of sockets)s.destroy();await new Promise(r=>server.close(r));}};}
test('ESP32 Wi-Fi uses an actual loopback TCP/WebSocket bridge for Firmata I/O and reconnect',async()=>{
 const tcp=await fakeTCP(),bridge=createBridge({host:'127.0.0.1',targetPort:tcp.port,allowLoopbackForTest:true});const url=await bridge.listen(0),{FirmataWiFi}=await mod('wifi');const f=new FirmataWiFi({WebSocket:class extends WebSocket{constructor(url){super(url,{origin:'http://localhost:8601'});}}});
 try{await f.connectNetwork(url);assert.deepEqual(f.version,[2,8]);await f.digitalWrite(13,1);assert.equal(await f.read(0,true),517);await f.stop();await f.close();await tick();assert(tcp.writes.some(b=>b.includes(145)&&b.includes(32)));assert(tcp.writes.some(b=>b.includes(255)));await f.connectNetwork(url);await f.close();}finally{await bridge.close();await tcp.close();}
});
test('Wi-Fi bridge rejects remote targets, missing/wrong token, wrong origin, and concurrent owners',async()=>{
 assert.equal(privateIPv4('8.8.8.8'),false);assert.throws(()=>createBridge({host:'example.com'}),/private IPv4/);assert.throws(()=>createBridge({host:'127.0.0.1'}),/private IPv4/);
 const tcp=await fakeTCP(),bridge=createBridge({host:'127.0.0.1',targetPort:tcp.port,allowLoopbackForTest:true});const url=await bridge.listen(0);
 const rejected=(url,origin)=>new Promise((resolve,reject)=>{const ws=new WebSocket(url,{origin});ws.on('unexpected-response',(_,res)=>{res.resume();ws.terminate();resolve(res.statusCode);});ws.on('error',()=>{});ws.on('open',()=>{ws.close();reject(Error('Unexpected authorization'));});});
 try{assert.equal(await rejected(url,'https://unrelated.example'),403);assert.equal(await rejected(url.replace(/token=.*/, 'token=wrong'),'http://localhost:8601'),403);const ws=new WebSocket(url,{origin:'http://localhost:8601'});await new Promise(r=>ws.once('open',r));assert.equal(await rejected(url,'http://localhost:8601'),409);ws.close();}finally{await bridge.close();await tcp.close();}
});
test('Wi-Fi close cancels an unfinished bridge connection and firmware timeout closes its socket',async()=>{
 const {FirmataWiFi,bridgeURL}=await mod('wifi');assert.throws(()=>bridgeURL('ws://192.168.1.5:80'),/local/);
 let instance;class SilentSocket{constructor(){instance=this;this.readyState=0;}close(){this.closed=true;}}
 const f=new FirmataWiFi({WebSocket:SilentSocket});const connecting=f.connectNetwork('ws://127.0.0.1:8766/firmata?token='+'a'.repeat(24));const rejected=assert.rejects(connecting,/cancelled/);await f.close();await rejected;assert(instance.closed);
 const tcp=net.createServer(()=>{});const sockets=new Set();tcp.on('connection',s=>sockets.add(s));await new Promise(r=>tcp.listen(0,'127.0.0.1',r));const bridge=createBridge({host:'127.0.0.1',targetPort:tcp.address().port,allowLoopbackForTest:true});const url=await bridge.listen(0);const n=new FirmataWiFi({WebSocket:class extends WebSocket{constructor(url){super(url,{origin:'http://localhost:8601'});}}});try{await assert.rejects(n.connectNetwork(url,50),/Firmata response/);assert.equal(n.socket,null);}finally{await bridge.close();for(const s of sockets)s.destroy();await new Promise(r=>tcp.close(r));}
});
