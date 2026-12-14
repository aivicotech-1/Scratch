import {calibrationEditor} from './advanced.js';
const el=(tag,text='',props={})=>Object.assign(document.createElement(tag),{textContent:text,...props});
export function boardImage(id){
 const file={wizbot:'robots/wizbot-board',maxx:'robots/wizbot-maxx-board'}[id]||id+'-board';
 return el('img','',{alt:'',src:'/junior/art/'+file+'.svg'});
}

export function boardSettings(hub,baudLabel,baud,pin,invoke){
 const root=el('section');root.className='orbit-board-settings';
 const image=el('div'),heading=el('div'),name=el('strong'),method=el('small');
 heading.className='orbit-board-model';
 const labels=el('div');labels.append(name,method);heading.append(image,labels);
 const fields=el('div');fields.className='orbit-settings-fields';
 function field(text,input){
  const label=el('label',text);input.setAttribute('aria-label',text);label.append(input);fields.append(label);return input;
 }
 fields.append(baudLabel);baud.required=true;
 const speed=field('Default movement speed',el('select'));
 for(const [label,n] of [['Slow · 30%',30],['Normal · 50%',50],['Fast · 100%',100]])speed.add(new Option(label,n));
 const testPin=field('Default test pin',el('input','',{type:'number',min:'0',max:'127',required:true}));
 const delay=field('LED scroll delay (ms)',el('input','',{type:'number',min:'1',max:'65535',required:true}));
 const all=el('input','',{type:'checkbox'}),bluetooth=el('label');
 bluetooth.className='orbit-board-check';bluetooth.append(all,document.createTextNode(' Show all Bluetooth devices for renamed robots'));
 const apply=el('button','Apply delay via Bluetooth'),reset=el('button','Reset defaults'),save=el('button','Save settings');
 save.className='orbit-primary';
 const buttons=el('div');buttons.className='orbit-board-actions';buttons.append(save,reset,apply);
 const info=el('small'),feedback=el('small');feedback.setAttribute('aria-live','polite');
 const calibration=calibrationEditor(hub);
 root.append(heading,fields,bluetooth,calibration.motor,calibration.servo,buttons,info,feedback);
 function load(prefs){
  calibration.load(prefs);speed.options[0].hidden=speed.options[0].disabled=hub.id!=='quarky';
  baud.value=prefs.baudRate;speed.value=prefs.speed;testPin.value=prefs.pin;
  delay.value=prefs.scrollDelay;all.checked=prefs.showAll;feedback.textContent='';
 }
 root.oninput=()=>{feedback.textContent='';};
 reset.onclick=()=>{load(hub.defaults);feedback.textContent='Select Save settings to keep these defaults.';};
 save.onclick=()=>invoke(async()=>{
  if([baud,testPin,delay].some(f=>!f.parentElement.hidden&&!f.reportValidity()))return;
  const changes=calibration.read();if(!changes)return;
  if(!baudLabel.hidden)changes.baudRate=Number(baud.value);
  if(!bluetooth.hidden)changes.showAll=all.checked;
  if(!testPin.parentElement.hidden)pin.value=changes.pin=Number(testPin.value);
  if(!speed.parentElement.hidden)changes.speed=Number(speed.value);
  if(!delay.parentElement.hidden)changes.scrollDelay=Number(delay.value);
  hub.savePreferences(changes);feedback.textContent=hub.name+' settings saved in this browser.';
 });
 apply.onclick=()=>invoke(async()=>{
  if(!delay.reportValidity())return;
  await hub.execute('microbit','scrollDelay',{VALUE:Number(delay.value)});
  feedback.textContent='Scroll delay applied to this connection.';
 });
 let model;
 function render(board,state){
  root.hidden=!board;
  if(!board){model=null;return;}
  const {id}=board,robot=!hub.generic,micro=id==='microbit';
  if(model!==id){
   model=id;image.replaceChildren(boardImage(id));name.textContent=board.name;
   method.textContent=board.methods.map(m=>({serial:'USB',bluetooth:'Bluetooth',wifi:'Wi-Fi'})[m]).join('  /  ');
   load(hub.preferences);pin.value=testPin.value;
   baudLabel.hidden=micro;speed.parentElement.hidden=!robot;
   testPin.parentElement.hidden=robot||micro;delay.parentElement.hidden=apply.hidden=!micro;
   bluetooth.hidden=!robot;
   info.textContent=micro?'USB uses 115200 baud. Connect via Bluetooth to apply the saved delay to the LED service.':
    robot?'Speed blocks override the default. USB and Bluetooth settings apply on the next connection.':
    'The default pin is used in Try a command. USB baud rate must match your board.';
  }
  const busy=['connecting','disconnecting'].includes(state.phase);
  baud.disabled=all.disabled=state.phase!=='disconnected';
  save.disabled=busy;reset.disabled=busy||state.phase==='connected';
  apply.disabled=state.phase!=='connected'||state.method!=='bluetooth';

 }
 return {root,render,all};
}
