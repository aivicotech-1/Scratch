const {test}=require('node:test'),assert=require('node:assert/strict');
const programs=import('../web/boards/upload-program.mjs');
const browser=import('../web/boards/micro-upload.js');
const helper=import('./board-upload-helper.mjs');

test('selected Blocks stack becomes a standalone program, reporters rejected',async()=>{
 const {fromBlocks,generate}=await programs;
 const table={hat:{opcode:'event_whenflagclicked',next:'f'},f:{opcode:'control_forever',inputs:{SUBSTACK:{block:'p'}}},
  p:{opcode:'orbitarduino_digitalWrite',inputs:{PIN:{block:'n'},VALUE:{block:'v'}},next:'wait'},
  n:{opcode:'math_number',fields:{NUM:{value:'13'}}},v:{opcode:'math_number',fields:{NUM:{value:'1'}}},
  wait:{opcode:'control_wait',inputs:{DURATION:{block:'d'}}},d:{opcode:'math_positive_number',fields:{NUM:{value:'0.2'}}}};
 const blocks={getScripts:()=>['hat'],getBlock:id=>table[id]};
 const code=generate('arduino',fromBlocks(blocks,'arduino'));
 assert.match(code,/while \(true\)/);assert.match(code,/digitalWrite\(13, HIGH\)/);assert.match(code,/delay\(200\)/);
 table.n.opcode='operator_random';assert.throws(()=>fromBlocks(blocks,'arduino'),/fixed/);
});
test('Junior groups and Python API commands, defaults and limits',async()=>{
 const {fromJunior,fromPython,generate,example}=await programs;
 const steps=fromJunior([{blocks:[{op:'flag'},{op:'repeat',v:3},{op:'h_text',v:'Hi'},{op:'wait',v:.5},{op:'end'}]}]);
 assert.match(generate('microbit',steps),/range\(3\)[\s\S]*display.scroll\("Hi"\)[\s\S]*sleep\(500\)/);
 assert.match(generate('microbit',fromPython("m=Microbit()\nm.show_text('Hello')",'microbit')),/display.scroll/);
 assert.match(generate('esp32',fromPython('from orbit_boards import ESP32\nb=ESP32()\nb.digital_write(2,1)','esp32')),/digitalWrite\(2, HIGH\)/);
 assert.match(generate('arduino',example('arduino')),/LED_BUILTIN/);
 assert.throws(()=>fromPython('print(42)','arduino'),/Unsupported/);
 assert.throws(()=>generate('esp32',[['servoWrite',3,99]]),/Unsupported/);
 assert.throws(()=>generate('arduino',[['digitalWrite','99',0]]),/Pin/);
 assert.throws(()=>generate('arduino',[['forever',0,[['wait',1]]],['wait',30]]),/Forever/);
 assert.throws(()=>generate('quarky',[['wait',1]]),/profile/);
});
test('standalone outputs respect the selected board and PWM pins',async()=>{
 const {generate}=await programs;
 const write=[['digitalWrite',45,1]];
 assert.match(generate('arduino',write,'mega'),/digitalWrite\(45/);
 for(const model of ['uno','nano','nanoOld']){
  assert.throws(()=>generate('arduino',write,model),/Pin/);
  assert.throws(()=>generate('arduino',[['pwmWrite',7,127]],model),/PWM pins/);
  assert.match(generate('arduino',[['pwmWrite',3,127]],model),/analogWrite/);
 }
 assert.throws(()=>generate('esp32',write,'c3'),/Pin/);
 for(const [profile,pin] of [['esp32',9],['c3',12],['s3',27]])
  assert.throws(()=>generate('esp32',[['digitalWrite',pin,1]],profile),/reserved/);
 assert.throws(()=>generate('esp32',[['digitalWrite',34,1]],'esp32'),/Pin/);
});
function microDevice(fail=false){
 const files={'main.py':[1,2,3]};let active,index;
 return {files,async connect(){},async close(){this.closed=true;},async command(s){
  if(s.startsWith('import os'))return '1';
  if(s.startsWith('_bo_f=open')){
   active=s.split("'")[1];index=0;
   if(s.includes('wb'))files[active]=[];
  }else if(s.startsWith('print(list')){
   const slice=files[active].slice(index,index+64);index+=64;return JSON.stringify(slice);
  }else if(s.startsWith('_bo_f.write')){
   if(fail&&active==='main.py'){fail=false;throw Error('No space');}
   files[active].push(...JSON.parse(s.slice(s.indexOf('['),s.indexOf(']')+1)));
  }else if(s.includes('os.remove'))delete files['orbit.tmp'];
  else assert.equal(s,'_bo_f.close()');
 }};
}
test('micro:bit file backup, byte verification and rollback',async()=>{
 const {installPython}=await browser;
 const code="from microbit import display\ndisplay.scroll('a')\n".repeat(4);
 for(const failed of [false,true]){
  const device=microDevice(failed);let backup;
  const task=installPython(code,()=>{},bytes=>backup=bytes,device);
  if(failed)await assert.rejects(task,/restored/);else await task;
  assert.deepEqual([...backup],[1,2,3]);
  assert.deepEqual(device.files['main.py'],failed?[1,2,3]:[...new TextEncoder().encode(code)]);
  assert.equal(device.files['orbit.tmp'],undefined);assert(device.closed);
 }
});
test('firmware HEX validates checksums and MICROBIT drive identity before writing',async()=>{
 const {validateHex,installHex}=await browser;
 const data=':020000040000FA\n:0400000001020304F2\n:00000001FF\n';
 validateHex(data);assert.throws(()=>validateHex(data.replace('F2','F3')),/checksum/);
 const file={name:'microbit.hex',size:data.length,text:async()=>data};
 await assert.rejects(installHex(file,async()=>({name:'MAINTENANCE'})),/MICROBIT/);
 let written,closed=false;
 const drive={name:'MICROBIT',getFileHandle:async name=>name==='DETAILS.TXT'?{getFile:async()=>({text:async()=>'Unique ID: 9904abcd'})}:
  {createWritable:async()=>({write:async f=>written=f,close:async()=>closed=true})}};
 await installHex(file,async()=>drive);assert.equal(written,file);assert(closed);
});
test('local helper requires exact origin, private key, explicit consent, known USB port and one-time build',async()=>{
 const {createHelper}=await helper,{example}=await programs;
 const calls=[];let serial='A';
 const fake=async args=>{
  calls.push(args);
  if(args[0]==='board')return JSON.stringify({detected_ports:[
   {port:{protocol:'serial',address:'COM3'}},
   {port:{protocol:'serial',address:'COM8',properties:{vid:'0x2341',pid:'0x0043',serialNumber:serial}},matching_boards:[{fqbn:'arduino:avr:uno'}]}]});
 };
 const app=createHelper({run:fake});const url=new URL(await app.listen());
 const send=(payload,origin='http://localhost:8601',key=url.hash.slice(1))=>fetch(url.origin+'/upload',{
  method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Authorization:'Bearer '+key},
  body:JSON.stringify({target:'uno',...payload})});
 try{
  assert.equal((await send({},'https://unrelated.example')).status,403);
  assert.equal((await send({},undefined,'wrong')).status,403);
  const {ports}=await (await send({action:'ports'})).json();
  assert.deepEqual(ports.map(p=>p.address),['COM8']);
  assert.equal((await send({action:'compile',target:'bogus',steps:[]})).status,400);
  assert.equal((await send({action:'compile',steps:[['digitalWrite',45,1]]})).status,400);
  const {buildId}=await (await send({action:'compile',steps:example('arduino')})).json();
  assert(buildId);
  const upload={action:'upload',port:'COM8',buildId};
  assert.equal((await send(upload)).status,400);
  upload.confirm=true;assert.equal((await send({...upload,port:'COM3'})).status,400);
  serial='B';assert.equal((await send(upload)).status,400);serial='A';
  assert.equal((await send(upload)).status,200);assert.equal((await send(upload)).status,400);
  assert.equal(calls.filter(args=>args[0]==='upload').length,1);
  const compiled=await send({action:'compile',target:'esp32',steps:example('esp32')});
  assert(compiled.ok);assert(calls.at(-1).includes('esp32:esp32:esp32'));
 }finally{await app.close();}
});
