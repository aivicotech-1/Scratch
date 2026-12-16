// Uses browser fixtures only. No permission prompt or physical hardware is needed.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),cache=path.join(root,'.cache/advanced-boards');
fs.mkdirSync(cache,{recursive:true});process.env.TEMP=process.env.TMP=cache;
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
const mocks=require('./board-browser-mocks.cjs');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const p=await browser.newPage({viewport:{width:1366,height:900}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(45000);
 await p.addInitScript(mocks);
 const panel=p.locator('.orbit-board-panel');
 const byName=name=>panel.getByRole('button',{name,exact:true});
 const label=name=>panel.getByLabel(name,{exact:true});
 const section=name=>panel.locator('summary').filter({hasText:name});
 const writes=()=>p.evaluate(()=>window.boardWrites);
 const pick=async id=>{
  await panel.locator('#orbit-board-select').selectOption(id);
  await p.waitForFunction(id=>document.querySelector('.orbit-board-model img')?.src.includes(id+'-board'),id==='maxx'?'wizbot-maxx':id);
 };
 const save=async()=>{await byName('Save settings').click();await panel.getByText(/settings saved in this browser/).waitFor();};
 const open=async title=>{
  const summary=section(title);
  if(!await summary.evaluate(s=>s.parentElement.open))await summary.click();
 };
 const connect=async(method='USB')=>{
  await byName('Connect '+method).click();
  await p.waitForFunction(()=>!document.querySelector('.orbit-board-panel fieldset').disabled);
 };
 async function probe(pattern){
  await open('Connection diagnostics');await byName('Check connection').click();
  await panel.getByText(pattern).waitFor();
 }
 try{
  await p.goto('http://localhost:8601/creative/index.html?editor=paint');
  await p.getByRole('button',{name:'Select board',exact:true}).click();
  await pick('arduino');await open('Servo calibration');
  await label('Servo pin').fill('9');await label('Minimum angle').fill('20');
  await label('Center angle').fill('10');await byName('Save settings').click();
  await panel.getByRole('alert').getByText(/minimum below center/).waitFor();
  assert.equal(await p.evaluate(()=>localStorage.getItem('orbit.board.settings.v1.arduino')),null);
  await label('Center angle').fill('95');await label('Maximum angle').fill('150');
  await label('Reverse servo direction').check();await save();assert.equal((await writes()).length,0);
  await open('Sensor dashboard');assert(await byName('Start monitoring').isDisabled());
  await connect();await probe(/Firmata replied/);
  // Restrict the generic fixture to the PWM outputs advertised by an Uno R3.
  await p.evaluate(async()=>{
   const {getBoardHub}=await import('/boards/hub.js');
   getBoardHub().generic.capabilities.forEach((modes,pin)=>{
    if(![3,5,6,9,10,11].includes(pin))delete modes[3];
   });
  });
  await label('Board command').selectOption('pwmWrite');
  await label('Pin or analog channel').fill('13');
  await label('Command value').fill('128');
  const before=await writes();
  await byName('Run command').click();
  const output=panel.locator('output');
  await output.filter({hasText:'Pin 13 does not support PWM'}).waitFor({timeout:5000});
  assert.match(await output.innerText(),/PWM pins: 3, 5, 6, 9, 10, 11/);
  assert(await output.evaluate(el=>el.getBoundingClientRect().bottom<=el.closest('dialog').getBoundingClientRect().bottom));
  assert.deepEqual(await writes(),before);
  await label('Pin or analog channel').fill('3');
  assert.equal(await output.textContent(),'');
  await byName('Run command').click();
  await output.filter({hasText:'Command sent.'}).waitFor({timeout:5000});
  assert(!(await output.evaluate(el=>el.classList.contains('orbit-board-error'))));
  assert((await writes()).some(bytes=>bytes.join()==='240,111,3,0,1,247'));
  console.log('PASS unsupported PWM pin shows inline feedback without a write and a valid retry works');
  await label('Board command').selectOption('servoWrite');
  assert.equal(await label('Pin or analog channel').inputValue(),'9');
  await label('Command value').fill('0');await byName('Run command').click();
  await panel.locator('output').getByText('Command sent.').waitFor();
  assert((await writes()).some(b=>b.join()==='240,111,9,22,1,247'));
  await byName('Start monitoring').click();await panel.getByText('517',{exact:true}).waitFor();
  await byName('Stop monitoring').click();assert((await writes()).some(b=>b.join()==='192,0'));
  await label('Sensor source').selectOption('digital');await byName('Start monitoring').click();
  await panel.getByText('Digital pin 2',{exact:true}).waitFor();
  await section('Sensor dashboard').click();
  await p.waitForFunction(()=>boardWrites.some(b=>b.join()==='208,0'));
  console.log('PASS Arduino calibration, invalid ranges, pin monitoring and cleanup, Firmata diagnostics');
  await pick('esp32');await open('Servo calibration');
  assert.equal(await label('Center angle').inputValue(),'90');assert(!(await label('Reverse servo direction').isChecked()));
  await connect();await open('Sensor dashboard');await byName('Start monitoring').click();
  await panel.getByText('517',{exact:true}).waitFor();
  await byName('Close board panel').click();await p.waitForFunction(()=>boardWrites.filter(b=>b.join()==='192,0').length===2);
  console.log('PASS ESP32 calibration isolation and closing the panel disables reporting');
  await p.getByRole('button',{name:'Board settings',exact:true}).click();
  await pick('microbit');assert(await section('Servo calibration').isHidden());
  await connect('Bluetooth');await probe(/Temperature response/);
  await open('Sensor dashboard');await byName('Start monitoring').click();
  await panel.getByText('26 °C',{exact:true}).waitFor();await byName('Stop monitoring').click();
  await label('Sensor source').selectOption('acceleration:x');await byName('Start monitoring').click();
  await panel.getByText('-1024',{exact:true}).waitFor();
  await byName('Stop outputs').click();await byName('Start monitoring').waitFor();
  await byName('Disconnect').click();await byName('Connect USB').waitFor();
  await p.evaluate(()=>window.mockMicrobitUSB=true);await connect();await probe(/Temperature response/);
  await open('Sensor dashboard');await byName('Start monitoring').click();await panel.getByText('26 °C',{exact:true}).waitFor();
  await byName('Disconnect').click();
  console.log('PASS micro:bit Bluetooth and USB readings, diagnostic responses, Stop and disconnect');
  await p.evaluate(()=>{
   const serial=new EventTarget();serial.requestPort=async()=>{
    let controller;
    return {
     async open(){
      this.readable=new ReadableStream({start(c){controller=c;window.emitRobot=v=>controller.enqueue(Uint8Array.from(v));}});
      this.writable=new WritableStream({write(bytes){
       window.boardWrites.push([...bytes]);
       if(bytes[5]===130){
        const id='FI#5.1#'+window.robotID;
        emitRobot([255,85,0,4,id.length,...[...id].map(ch=>ch.charCodeAt(0)),13,10]);
       }else if(bytes[4]===1)emitRobot([255,85,0,1,1,13,10]);
      }});
     },async close(){}
    };
   };
   Object.defineProperty(navigator,'serial',{value:serial,configurable:true});
   window.boardWrites=[];window.robotID=5;
  });
  await pick('quarky');await open('Motor direction');await label('Swap forward and backward').check();
  await label('Default movement speed').selectOption('30');await save();await connect();await probe(/Robot replied/);
  await open('Sensor dashboard');
  await p.evaluate(()=>emitRobot([255,85,0,8,9,0,0,0,0,1,...Array(10).fill(0),13,10]));
  await panel.getByText('Left IR',{exact:true}).waitFor();
  await label('Board command').selectOption('forward');await byName('Run command').click();
  await p.waitForFunction(()=>boardWrites.some(b=>b[5]===155&&b[6]===2&&b[7]===30));
  await p.evaluate(async()=>{const {getBoardHub}=await import('/boards/hub.js');await getBoardHub().drive('quarky','FORWARD',40);});
  assert((await writes()).some(b=>b[5]===147&&b[6]===2&&b[7]===40));
  console.log('PASS Quarky telemetry, speed and direction in the panel and Python drive path');
  await p.evaluate(()=>window.robotID=11);
  for(const id of ['wizbot','maxx']){
   await pick(id);await open('Motor direction');await open('Servo calibration');
   assert(!(await label('Swap forward and backward').isChecked()));
   await label('Default movement speed').selectOption('50');await label('Swap left and right').check();
   await label('Center angle').fill('105');await save();
   await p.setViewportSize({width:390,height:720});
   assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   if(id==='maxx')await panel.screenshot({path:path.join(cache,'settings.png')});
   await p.setViewportSize({width:1366,height:900});
   await connect();await probe(/Robot replied/);await p.evaluate(()=>window.boardWrites=[]);
   await label('Board command').selectOption('servo');await byName('Run command').click();
   await p.waitForFunction(()=>boardWrites.some(b=>b[5]===33&&b[7]===105));
   await p.evaluate(async()=>{
    const hub=(await import('/boards/hub.js')).getBoardHub();
    await hub.execute(hub.id,'w_left',{VALUE:1});await hub.drive('wizbot','LEFT',40);
   });
   const messages=await writes();
   assert(messages.some(b=>b[5]===149&&b[6]===50));
   assert(messages.some(b=>b[5]===15&&b[6]===4));
   assert(messages.some(b=>b[5]===147&&b[6]===3&&b[7]===40));
   console.log('PASS',id,'servo center, step speed, swapped turns and narrow layout');
  }
  await byName('Disconnect').click();await byName('Close board panel').click();
  assert.deepEqual(errors,[]);
 }catch(e){
  console.error(errors);await p.screenshot({path:path.join(cache,'failure.png'),timeout:8000}).catch(()=>{});throw e;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
