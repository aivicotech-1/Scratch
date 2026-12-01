const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const load=name=>import(pathToFileURL(path.join(root,'web/junior',name)).href);
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const {packet,FrameReader,SERVICE,RX,TX,firmware}=await load('robot-protocol.js');
 const {BoardConnection}=await load('robot-connection.js');const {RobotRuntime}=await load('robot-runtime.js');
 const {robotGroups,robotMenus,robotSpecs,robotConditions}=await load('robot-blocks.js');
 const {validProject,freshProject,definitions}=await load('blocks.js');const {groupEnd,balanceGroups}=await load('structure.js');
 assert.deepEqual([...packet(155,1,[1,100,0,0,128,63])],[255,85,9,0,1,155,1,100,0,0,128,63]);
 assert.throws(()=>firmware('FI#5.1#11','quarky'));assert.equal(firmware('FI#5.1#5','quarky'),'5.1');
 const frames=[],parser=new FrameReader('quarky',f=>frames.push(f));
 // Embedded CR/LF and header bytes in sensor payload must not split frames.
 const sensor=[13,10,255,85,...Array(12).fill(0)],raw=[99,255,85,0,8,...sensor,13,10,255,85,0,1,1,13,10];
 raw.forEach(x=>parser.push([x]));assert.equal(frames.length,2);assert.deepEqual([...frames[0].data],sensor);assert.equal(frames[1].value,1);
 function device(board,method='serial'){
  let controller,rx,instance;const writes=[];const port=new EventTarget();let closed=0;
  const emit=bytes=>{if(method==='serial')controller.enqueue(Uint8Array.from(bytes));else{const event=new Event('characteristicvaluechanged');Object.defineProperty(rx,'value',{value:new DataView(Uint8Array.from(bytes).buffer),configurable:true});rx.dispatchEvent(event);}};
  const response=value=>typeof value==='string'?[255,85,0,4,value.length,...Buffer.from(value),13,10]:[255,85,0,1,value,13,10];
  const write=async data=>{writes.push([...data]);if(data[5]===130&&data[4]===1){const s='FI#5.1#'+(board==='quarky'?'5':'11');queueMicrotask(()=>emit(response(s)));}else if(data[4]===1&&!instance.hold)queueMicrotask(()=>emit(response(1)));};
  port.open=async()=>{port.readable=new ReadableStream({start(c){controller=c;}});port.writable=new WritableStream({write});};port.close=async()=>closed++;
  const serial=new EventTarget();serial.requestPort=async()=>port;
  rx=new EventTarget();rx.startNotifications=async()=>rx;
  const tx={writeValueWithResponse:write},ble=new EventTarget();ble.name=board;ble.gatt={connect:async()=>({getPrimaryService:async id=>{assert.equal(id,SERVICE);return {getCharacteristic:async id=>{assert([RX,TX].includes(id));return id===RX?rx:tx;}};}}),disconnect:()=>{closed++;ble.dispatchEvent(new Event('gattserverdisconnected'));}};
  instance={writes,hold:false,emit,response,closed:()=>closed,platform:{serial,bluetooth:{requestDevice:async options=>{assert.deepEqual(options.filters,[{services:SERVICE}].map(x=>({services:[x.services]})));return ble;}}}};
  return instance;
 }
 for(const model of ['quarky','wizbot','maxx'])for(const method of ['serial','bluetooth']){
  const board=model==='quarky'?'quarky':'wizbot';
  const mock=device(board,method),connection=new BoardConnection(mock.platform,{getItem:()=>null,setItem(){}});await connection.select(board,model==='maxx'?'maxx':'wizbot');await connection.connect(method);assert.equal(connection.state.phase,'connected');if(board==='wizbot')assert.equal(connection.state.wizbotModel.id,model);
  const runtime=new RobotRuntime(connection);let touched=new Set();
  // Exercise every command and every enumerated submenu through the real transport.
  for(const group of robotGroups.filter(g=>g[0].startsWith(board==='quarky'?'Quarky':'Wizbot'))){for(const [op,,label,value] of group[3]){
   if(touched.has(op))continue;touched.add(op);
   if(robotConditions.has(op)||op==='w_note'||op==='w_when')continue;
   const spec=robotSpecs[op];let values=spec?.menu?robotMenus[spec.menu].map(o=>o.value):[value];
   for(const v of values)await runtime.execute(op,v);
  }}
  assert(mock.writes.some(b=>b[5]===145));assert(mock.writes.every(b=>b[2]===b.length-3));
  const actual=(op,v,extra)=>{const offset=mock.writes.length;return runtime.execute(op,v,extra).then(()=>mock.writes.slice(offset));};
  if(board==='quarky'){
   await runtime.execute('q_speed','3');assert.deepEqual((await actual('q_forward',1))[0],[255,85,9,0,1,155,1,100,0,0,128,63]);
   assert.deepEqual((await actual('q_color','#ff0000'))[0], [...packet(143,2,Array(35).fill(98))]);
   assert.deepEqual((await actual('q_pattern','2',{delay:.5}))[0],[255,85,6,0,1,142,2,244,1]);
   assert.deepEqual((await actual('q_text','A',{color:'#ff0000'}))[0],[255,85,7,0,2,158,255,0,0,65]);
   mock.emit([255,85,0,8,5,0,0,0,0,1,...Array(10).fill(0),13,10]);mock.emit([255,85,0,8,5,0,0,0,0,1,...Array(10).fill(0),13,10]);await delay(0);
   assert.equal(await runtime.execute('q_button','1'),true);assert.equal(await runtime.execute('q_touch','15'),true);assert.equal(await runtime.execute('q_button','2'),false);
  }else{
   assert.deepEqual((await actual('w_color','#ff0000'))[0],[255,85,8,0,2,136,3,100,0,255,0]);
   assert.deepEqual((await actual('w_angleleft',270)).map(p=>p.slice(5)),[[161,2,180],[161,2,90]]);
   assert.deepEqual((await actual('w_forward',1.5)).map(p=>p.slice(5)),[[15,1],[15,5,50]]);
   mock.emit([255,85,0,8,0,1,...Array(11).fill(0),1,13,10]);await delay(0);assert.equal(await runtime.execute('w_button','1'),true);
   mock.emit([255,85,0,8,32,...Array(12).fill(0),0,13,10]);await delay(0);assert.equal(await runtime.execute('w_ir','inactive-active'),true);
   const following=runtime.execute('w_line');await delay(10);mock.emit([255,85,0,7,1,13,10]);await following;assert.equal(mock.writes.at(-1)[5],145);
   // Melody cancellation must prevent a later note from reaching the device.
   const notes=runtime.execute('w_note','65');await delay(5);await runtime.stop();await assert.rejects(notes);const after=mock.writes.length;await delay(30);assert.equal(mock.writes.length,after);
  }
  // A telemetry packet must never complete a movement request.
  mock.hold=true;let complete=false;const movement=connection.command(155,[1,100,0,0,128,63],{reply:true}).then(()=>{complete=true;});const rejected=assert.rejects(movement);await delay(0);
  mock.emit([255,85,0,8,...Array(board==='quarky'?16:14).fill(0),13,10]);await delay(0);assert.equal(complete,false);
  const queued=connection.command(147,[1,100]);const rejectedQueued=assert.rejects(queued);await runtime.stop();await rejected;await rejectedQueued;
  assert.equal(connection.state.phase,'disconnected');assert(mock.closed()>0);assert.notEqual(mock.writes.at(-1)[5],147);
  await assert.rejects(runtime.execute(board==='quarky'?'q_forward':'w_forward',1),/Connect/);
  console.log('PASS',model,method,'palette commands, menus, bytes, sensors, cancellation');
 }

 // Typed string completion is supported, but firmware announcements are not movement acknowledgements.
 {const mock=device('quarky'),c=new BoardConnection(mock.platform,{getItem:()=>null,setItem(){}});await c.select('quarky');await c.connect('serial');mock.hold=true;let done=false;const response=c.command(155,[1,50,0,0,128,63],{reply:true}).then(v=>{done=true;return v;});await delay(0);mock.emit(mock.response('FI#5.1#5'));await delay(0);assert.equal(done,false);mock.emit(mock.response('Done'));assert.equal(await response,'Done');await c.disconnect();}
 // Wrong identity must never enable commands or emit motor packets.
 {const mock=device('quarky'),c=new BoardConnection(mock.platform,{getItem:()=>null,setItem(){}});await c.select('wizbot');await c.connect('serial');assert.equal(c.state.phase,'disconnected');assert.match(c.state.message,/firmware/);assert.deepEqual(mock.writes.map(p=>p[5]),[130]);}
 // A timed-out command stops and closes the transport; no later queue item runs.
 {const mock=device('quarky'),c=new BoardConnection(mock.platform,{getItem:()=>null,setItem(){}});await c.select('quarky');await c.connect('serial');mock.hold=true;const first=c.command(155,[1,50,0,0,128,63],{reply:true,timeout:20});const second=c.command(147,[1,100]);const rejected=assert.rejects(second);await assert.rejects(first,/did not reply/);await rejected;await delay(20);assert.equal(c.state.phase,'disconnected');assert.equal(mock.writes.at(-1)[5],145);}
 // Device permission rejection, chooser cancellation, unsupported APIs and open/cancel race.
 {for(const name of ['NotAllowedError','NotFoundError']){const c=new BoardConnection({serial:{requestPort:async()=>{throw new DOMException('permission',name);}}},{getItem:()=>null,setItem(){}});await c.select('quarky');await c.connect('serial');assert.equal(c.state.phase,'disconnected');assert(c.state.message.length>0);}}
 {const c=new BoardConnection({}, {getItem:()=>null,setItem(){}});await c.select('quarky');await c.connect('bluetooth');assert.match(c.state.message,/Chrome/);}
 {let finish,closed=0;const port={open:()=>new Promise(r=>finish=r),close:async()=>closed++};const c=new BoardConnection({serial:{requestPort:async()=>port}},{getItem:()=>null,setItem(){}});await c.select('quarky');const opening=c.connect('serial');await delay(0);await c.disconnect();finish();await opening;assert.equal(c.state.phase,'disconnected');assert.equal(closed,1);}
 console.log('PASS firmware mismatch, command timeout, cancelled queue, permission denial, chooser cancellation, unsupported browser and open/cancel race');
 const p=freshProject();p.scenes[0].sprites[0].scripts=[{x:10,y:10,blocks:balanceGroups([{op:'flag'},{op:'q_button',v:'1'},{op:'q_text',v:'Hello',color:'#ff0000'},{op:'q_pattern',v:'2',delay:.5}])}];
 assert(validProject(p));assert.equal(groupEnd(p.scenes[0].sprites[0].scripts[0].blocks,1),4);assert(validProject(JSON.parse(JSON.stringify(p))));
 p.scenes[0].sprites[0].scripts[0].blocks[2].color='invalid';assert.equal(validProject(p),false);
 console.log('PASS project save/load, condition grouping and extra parameter validation');
})().catch(e=>{console.error(e);process.exitCode=1;});

