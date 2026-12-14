import {servoAngle,validateCalibration} from './calibration.js';

const el=(tag,text='',props={})=>Object.assign(document.createElement(tag),{textContent:text,...props});
function section(title){
 const box=el('details');
 box.className='orbit-advanced';
 box.append(el('summary',title));
 return box;
}
function number(label,max=180){
 const input=el('input','',{type:'number',required:true,min:'0',max:String(max)});
 input.setAttribute('aria-label',label);
 return input;
}
function row(label,input){
 const wrap=el('label',label);
 wrap.append(input);
 return wrap;
}
function toggle(label){
 const wrap=el('label'),input=el('input','',{type:'checkbox'});
 wrap.className='orbit-board-check';wrap.append(input,document.createTextNode(label));
 return wrap;
}
export function calibrationEditor(hub){
 const motor=section('Motor direction'),drive=toggle('Swap forward and backward'),turns=toggle('Swap left and right');
 motor.append(drive,turns,el('small','Applies to drive, step and turn commands. Automatic line following and preset paths keep their firmware directions.'));
 const servo=section('Servo calibration'),fields=el('div');
 fields.className='orbit-servo-fields';
 const pin=number('Servo pin',127),min=number('Minimum angle'),center=number('Center angle'),max=number('Maximum angle');
 const reverse=toggle('Reverse servo direction'),preview=el('small'),error=el('small');
 error.className='orbit-board-error';error.setAttribute('role','alert');
 fields.append(row('Servo pin',pin),row('Min °',min),row('Center °',center),row('Max °',max));
 servo.append(fields,reverse,preview,error,el('small','Save the limits, then use Try a command to move the servo. Saving alone does not move it.'));
 function read(){
  const values={};
  if(!motor.hidden){
   values.reverseDrive=drive.firstChild.checked;values.reverseTurns=turns.firstChild.checked;
  }
  if(!servo.hidden){
   Object.assign(values,{servoPin:pin.valueAsNumber,servoMin:min.valueAsNumber,servoCenter:center.valueAsNumber,
    servoMax:max.valueAsNumber,servoReverse:reverse.firstChild.checked});
   validateCalibration(values);
  }
  return values;
 }
 function refresh(){
  error.textContent='';preview.textContent='';
  if(servo.hidden)return;
  try{
   const prefs=read();
   preview.textContent='Output for 0°, 90°, 180° → '+[0,90,180].map(n=>servoAngle(n,prefs)+'°').join(', ');
  }catch(e){error.textContent=e.message;}
 }
 servo.oninput=refresh;
 function load(prefs){
  motor.hidden=!!hub.generic;servo.hidden=!['arduino','esp32','wizbot','maxx'].includes(hub.id);
  pin.parentElement.hidden=!hub.generic;
  drive.firstChild.checked=prefs.reverseDrive;turns.firstChild.checked=prefs.reverseTurns;
  pin.value=prefs.servoPin;min.value=prefs.servoMin;center.value=prefs.servoCenter;
  max.value=prefs.servoMax;reverse.firstChild.checked=prefs.servoReverse;refresh();
 }
 return {motor,servo,load,read(){
  try{return read();}catch(e){servo.open=true;refresh();error.scrollIntoView({block:'nearest'});return null;}
 }};
}

function tile(label,value){
 const card=el('div');card.append(el('small',label),el('strong',String(value)));return card;
}
function robotTiles(data){
 const on=b=>b?'Active':'Clear',list=[];
 if(data.sensorAt)list.push(tile('Left IR',on(data.irLeft)),tile('Right IR',on(data.irRight)));
 if(data.buttons)list.push(tile('Buttons pressed',data.buttons.flatMap((v,i)=>v?[i+1]:[]).join(', ')||'None'));
 if(data.touch)list.push(tile('Touch pins',data.touch.flatMap((v,i)=>v?[[15,13,12,14,27][i]]:[]).join(', ')||'None'));
 if(data.checkpointAt)list.push(tile('Checkpoint',data.checkpoint?'Reached':'Clear'));
 return list;
}
const microSources=[
 ['temperature','Temperature'],['button:A','Button A'],['button:B','Button B'],
 ...['x','y','z'].map(axis=>['acceleration:'+axis,'Acceleration '+axis])
];
export function boardDashboard(hub){
 const sensors=section('Sensor dashboard'),diagnostics=section('Connection diagnostics');
 const options=el('div'),source=el('select'),pin=number('Monitor pin or channel',127);
 source.setAttribute('aria-label','Sensor source');
 const start=el('button','Start monitoring'),stop=el('button','Stop monitoring'),hint=el('small');
 options.className='orbit-board-actions';
 options.append(source,pin,start,stop);
 const cards=el('div'),status=el('small'),checks=el('div'),advice=el('small');
 cards.className=checks.className='orbit-readings';
 sensors.append(options,hint,cards,status);
 const refresh=el('button','Check connection'),reply=el('small');
 reply.setAttribute('aria-live','polite');
 diagnostics.append(checks,advice,refresh,reply);
 let session,model,phase,latest,timer,revision,inspection=0;
 function finish(message='Monitoring stopped.'){
  const active=session;session=null;
  clearTimeout(active?.timer);active?.release?.();
  start.hidden=false;stop.hidden=true;source.disabled=pin.disabled=false;
  status.textContent=message;
 }
 function reset(){
  finish('');cards.replaceChildren();status.className='';
 }
 function configureSource(){
  pin.hidden=hub.id==='microbit';pin.max=source.value==='analog'?'15':'127';
  pin.value=source.value==='analog'?'0':'2';
  hint.textContent=pin.hidden?'Updates twice a second while this panel is open.':
   'Choose an unused '+(source.value==='analog'?'analog channel':'digital pin')+'. Starting sets the corresponding pin to input mode.';
 }
 source.onchange=()=>{reset();configureSource();};
 stop.onclick=()=>finish();
 start.onclick=()=>{
  if(session||hub.state.phase!=='connected'||!hub.generic||(!pin.hidden&&!pin.reportValidity()))return;
  reset();const device=hub.generic,active={count:0};session=active;
  const current=()=>session===active&&hub.generic===device&&hub.state.phase==='connected';
  start.hidden=true;stop.hidden=false;source.disabled=pin.disabled=true;
  const label=source.selectedOptions[0].textContent+(pin.hidden?'':' '+pin.value);
  status.textContent='Waiting for a reading…';
  const failed=e=>{if(current()){finish(e.message);status.className='orbit-board-error';}};
  function show(value){
   if(!current())return;
   const reading=typeof value==='boolean'?(value?'Pressed':'Released'):value+(source.value==='temperature'?' °C':'');
   const tiles=[tile(label,reading)];
   if(typeof value==='number'){
    active.min=Math.min(active.min??value,value);active.max=Math.max(active.max??value,value);
    tiles.push(tile('Min / Max',active.min+' / '+active.max));
   }
   cards.replaceChildren(...tiles);
   status.textContent='Updated '+new Date().toLocaleTimeString()+' · Samples '+(++active.count);
  }
  if(hub.id==='microbit'){
   const [op,arg]=source.value.split(':');
   const poll=async()=>{
    if(!current())return;
    try{
     show(await device[op](arg));
     if(current())active.timer=setTimeout(poll,500);
    }catch(e){failed(e);}
   };
   poll();
  }else{
   try{
    active.release=device.watchInput(pin.valueAsNumber,source.value==='analog',show,failed);
    active.timer=setTimeout(()=>{if(!active.count)failed(Error('No readings. Check the channel and the board connection.'));},3500);
   }catch(e){failed(e);}
  }
 };
 function showRobot(data){
  if(!sensors.open||sensors.hidden||hub.generic||hub.state.phase!=='connected')return;
  const entries=robotTiles(data);
  cards.replaceChildren(...entries);
  status.textContent=entries.length?'Last reading '+new Date(Math.max(data.sensorAt||0,data.buttonAt||0,data.checkpointAt||0)).toLocaleTimeString():'Waiting for sensor data…';
 }
 function updateRobot(data){
  latest=data;
  if(sensors.open&&!timer)timer=setTimeout(()=>{timer=null;showRobot(latest);},120);
 }
 const unsubscribe=hub.onSensors(updateRobot);
 sensors.ontoggle=()=>{if(!sensors.open)reset();else if(!hub.generic)showRobot(hub.sensors);};
 function diagnose(){
  const state=hub.state,connected=state.phase==='connected';
  const names={serial:'USB serial',bluetooth:'Bluetooth',wifi:'Wi-Fi bridge'};
  const rows=[tile('Connection',state.phase),tile('Browser context',isSecureContext?'Secure':'Use HTTPS or localhost')];
  for(const m of model?.methods||[]){
   const available=m==='wifi'?!!globalThis.WebSocket:!!hub.platform[m];
   rows.push(tile(names[m],state.method===m&&connected?'Connected':available?'Browser supported':'Unavailable'));
  }
  if(connected){
   if(state.deviceName)rows.push(tile('Device',state.deviceName));
   if(!hub.generic)rows.push(tile('Firmware',state.firmwareVersion||'Unknown'));
   else if(hub.generic.version)rows.push(tile('Firmata',hub.generic.version.join('.')),tile('Reported pins',hub.generic.capabilities.length));
   else if(hub.id==='microbit')rows.push(tile('Interface',state.method==='serial'?'MicroPython':hub.generic.chars.size+' Bluetooth characteristics'));
  }
  checks.replaceChildren(...rows);
  advice.textContent=connected?'Connection verified on the last handshake. Use the sensor dashboard to check incoming data.':
   state.message||'Use Connect USB, Bluetooth or Wi-Fi where available. Browser support alone does not confirm a device is present.';
 }
 refresh.onclick=async()=>{
  diagnose();
  if(hub.state.phase!=='connected'){
   reply.textContent='Select a connection method to test a device.';return;
  }
  const run=++inspection;
  refresh.disabled=true;reply.className='';reply.textContent='Checking for a reply…';
  try{
   const message=await hub.checkConnection();
   if(run===inspection)reply.textContent=message;
  }catch(e){
   if(run===inspection){reply.className='orbit-board-error';reply.textContent=e.message;}
  }finally{if(run===inspection)refresh.disabled=false;}
 };
 function render(board,state,hidden){
  if(revision!==state.stopRevision&&session)finish();
  revision=state.stopRevision;
  if(model!==board||phase!==state.phase||hidden){
   ++inspection;reply.textContent='';reply.className='';refresh.disabled=false;
   reset();model=board;phase=state.phase;
   options.hidden=!hub.generic;start.disabled=phase!=='connected';
   source.replaceChildren(...(hub.id==='microbit'?microSources:[['analog','Analog channel'],['digital','Digital pin']]).map(([v,text])=>new Option(text,v)));
   configureSource();
   if(!hub.generic)hint.textContent='Robot sensors update automatically when data arrives.';
   if(phase!=='connected')status.textContent='Connect the board to see readings.';
   if(!hidden&&sensors.open&&!hub.generic)queueMicrotask(()=>showRobot(hub.sensors));
  }
  sensors.hidden=diagnostics.hidden=hidden;
  if(!hidden)diagnose();
 }
 function destroy(){++inspection;finish();clearTimeout(timer);unsubscribe();}
 return {sensors,diagnostics,render,destroy,stop:()=>{if(session)finish();}};
}
